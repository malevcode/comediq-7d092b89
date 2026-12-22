import type { CheckReply } from "@/api/hostChecks";

/** Where one host stands this month. The five colours on the /confirm list. */

export interface HostState {
  sent?: string;
  reply?: CheckReply;
  /** I sent it. */
  mine?: true;
  /** They asked for a change that is not on the listing yet. */
  change?: true;
  note?: string;
  /** Last time anything confirmed or checked one of their mics, from before /confirm too. */
  checked?: string;
}
export type Standing = "yes" | "no" | "waiting" | "todo" | "quiet";

const QUIET_DAYS = 60;
const monthOf = (date: Date) =>
  new Intl.DateTimeFormat("en-CA", { timeZone: "America/New_York", year: "numeric", month: "2-digit" }).format(date);

export function standingOf(state: HostState | undefined, now = new Date()): Standing {
  if (state?.sent && monthOf(new Date(state.sent)) === monthOf(now)) {
    if (!state.reply) return "waiting";
    return state.change || state.reply === "skip" || state.reply === "over" || state.reply === "stop" ? "no" : "yes";
  }
  const last = Math.max(state?.sent ? Date.parse(state.sent) : 0, state?.checked ? Date.parse(state.checked) : 0);
  return now.getTime() - last > QUIET_DAYS * 86400000 ? "quiet" : "todo";
}
