import { supabase } from "@/integrations/supabase/client";

/**
 * Revival comments: who is trying to bring a dead room back.
 *
 * The table is `venue_revival_comments`, NOT `mic_comments`. That name was
 * already taken by the per-mic correction thread (useMicComments.ts). This one
 * is per venue.
 *
 * Row level security does the work: anyone reads the visible ones, only a
 * signed-in person can insert and only as themselves, hiding and reporting go
 * through security definer functions, and nothing is ever hard deleted.
 */

const db = supabase as any;

export const REVIVAL_STATUSES = [
  { value: "trying_to_revive", label: "Trying to revive it" },
  { value: "checked_with_owner", label: "Checked in with the owner or management" },
  { value: "seem_interested", label: "They seem interested in comedy again" },
  { value: "not_interested", label: "They are not interested" },
  { value: "general_update", label: "General update" },
] as const;

export type RevivalStatus = (typeof REVIVAL_STATUSES)[number]["value"];

export const REVIVAL_LABEL: Record<RevivalStatus, string> = REVIVAL_STATUSES.reduce(
  (out, option) => ({ ...out, [option.value]: option.label }),
  {} as Record<RevivalStatus, string>,
);

export const REVIVAL_BODY_MAX = 500;

export interface RevivalComment {
  id: string;
  venue_slug: string;
  user_id: string;
  status: RevivalStatus;
  body: string | null;
  created_at: string;
  hidden_at: string | null;
  reported_at: string | null;
}

export const revivalCommentsQueryKey = ["venue-revival-comments"];

const MISSING_SCHEMA_CODES = new Set(["42703", "42P01", "PGRST205", "PGRST204", "42883"]);

function isMissingSchema(error: unknown): boolean {
  const code = (error as { code?: string } | null)?.code;
  return code !== undefined && MISSING_SCHEMA_CODES.has(code);
}

/**
 * Every visible comment, newest first, for the whole page.
 *
 * One read rather than one per venue: there are a few hundred venues and far
 * fewer comments, so a request per card would be the expensive way round.
 */
export async function fetchRevivalComments(): Promise<RevivalComment[]> {
  const { data, error } = await db
    .from("venue_revival_comments")
    .select("id, venue_slug, user_id, status, body, created_at, hidden_at, reported_at")
    .is("hidden_at", null)
    // id breaks the tie, so two updates posted in the same second always pick
    // the same "newest" one rather than flipping between page loads.
    .order("created_at", { ascending: false })
    .order("id", { ascending: false });

  if (error) {
    if (isMissingSchema(error)) return [];
    throw error;
  }
  return (data ?? []) as RevivalComment[];
}

export async function addRevivalComment(input: {
  venueSlug: string;
  status: RevivalStatus;
  body: string;
  userId: string;
}): Promise<void> {
  const { error } = await db.from("venue_revival_comments").insert({
    venue_slug: input.venueSlug,
    user_id: input.userId,
    status: input.status,
    body: input.body.trim().slice(0, REVIVAL_BODY_MAX) || null,
  });
  if (error) throw new Error(error.message);
}

/** Hide your own. The row stays; it just stops being readable. */
export async function hideMyRevivalComment(id: string): Promise<void> {
  const { error } = await db.rpc("hide_my_revival_comment", { p_id: id });
  if (error) throw new Error(error.message);
}

/** Flag somebody else's for Adam. It stays visible until he decides. */
export async function reportRevivalComment(id: string): Promise<void> {
  const { error } = await db.rpc("report_revival_comment", { p_id: id });
  if (error) throw new Error(error.message);
}

/* ------------------------------- grouping ------------------------------- */

export interface RevivalSummary {
  latest: RevivalComment;
  count: number;
  /** Somebody has said they are trying to revive this room. */
  isLead: boolean;
}

/** Comments by venue slug, plus the one line each card shows. */
export function groupRevival(comments: RevivalComment[]): {
  byVenue: Record<string, RevivalComment[]>;
  summary: Record<string, RevivalSummary>;
} {
  const byVenue: Record<string, RevivalComment[]> = {};
  for (const comment of comments) {
    (byVenue[comment.venue_slug] ??= []).push(comment);
  }

  const summary: Record<string, RevivalSummary> = {};
  for (const [slug, list] of Object.entries(byVenue)) {
    // fetchRevivalComments already sorts newest first.
    summary[slug] = {
      latest: list[0],
      count: list.length,
      isLead: list.some((comment) => comment.status === "trying_to_revive"),
    };
  }
  return { byVenue, summary };
}

/** "3 days ago", "today". Short enough to sit on one line of a card. */
export function timeAgo(iso: string, now: Date = new Date()): string {
  const days = Math.floor((now.getTime() - new Date(iso).getTime()) / 86_400_000);
  if (days <= 0) return "today";
  if (days === 1) return "yesterday";
  if (days < 30) return `${days} days ago`;
  const months = Math.round(days / 30);
  if (months < 12) return `${months} ${months === 1 ? "month" : "months"} ago`;
  const years = Math.round(days / 365);
  return `${years} ${years === 1 ? "year" : "years"} ago`;
}
