import { useQuery } from "@tanstack/react-query";
import { useAuth } from "@/contexts/AuthContext";
import { supabase } from "@/integrations/supabase/client";
import { OpenMic } from "@/types/openMic";
import { resolveMicTimes } from "@/utils/micTime";
import {
  hasUsableCoordinateData,
  loadCachedOpenMics,
  saveCachedOpenMics,
} from "@/utils/micDataCache";

const LIVE_COLUMNS = [
  "unique_identifier",
  "open_mic",
  "day",
  "start_time",
  "latest_end_time",
  "venue_name",
  "borough",
  "neighborhood",
  "location",
  "venue_type",
  "cost",
  "stage_time",
  "sign_up_instructions",
  "hosts_organizers",
  "changes_updates",
  "last_verified",
  "last_confirmed_at",
  "last_verified_at",
  "slug",
  "venue_slug",
  "city",
  "signup_enabled",
  "other_rules",
  "cover_image_url",
  "status",
  "frequency",
  "verification_count",
  "submission_date",
  "legacy_tag",
  "creator_id",
  "signup_method",
  "signup_url",
  "frequency_custom_text",
  "slots_enabled",
  "slot_duration_minutes",
  "latitude",
  "longitude",
  "geocoded_at",
  "geocoding_provider",
  "geocoding_score",
  "geocoding_match_address",
].join(",");

async function fetchFromStaticJson(): Promise<OpenMic[]> {
  const res = await fetch("/mics.json", { cache: "no-cache" });
  if (!res.ok) throw new Error(`Failed to fetch /mics.json: ${res.status}`);

  const mics = await res.json();
  if (!Array.isArray(mics)) throw new Error("Static mic data is invalid");
  if (!hasUsableCoordinateData(mics as OpenMic[])) {
    throw new Error("Static mic data is missing coordinates");
  }

  return (mics as OpenMic[]).map(withCleanTimes);
}

/** Shows "7PM" and "9" as "7:00 PM" and "9:00 PM" even before the database copy is fixed. */
function withCleanTimes(mic: OpenMic): OpenMic {
  const { start, end } = resolveMicTimes(mic.startTime || "", mic.latestEndTime || "");
  return { ...mic, startTime: start, latestEndTime: end };
}

export function mapSupabaseRow(row: any): OpenMic {
  return withCleanTimes({
    id: row.unique_identifier,
    openMic: row.open_mic || "",
    day: row.day || "",
    startTime: row.start_time || "",
    latestEndTime: row.latest_end_time || "",
    venueName: row.venue_name || "",
    borough: (row.borough || "").trim(),
    neighborhood: row.neighborhood || "",
    location: row.location || "",
    venueType: row.venue_type || "",
    cost: row.cost || "",
    stageTime: row.stage_time || "",
    signUpInstructions: row.sign_up_instructions || "",
    hosts: row.hosts_organizers || "",
    instagramHandle: row.changes_updates || "",
    lastVerified: row.last_verified || "",
    lastConfirmedAt: row.last_confirmed_at ?? null,
    lastVerifiedAt: row.last_verified_at ?? null,
    slug: row.slug || undefined,
    venueSlug: row.venue_slug || undefined,
    uniqueIdentifier: row.unique_identifier || "",
    city: row.city || "",
    signupEnabled: row.signup_enabled || false,
    isComediqRun: row.is_comediq_run || false,
    showId: row.show_id || undefined,
    mapIconUrl: row.map_icon_url || undefined,
    tags: Array.isArray(row.tags) ? row.tags : undefined,
    description: row.description || undefined,
    otherRules: row.other_rules || "",
    coverImageUrl: row.cover_image_url || undefined,
    status: row.status || "verified",
    frequency: row.frequency || "weekly",
    verificationCount: row.verification_count || 0,
    submissionDate: row.submission_date || undefined,
    legacyTag: row.legacy_tag || undefined,
    creatorId: row.creator_id || undefined,
    signupMethod: row.signup_method || undefined,
    signupUrl: row.signup_url || undefined,
    frequencyCustomText: row.frequency_custom_text || undefined,
    slotsEnabled: row.slots_enabled || false,
    slotDurationMinutes: row.slot_duration_minutes || 5,
    latitude: row.latitude ?? null,
    longitude: row.longitude ?? null,
    geocodedAt: row.geocoded_at ?? null,
    geocodingProvider: row.geocoding_provider ?? null,
    geocodingScore: row.geocoding_score ?? null,
    geocodingMatchAddress: row.geocoding_match_address ?? null,
  });
}

// Columns that exist in some environments and not others, because their
// migration has not been run everywhere yet. As of 2026-11-22 the live project
// has is_comediq_run and map_icon_url but not tags or description, so asking
// for all four at once would fail for everyone. Each one is dropped from the
// select if the database says it does not know it, and the mic list carries on
// without that field rather than breaking.
const OPTIONAL_COLUMNS = ["is_comediq_run", "map_icon_url", "tags", "description", "show_id"] as const;

async function selectMics(
  build: (columns: string) => PromiseLike<{ data: any[] | null; error: any }>,
): Promise<OpenMic[]> {
  let optional = [...OPTIONAL_COLUMNS] as string[];

  // At most one retry per optional column: each pass drops exactly the column
  // the error named, so this terminates.
  for (let attempt = 0; attempt <= OPTIONAL_COLUMNS.length; attempt += 1) {
    const columns = [LIVE_COLUMNS, ...optional].join(",");
    const res = await build(columns);
    if (!res.error) return (res.data || []).map(mapSupabaseRow);

    const message = String(res.error.message ?? "");
    const missing = optional.find((column) => message.includes(column));
    if (!missing) throw res.error;
    optional = optional.filter((column) => column !== missing);
  }

  throw new Error("Could not read the mic columns");
}

async function fetchFromSupabase(): Promise<OpenMic[]> {
  return selectMics((columns) =>
    supabase
      .from("open_mics_historical")
      .select(columns)
      .eq("active", true)
      .neq("status", "pending")
      .order("day", { ascending: true })
      .order("start_time", { ascending: true }),
  );
}

// mics.json refreshes a few minutes after a change, so fetch the last 30 days of
// rows live and merge them in. This is what makes a newly added mic appear for
// everyone right away.
async function fetchRecentFromSupabase(): Promise<OpenMic[]> {
  const since = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000).toISOString();
  return selectMics((columns) =>
    supabase
      .from("open_mics_historical")
      .select(columns)
      .eq("active", true)
      .neq("status", "pending")
      .gte("submission_date", since),
  );
}

function mergeRecent(base: OpenMic[], recent: OpenMic[]): OpenMic[] {
  if (recent.length === 0) return base;
  const recentIds = new Set(recent.map((m) => m.id));
  return [...base.filter((m) => !recentIds.has(m.id)), ...recent];
}

export const useOpenMics = (_tableName: "open_mics_historical" = "open_mics_historical") => {
  const { user, loading } = useAuth();
  const shouldUseLiveData = !!user;
  const cached = loadCachedOpenMics();

  return useQuery({
    queryKey: ["openMics", shouldUseLiveData ? "live" : "static"],
    queryFn: async (): Promise<OpenMic[]> => {
      if (shouldUseLiveData) {
        try {
          const rows = await fetchFromSupabase();
          if (rows.length > 0) saveCachedOpenMics(rows);
          return rows;
        } catch (e) {
          console.warn("[useOpenMics] Live Supabase fetch failed:", e);
        }
      }

      try {
        let rows = await fetchFromStaticJson();
        try {
          rows = mergeRecent(rows, await fetchRecentFromSupabase());
        } catch (e) {
          console.warn("[useOpenMics] Recent mics fetch failed:", e);
        }
        if (rows.length > 0) saveCachedOpenMics(rows);
        return rows;
      } catch (e) {
        console.warn("[useOpenMics] Static JSON fetch failed:", e);
        return cached ?? [];
      }
    },
    placeholderData: cached ?? undefined,
    enabled: !loading,
    staleTime: shouldUseLiveData ? 60 * 1000 : 5 * 60 * 1000,
    gcTime: Infinity,
    refetchOnMount: true,
    refetchOnReconnect: true,
    refetchOnWindowFocus: shouldUseLiveData,
    retry: 1,
  });
};
