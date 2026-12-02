import { useState } from "react";

import type { LineupRow } from "@/api/signups";
import { v3colors } from "@/theme/v3";

/**
 * The numbers on the list, as a grid of squares you can tap.
 *
 * This is the paper signup sheet: one square per spot, a comic's initials in
 * the ones that are gone. A comic who is checked in at the venue taps an open
 * square to take it. A host taps any square and picks who goes there, and the
 * host always wins.
 *
 * Blue and white only, per the v3 spec:
 *   taken  - filled royal, the comic's initials in white
 *   yours  - sky outline on white
 *   open   - white
 */

/** "Marta Vee" -> "MV". The name a square has room for. */
function initialsOf(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "?";
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
}

export function PreferredNumberGrid({
  totalSpots,
  lineup,
  mySignupId,
  canPick,
  onPick,
  isHost = false,
  onHostAssign,
  busy = false,
}: {
  /** How many numbers the sheet has. */
  totalSpots: number;
  lineup: LineupRow[];
  mySignupId: string | null;
  /** False until the comic is checked in: the grid shows, but it does not take taps. */
  canPick: boolean;
  onPick: (position: number) => void;
  isHost?: boolean;
  onHostAssign?: (signupId: string, position: number | null) => void;
  busy?: boolean;
}) {
  // Which square the host is filling. Null when nobody is choosing.
  const [hostPicking, setHostPicking] = useState<number | null>(null);

  if (totalSpots < 1) return null;

  const numbers = Array.from({ length: totalSpots }, (_, index) => index + 1);
  const holderOf = (position: number) =>
    lineup.find((row) => row.preferred_position === position) ?? null;

  const squareStyle = (mine: boolean, taken: boolean) => {
    if (mine) {
      return {
        background: v3colors.white,
        border: `2px solid ${v3colors.sky}`,
        color: v3colors.royal,
      };
    }
    if (taken) {
      return { background: v3colors.royal, border: `2px solid ${v3colors.royal}`, color: v3colors.white };
    }
    return {
      background: v3colors.white,
      border: `1px solid ${v3colors.borderField}`,
      color: v3colors.ink,
    };
  };

  return (
    <div>
      <div className="grid grid-cols-5 gap-2 sm:grid-cols-6">
        {numbers.map((position) => {
          const holder = holderOf(position);
          const mine = Boolean(holder && mySignupId && holder.signup_id === mySignupId);
          const taken = Boolean(holder);
          const tappable = (isHost || canPick) && !busy;

          const label = mine
            ? `You are on number ${position}. Tap to keep it.`
            : taken
              ? `Number ${position}, taken by ${holder!.display_name}`
              : `Take number ${position}`;

          return (
            <button
              key={position}
              type="button"
              disabled={!tappable}
              aria-label={label}
              aria-pressed={mine}
              title={taken ? holder!.display_name : undefined}
              onClick={() => {
                if (isHost) {
                  setHostPicking((current) => (current === position ? null : position));
                  return;
                }
                // Tapping your own number keeps it, which is a no-op worth
                // letting through: it reads back "You're #N" either way.
                onPick(position);
              }}
              className="flex aspect-square flex-col items-center justify-center rounded-xl text-sm font-bold leading-none transition-opacity disabled:opacity-60"
              style={{
                ...squareStyle(mine, taken),
                cursor: tappable ? "pointer" : "default",
              }}
            >
              <span className={taken && !mine ? "text-[11px] font-semibold" : ""}>{position}</span>
              {taken && (
                <span className="mt-0.5 text-[11px] font-semibold">
                  {mine ? "You" : initialsOf(holder!.display_name)}
                </span>
              )}
            </button>
          );
        })}
      </div>

      {!canPick && !isHost && (
        <p className="mt-3 text-sm" style={{ color: v3colors.muted }}>
          Check in at the venue to pick your number.
        </p>
      )}

      {isHost && hostPicking !== null && onHostAssign && (
        <div
          className="mt-3 rounded-2xl p-3"
          style={{ background: v3colors.white, border: `1px solid ${v3colors.border}` }}
        >
          <div className="mb-2 text-sm font-semibold" style={{ color: v3colors.ink }}>
            Who goes on #{hostPicking}?
          </div>
          <div className="flex flex-col gap-1.5">
            {lineup.map((row) => (
              <button
                key={row.signup_id}
                type="button"
                disabled={busy}
                onClick={() => {
                  onHostAssign(row.signup_id, hostPicking);
                  setHostPicking(null);
                }}
                className="flex items-center justify-between rounded-lg px-3 py-2 text-left text-sm"
                style={{ background: v3colors.surfaceBlue, color: v3colors.ink }}
              >
                <span className="font-semibold">{row.display_name}</span>
                <span style={{ color: v3colors.muted }}>
                  {row.preferred_position === null ? "no number" : `on #${row.preferred_position}`}
                </span>
              </button>
            ))}
            {holderOf(hostPicking) && (
              <button
                type="button"
                disabled={busy}
                onClick={() => {
                  onHostAssign(holderOf(hostPicking)!.signup_id, null);
                  setHostPicking(null);
                }}
                className="rounded-lg px-3 py-2 text-left text-sm font-semibold"
                style={{ background: v3colors.white, border: `1px solid ${v3colors.borderField}`, color: v3colors.royal }}
              >
                Clear #{hostPicking}
              </button>
            )}
            <button
              type="button"
              onClick={() => setHostPicking(null)}
              className="px-3 py-1 text-left text-sm"
              style={{ color: v3colors.muted }}
            >
              Cancel
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
