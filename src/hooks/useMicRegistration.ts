import { useCallback, useMemo, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import {
  claimLineupPosition,
  fetchEventLineup,
  fetchSignupEvents,
  getOrCreateNextEvent,
  isPositionTaken,
  signUpForEvent,
  type LineupRow,
} from "@/api/signups";
import { fetchUserProfile } from "@/api/profiles";
import { useCurrentUserHostForMic, useMicSignupSettings } from "@/hooks/useSignupEvents";
import { useAuth } from "@/contexts/AuthContext";
import { supabase } from "@/integrations/supabase/client";
import { isLocationDenied, readPreciseLocation } from "@/utils/deviceLocation";
import { evaluateCheckinWindow } from "@/utils/micCheckin";
import type { OpenMic } from "@/types/openMic";

/**
 * Sign up -> check in -> pick your number, the same three steps the phone app
 * runs in MicDetailScreen.tsx, against the tables and functions that already
 * exist.
 *
 *   - Register writes a `mic_signups` row through `getOrCreateNextEvent` +
 *     `signUpForEvent`, with the name and phone taken from the profile so a
 *     signed-in comic only has to tap once.
 *   - Check in calls `check_in_mic`, which is the function that decides whether
 *     the comic is close enough. The distance test is the database's, not ours,
 *     so it cannot be faked from a browser console.
 *   - The running order comes from `get_event_lineup_v2` and refreshes every
 *     20 seconds while the page is open.
 *   - Picking a number calls `claim_lineup_position`, which refuses anyone who
 *     is not checked in.
 *
 * Everything the page shows about "where am I up to" is read back from the
 * server rather than held in component state, so a reload mid-mic lands the
 * comic exactly where they were.
 */

export type TrackState =
  /** Not on the list yet. */
  | "idle"
  /** On the list, but check-in has not opened yet. */
  | "waiting"
  /** On the list and check-in is open. */
  | "ready"
  /** check_in_mic in flight. */
  | "checking"
  /** Checked in at the venue. */
  | "checkedIn";

/** Today in New York as YYYY-MM-DD. Last week's sheet must never read as tonight's. */
const todayNY = () => new Intl.DateTimeFormat("en-CA", { timeZone: "America/New_York" }).format(new Date());

const METERS_PER_MILE = 1609.344;

/** "0.4 mi", from the distance the server measured. */
function milesAway(meters: number): string {
  return `${Math.max(meters / METERS_PER_MILE, 0.1).toFixed(1)} mi`;
}

type CheckinResult = {
  status: "checked_in" | "already_checked_in" | "too_far";
  verified?: boolean;
  distance_meters?: number;
  reason?: string;
};

export interface Registration {
  state: TrackState;
  /** The signup row's id, once registered. */
  signupId: string | null;
  eventId: string | null;
  /** Your place in the running order. */
  position: number | null;
  /** The number you picked for yourself, if any. */
  preferredPosition: number | null;
  listSize: number | null;
  /** How many numbered slots the sheet has, for the grid. */
  totalSpots: number | null;
  /** Everyone on the sheet, in running order. */
  lineup: LineupRow[];
  /** How many ahead of you have already checked in. */
  checkedInAhead: number | null;
  checkedIn: boolean;
  /** Whether the Check in button is live, and why not when it is not. */
  canCheckIn: boolean;
  checkInReason: string;
  /** True for the mic's verified host, who can set anyone's number. */
  isHost: boolean;
  /** The host's switch. False means this room runs strictly in check-in order. */
  allowNumberPicks: boolean;
  error: string | null;
  notice: string | null;
  clearMessages: () => void;
  isRegistering: boolean;
  isClaiming: boolean;
  register: () => void;
  checkIn: () => void;
  claimPosition: (position: number) => void;
  refreshLineup: () => void;
}

export function useMicRegistration(mic: OpenMic | null): Registration {
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const micId = mic?.uniqueIdentifier ?? "";

  const [newSignupId, setNewSignupId] = useState<string | null>(null);
  const [newEventId, setNewEventId] = useState<string | null>(null);
  const [checking, setChecking] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const { data: events } = useQuery({
    queryKey: ["signupEvents", micId],
    queryFn: () => fetchSignupEvents(micId),
    enabled: Boolean(micId),
  });

  // Tonight's sheet, or the next one. A sheet whose date has passed is history.
  const liveEvent = useMemo(() => {
    const today = todayNY();
    return (
      (events ?? []).find(
        (event: any) => event.is_active && String(event.event_date).slice(0, 10) >= today,
      ) ?? null
    );
  }, [events]);

  const eventId = liveEvent?.id ?? newEventId;

  const { data: profile } = useQuery({
    queryKey: ["userProfile", user?.id],
    queryFn: () => fetchUserProfile(user!.id),
    enabled: Boolean(user?.id),
  });

  const { data: hostRecord } = useCurrentUserHostForMic(micId, Boolean(user?.id && micId));
  const { data: micSettings } = useMicSignupSettings(micId);

  // The order shifts as other comics check in and pick numbers, so this keeps
  // refreshing for as long as the page is open.
  const { data: lineup } = useQuery({
    queryKey: ["eventLineup", eventId],
    queryFn: () => fetchEventLineup(eventId!),
    enabled: Boolean(eventId),
    refetchInterval: 20_000,
  });

  const myRow = useMemo(
    () => (lineup && user ? (lineup.find((row) => row.user_id === user.id) ?? null) : null),
    [lineup, user],
  );

  const signupId = myRow?.signup_id ?? newSignupId;
  const checkedIn = Boolean(myRow?.checked_in_at);
  const position = myRow?.lineup_position ?? null;

  const refreshLineup = useCallback(() => {
    if (eventId) queryClient.invalidateQueries({ queryKey: ["eventLineup", eventId] });
  }, [eventId, queryClient]);

  const registerMutation = useMutation({
    mutationFn: async () => {
      if (!mic) throw new Error("No mic selected");
      if (!user) throw new Error("Sign in to register for a mic.");

      const event = await getOrCreateNextEvent(mic.uniqueIdentifier, mic.day, mic.startTime);
      const eid = (event as { id?: string } | null)?.id;
      if (!eid) throw new Error("That mic has no sign-up sheet yet.");

      // One tap: the name and phone come from the profile rather than a form.
      const signup = await signUpForEvent(eid, {
        name: profile?.stage_name || profile?.username || user.email || "Comic",
        phone: profile?.phone || user.phone || "",
      });
      return { eventId: eid, signupId: (signup as { id?: string } | null)?.id ?? null };
    },
    onSuccess: ({ eventId: eid, signupId: sid }) => {
      setNewEventId(eid);
      setNewSignupId(sid);
      setError(null);
      queryClient.invalidateQueries({ queryKey: ["userSignups"] });
      queryClient.invalidateQueries({ queryKey: ["signupEvents", micId] });
      queryClient.invalidateQueries({ queryKey: ["eventLineup", eid] });
    },
    onError: (err: unknown) => {
      setError(err instanceof Error ? err.message : "Could not register for that mic.");
    },
  });

  const checkIn = useCallback(() => {
    if (!mic) return;
    setChecking(true);
    setError(null);
    setNotice(null);
    void (async () => {
      try {
        const { latitude, longitude, accuracy } = await readPreciseLocation();
        const { data, error: rpcError } = await (supabase as any).rpc("check_in_mic", {
          p_mic_unique_identifier: mic.uniqueIdentifier,
          p_latitude: latitude,
          p_longitude: longitude,
          p_accuracy_meters: accuracy,
        });
        if (rpcError) throw rpcError;

        const result = data as CheckinResult;
        if (result?.status === "too_far") {
          setError(
            `You're ${milesAway(result.distance_meters ?? 0)} away. Check in when you get there.`,
          );
          return;
        }
        if (result?.status === "already_checked_in") {
          setNotice("You're already checked in.");
        }
        if (result && result.verified === false) {
          setError(
            result.reason ??
              "This venue has no map location yet, so check-in cannot set your spot in the order.",
          );
          return;
        }
        refreshLineup();
        queryClient.invalidateQueries({ queryKey: ["checkins"] });
      } catch (err: unknown) {
        setError(
          isLocationDenied(err)
            ? "Turn on location for comediq.com to check in"
            : err instanceof Error
              ? err.message
              : "Check-in did not go through.",
        );
      } finally {
        setChecking(false);
      }
    })();
  }, [mic, queryClient, refreshLineup]);

  const claimMutation = useMutation({
    mutationFn: async (wanted: number) => {
      if (!signupId) throw new Error("Sign up for this mic first.");
      return claimLineupPosition(signupId, wanted);
    },
    onMutate: () => {
      setError(null);
      setNotice(null);
    },
    onSuccess: (claimed) => {
      setNotice(`You're #${claimed}`);
      refreshLineup();
    },
    onError: (err: unknown, wanted) => {
      // Someone else got there between the page loading and the tap, so show
      // them the list as it is now rather than their stale view of it.
      refreshLineup();
      setError(
        isPositionTaken(err)
          ? `Someone just took #${wanted}. Pick another.`
          : err instanceof Error
            ? err.message
            : "Could not take that number.",
      );
    },
  });

  const window = useMemo(
    () => (mic ? evaluateCheckinWindow(mic) : null),
    // The window only moves once a minute at most, and the page re-renders
    // often enough on its own, so this does not need a ticking clock.
    [mic],
  );

  const checkedInAhead = useMemo(() => {
    if (!lineup || position === null) return null;
    return lineup.filter((row) => row.checked_in_at !== null && row.lineup_position < position)
      .length;
  }, [lineup, position]);

  const state: TrackState = !signupId
    ? "idle"
    : checkedIn
      ? "checkedIn"
      : checking
        ? "checking"
        : window?.isOpen
          ? "ready"
          : "waiting";

  return {
    state,
    signupId,
    eventId,
    position,
    preferredPosition: myRow?.preferred_position ?? null,
    listSize: lineup?.length ?? null,
    totalSpots: liveEvent?.total_spots ?? lineup?.length ?? null,
    lineup: lineup ?? [],
    checkedInAhead,
    checkedIn,
    canCheckIn: Boolean(signupId) && Boolean(window?.isOpen) && !checking,
    checkInReason: window?.isOpen
      ? "Tap when you get to the venue. Your number comes from when you check in."
      : (window?.reason ?? "Check in opens 30 minutes before the mic starts."),
    isHost: Boolean(hostRecord?.is_verified),
    // A mic whose row predates the column reads as on, matching the default.
    allowNumberPicks: micSettings?.allow_number_picks ?? true,
    error,
    notice,
    clearMessages: () => {
      setError(null);
      setNotice(null);
    },
    isRegistering: registerMutation.isPending,
    isClaiming: claimMutation.isPending,
    register: () => registerMutation.mutate(),
    checkIn,
    claimPosition: (wanted: number) => claimMutation.mutate(wanted),
    refreshLineup,
  };
}
