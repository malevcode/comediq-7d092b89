import { Clock, Instagram, MapPin } from "lucide-react";
import { Link } from "react-router-dom";

import { PreferredNumberGrid } from "@/components/signup/PreferredNumberGrid";
import { useAuth } from "@/contexts/AuthContext";
import type { Registration } from "@/hooks/useMicRegistration";
import { v3colors } from "@/theme/v3";
import { parseStartTimeToMinutes, WINDOW_OPENS_BEFORE_MINUTES } from "@/utils/micCheckin";
import type { OpenMic } from "@/types/openMic";
import { formatMinutes } from "@/utils/venues";

/**
 * Sign up, check in, set: the three step cards the phone app shows on a mic
 * (src/components/mic/MicDetailScreen.tsx in comediq-app), with the same copy
 * and the same three states - idle, done with a tick, or faded because you are
 * not there yet.
 *
 * On the web these sit on the mic page itself rather than in a sheet, so a
 * comic standing in the room can check in without opening anything.
 */

/** A dashed step card. The register sheet draws its steps with this too. */
export function Step({
  n,
  title,
  children,
  done = false,
  faded = false,
}: {
  n: number;
  title: string;
  children: React.ReactNode;
  done?: boolean;
  faded?: boolean;
}) {
  return (
    <section
      className="rounded-[26px] px-5 py-4 transition-opacity"
      style={{
        border: `2px dashed ${v3colors.borderDashed}`,
        opacity: faded ? 0.45 : 1,
      }}
    >
      <div
        className="flex items-center gap-3 pb-3.5"
        style={{ borderBottom: `1px solid ${v3colors.borderSoft}` }}
      >
        <span
          className="flex h-8 w-8 items-center justify-center rounded-full font-bold text-white"
          // The board paints a done step green. The spec allows no green, so a
          // finished step is Comediq royal and an unreached one is grey.
          style={{ background: done || !faded ? v3colors.royal : v3colors.inactive }}
        >
          {done ? "✓" : n}
        </span>
        <span className="text-[17px] font-semibold" style={{ color: v3colors.ink }}>
          {title}
        </span>
      </div>
      <div className="pt-3.5">{children}</div>
    </section>
  );
}

/** "Check in opens 30 min before start (8:30 PM)", when the mic lists a time. */
function checkInOpensLabel(startTime?: string | null): string {
  const startMinutes = parseStartTimeToMinutes(startTime);
  if (startMinutes === null) return "Check in at the door";
  const opensAt = startMinutes - WINDOW_OPENS_BEFORE_MINUTES;
  return `Check in opens 30 min before start (${formatMinutes((opensAt + 24 * 60) % (24 * 60))})`;
}

function clockTime(iso: string) {
  return new Date(iso).toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" });
}

export function MicCheckInSteps({
  mic,
  venueName,
  registration,
  signInTo,
}: {
  mic: OpenMic;
  venueName: string;
  registration: Registration;
  /** Where to come back to after signing in. */
  signInTo: string;
}) {
  const { user } = useAuth();
  const registered = registration.state !== "idle";
  const checkedIn = registration.checkedIn;
  const where = mic.location || venueName;

  return (
    <div className="flex flex-col gap-3.5">
      <Step n={1} title="Sign up" done={registered}>
        <div className="text-xl font-semibold">
          {registered ? "You're on the list" : "Join the list"}
        </div>
        <div className="mt-3 flex items-center gap-2 text-base" style={{ color: v3colors.muted }}>
          <Clock className="h-4 w-4" aria-hidden="true" />
          {mic.signUpInstructions || "The host runs the list at the venue."}
        </div>

        {!registered &&
          (user ? (
            <button
              type="button"
              onClick={registration.register}
              disabled={registration.isRegistering}
              className="mt-4 flex h-[54px] w-full items-center justify-center rounded-full text-[17px] font-bold text-white"
              style={{ background: registration.isRegistering ? v3colors.busy : v3colors.royal }}
            >
              {registration.isRegistering ? "Adding you…" : "Sign me up"}
            </button>
          ) : (
            <Link
              to={`/auth/sign-in?next=${encodeURIComponent(signInTo)}`}
              className="mt-4 flex h-[54px] w-full items-center justify-center rounded-full text-[17px] font-bold text-white"
              style={{ background: v3colors.royal }}
            >
              Sign in to sign up
            </Link>
          ))}
      </Step>

      <Step n={2} title="Check in" done={checkedIn} faded={!registered}>
        <div className="text-xl font-semibold leading-snug">
          Be at {where} to lock your spot in the list order
        </div>
        <div className="mt-3 flex items-center gap-2.5 text-[17px]">
          <MapPin className="h-5 w-5" aria-hidden="true" />
          {where}
        </div>
        <div className="mt-2.5 flex items-center gap-2 text-base" style={{ color: v3colors.muted }}>
          <Clock className="h-4 w-4" aria-hidden="true" />
          {checkedIn && registration.lineup.find((row) => row.user_id === user?.id)?.checked_in_at
            ? `Checked in at ${clockTime(
                registration.lineup.find((row) => row.user_id === user?.id)!.checked_in_at!,
              )}`
            : checkInOpensLabel(mic.startTime)}
        </div>

        {registered && !checkedIn && (
          <>
            <button
              type="button"
              onClick={registration.checkIn}
              disabled={!registration.canCheckIn}
              className="mt-4 flex h-[54px] w-full items-center justify-center rounded-full text-[17px] font-bold text-white"
              style={{
                background: registration.canCheckIn
                  ? v3colors.royal
                  : registration.state === "checking"
                    ? v3colors.busy
                    : v3colors.inactive,
              }}
            >
              {registration.state === "checking" ? "Finding you…" : "Check in"}
            </button>
            <p className="mt-2 text-center text-sm" style={{ color: v3colors.muted }}>
              {registration.checkInReason}
            </p>
          </>
        )}

        {checkedIn && (
          <div className="mt-4">
            <div className="flex items-end justify-between">
              <div className="text-[40px] font-bold leading-none" style={{ color: v3colors.royal }}>
                You're #{registration.position}
              </div>
              {registration.listSize !== null && (
                <div className="text-base" style={{ color: v3colors.muted }}>
                  of {registration.listSize} on the list
                </div>
              )}
            </div>
            {registration.checkedInAhead !== null && (
              <div className="mt-2 text-base" style={{ color: v3colors.muted }}>
                {registration.checkedInAhead === 0
                  ? "Nobody ahead of you has checked in yet"
                  : `${registration.checkedInAhead} ahead of you ${
                      registration.checkedInAhead === 1 ? "has" : "have"
                    } checked in`}
              </div>
            )}
          </div>
        )}

        {/* The host can switch numbers off for a room they run strictly in
            arrival order, and then there is no grid to show a comic. */}
        {registered && !registration.allowNumberPicks && (
          <div className="mt-4 text-base" style={{ color: v3colors.muted }}>
            This host runs the list in check-in order.
          </div>
        )}

        {registered && registration.allowNumberPicks && registration.totalSpots !== null && (
          <div className="mt-4">
            <div className="mb-2 text-[15px] font-semibold" style={{ color: v3colors.ink }}>
              Pick your preferred number
            </div>
            <PreferredNumberGrid
              totalSpots={registration.totalSpots}
              lineup={registration.lineup}
              mySignupId={registration.signupId}
              canPick={checkedIn}
              busy={registration.isClaiming}
              onPick={registration.claimPosition}
            />
          </div>
        )}

        {registration.lineup.length > 0 && (
          <div className="mt-5">
            <div className="mb-2 text-[15px] font-semibold" style={{ color: v3colors.ink }}>
              Tonight's list
            </div>
            <ol className="m-0 flex list-none flex-col gap-1.5 p-0">
              {registration.lineup.map((row) => {
                const isMe = row.user_id === user?.id;
                const here = row.checked_in_at !== null;
                return (
                  <li
                    key={row.signup_id}
                    className="flex items-center gap-3 rounded-xl px-3 py-2 text-[15px]"
                    style={{
                      background: isMe ? v3colors.surfaceBlue : v3colors.white,
                      border: `1px solid ${isMe ? v3colors.sky : v3colors.borderSoft}`,
                      opacity: here ? 1 : 0.6,
                    }}
                  >
                    <span
                      className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-xs font-bold"
                      style={{
                        background: here ? v3colors.royal : v3colors.white,
                        border: here ? "none" : `1px solid ${v3colors.borderField}`,
                        color: here ? v3colors.white : v3colors.muted,
                      }}
                    >
                      {row.lineup_position}
                    </span>
                    <span className="font-semibold" style={{ color: v3colors.ink }}>
                      {isMe ? `${row.display_name} (you)` : row.display_name}
                    </span>
                    <span className="ml-auto text-sm" style={{ color: v3colors.muted }}>
                      {here ? "Here" : "Not here yet"}
                    </span>
                  </li>
                );
              })}
            </ol>
          </div>
        )}
      </Step>

      <Step n={3} title="Set" faded={!checkedIn}>
        <div className="text-xl font-semibold">Build your set list and record your set</div>
        <div className="mt-3 flex items-center gap-2.5 text-[17px]">
          <Instagram className="h-5 w-5" aria-hidden="true" />
          Tag {mic.instagramHandle || "Comediq"} if you post your set
        </div>
        <div className="mt-4 grid grid-cols-2 gap-2.5">
          <Link
            to={checkedIn ? "/track-sets" : "#"}
            aria-disabled={!checkedIn}
            onClick={(event) => !checkedIn && event.preventDefault()}
            className="flex h-[54px] items-center justify-center rounded-full text-base font-bold"
            style={{
              border: `2px solid ${v3colors.royal}`,
              color: v3colors.royal,
              opacity: checkedIn ? 1 : 0.5,
            }}
          >
            Build set list
          </Link>
          <Link
            to={checkedIn ? "/track-sets" : "#"}
            aria-disabled={!checkedIn}
            onClick={(event) => !checkedIn && event.preventDefault()}
            className="flex h-[54px] items-center justify-center rounded-full text-base font-bold text-white"
            style={{ background: v3colors.royal, opacity: checkedIn ? 1 : 0.5 }}
          >
            Record set
          </Link>
        </div>
      </Step>

      {registration.notice && (
        <p className="text-sm font-semibold" style={{ color: v3colors.royal }} role="status">
          {registration.notice}
        </p>
      )}
      {registration.error && (
        <p className="text-sm" style={{ color: "#B3261E" }} role="alert">
          {registration.error}
        </p>
      )}
    </div>
  );
}
