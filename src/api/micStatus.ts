import { supabase } from "@/integrations/supabase/client";

/** Data for /cancelled and the past mics on /historical-mics. Every read and write is a function. */

export type MemoryKind = "good" | "bad" | "why";

export interface MicMemory {
  id: string;
  kind: MemoryKind;
  body: string;
  at: string;
  mine?: boolean;
}

interface MicBasics {
  id: string;
  name: string;
  venue?: string | null;
  neighborhood?: string | null;
  city?: string | null;
  slug?: string | null;
  day?: string | null;
  time?: string | null;
}

/** A mic that is off. Missing fields are things we do not know, never guesses. */
export interface DeadMicRow extends MicBasics {
  /** The venue's key on /historical-mics, for the map. */
  venue_slug?: string;
  cost?: string;
  ended?: string;
  reason?: string;
  note?: string;
  last_checked?: string;
  likes?: number;
  dislikes?: number;
  memories?: MicMemory[];
}

export interface StatusBoard {
  skipping: Array<MicBasics & { date: string; reason: string | null; by_host: boolean }>;
  unconfirmed: Array<MicBasics & { asked: string | null; last_confirmed: string | null }>;
  waiting: number;
  cancelled: DeadMicRow[];
  changed: Array<{
    mic_id: string; name: string; venue: string | null; neighborhood: string | null; slug: string | null; day: string | null;
    start_time: string | null; on_date: string; field: string; old_value: string | null; new_value: string | null;
  }>;
}

export interface OverReport extends MicBasics {
  ig: string;
  reason?: string;
  note: string | null;
  at: string;
}

async function call<T>(name: string, args?: Record<string, unknown>): Promise<T> {
  const { data, error } = await (supabase as any).rpc(name, args);
  if (error) throw new Error(error.message);
  return data as T;
}

export const fetchStatusBoard = () => call<StatusBoard>("mic_status_board");

/** Mics tagged "unconfirmed" in open_mics_historical.tags. Remove the tag to take one off. */
export async function fetchTaggedUnconfirmed(): Promise<StatusBoard["unconfirmed"]> {
  const { data, error } = await (supabase as any)
    .from("open_mics_historical")
    .select("unique_identifier, open_mic, day, start_time, venue_name, neighborhood, city, slug, last_verified_at")
    .eq("active", true)
    .contains("tags", ["unconfirmed"]);
  if (error) throw new Error(error.message);
  return (data ?? []).map((row: any) => ({
    id: row.unique_identifier, name: row.open_mic, day: row.day, time: row.start_time, venue: row.venue_name,
    neighborhood: row.neighborhood, city: row.city, slug: row.slug, asked: null, last_confirmed: row.last_verified_at,
  }));
}

/** One venue's past mics, or every older mic whose end date we never recorded. */
export const fetchGraveyard = (venueSlug: string | null = null) => call<DeadMicRow[]>("mic_graveyard", { p_venue: venueSlug });
export const addMemory = (micId: string, kind: MemoryKind, body: string) =>
  call<void>("add_mic_memory", { p_mic: micId, p_kind: kind, p_body: body });
export const flagMemory = (id: string) => call<"hidden" | "reported">("flag_memory", { p_id: id });
export const fetchOverReports = () => call<OverReport[]>("admin_mics_said_over");
export const cancelMic = (micId: string, reason: string, note: string) =>
  call<void>("admin_cancel_mic", { p_mic: micId, p_reason: reason, p_note: note });
