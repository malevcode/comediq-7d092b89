/**
 * Free reservations for Malev & Friends (/MalevAndFriends).
 *
 * The write side goes through two database functions rather than a plain
 * insert, so the promo rules live in one place and cannot be faked from a
 * browser console: `reserve_show_spot` decides `source` from the code that was
 * typed and works out the StoryTime deadline itself.
 *
 * `show_reservations` is a new table. The two tables that already existed could
 * not take these rows: `show_rsvps.user_id` is NOT NULL and its flow requires a
 * login, and `ticket_purchases` is shaped for Stripe. Both are untouched. See
 * supabase/migrations/20261203140000_show_reservations.sql.
 */

import { supabase } from '@/integrations/supabase/client';

/** The Instagram account to tag in a StoryTime story. */
export const MALEV_IG_HANDLE = 'malevcomedy';

/** The show this page sells. Matched on title, which is what the rows carry. */
export const MALEV_SHOW_TITLE = 'Malev & Friends';

export type ReservationSource = 'direct' | 'promo' | 'storytime' | 'waitlist';

export interface MalevShow {
  id: string;
  title: string;
  show_date: string;
  show_time: string | null;
  doors_time: string | null;
  venue_name: string;
  venue_address: string | null;
  /** What the host writes about the night, editable at /manage/show/:id. */
  description?: string | null;
}

export interface ShowReservation {
  id: string;
  show_id: string | null;
  name: string | null;
  email: string;
  instagram_handle: string | null;
  party_size: number;
  promo_code: string | null;
  source: ReservationSource;
  story_due_at: string | null;
  story_posted: boolean;
  created_at: string;
  /** Set once the reservation becomes a ticket (2026-12-04). */
  user_id?: string | null;
  laughpass?: boolean;
  ticket_code?: string | null;
  ticket_no?: number | null;
  claimed_at?: string | null;
}

/** A show plus the one ticket a person holds for it. */
export interface TicketWithShow extends ShowReservation {
  audience_shows?: MalevShow | null;
}

/** Is this one of ours? The database agrees, in is_malev_show_title. */
export function isMalevShow(title?: string | null): boolean {
  return /malev\s*(&|and)\s*friends/i.test(title ?? '');
}

/** Today in New York as YYYY-MM-DD, so a show tonight still counts as upcoming. */
function todayNY(): string {
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'America/New_York' }).format(new Date());
}

/**
 * The next Malev & Friends show that has not happened yet, or null.
 *
 * `show_date` is text on audience_shows, in YYYY-MM-DD, so a string compare
 * sorts and filters correctly without parsing.
 */
export async function fetchNextMalevShow(): Promise<MalevShow | null> {
  const { data, error } = await (supabase as any)
    .from('audience_shows')
    .select('id, title, show_date, show_time, doors_time, venue_name, venue_address, description')
    .ilike('title', `%${MALEV_SHOW_TITLE}%`)
    .gte('show_date', todayNY())
    .order('show_date', { ascending: true })
    .limit(1);

  if (error) throw error;
  return ((data ?? [])[0] as MalevShow | undefined) ?? null;
}

export async function reserveShowSpot(input: {
  showId: string;
  name: string;
  email: string;
  instagramHandle?: string;
  partySize: number;
  promoCode?: string;
}): Promise<ShowReservation> {
  const { data, error } = await (supabase as any).rpc('reserve_show_spot', {
    p_show_id: input.showId,
    p_name: input.name,
    p_email: input.email,
    p_instagram_handle: input.instagramHandle || null,
    p_party_size: input.partySize,
    p_promo_code: input.promoCode || null,
  });

  if (error) throw new Error(error.message || 'That reservation did not go through.');
  return (Array.isArray(data) ? data[0] : data) as ShowReservation;
}

/**
 * Reserve and get a ticket back: a code for the QR and a running number.
 *
 * This wraps the original reserve_show_spot rather than replacing it, so the
 * promo rules live in exactly one place. A signed-in person has the ticket put
 * on their account straight away; a signed-out one claims it later by opening
 * their QR.
 */
export async function reserveShowTicket(input: {
  showId: string;
  name: string;
  email: string;
  instagramHandle?: string;
  partySize: number;
  promoCode?: string;
  useLaughpass?: boolean;
}): Promise<ShowReservation> {
  // v2 looks the code up in show_promo_codes instead of keying off the
  // literal word STORYTIME. reserve_show_ticket is left in place behind it.
  const { data, error } = await (supabase as any).rpc('reserve_show_ticket_v2', {
    p_show_id: input.showId,
    p_name: input.name,
    p_email: input.email,
    p_instagram_handle: input.instagramHandle || null,
    p_party_size: input.partySize,
    p_promo_code: input.promoCode || null,
    p_use_laughpass: Boolean(input.useLaughpass),
  });

  if (error) throw new Error(error.message || 'That reservation did not go through.');
  return (Array.isArray(data) ? data[0] : data) as ShowReservation;
}

/** Put a ticket on the signed-in account. What the QR link does. */
export async function claimTicket(code: string): Promise<ShowReservation> {
  const { data, error } = await (supabase as any).rpc('claim_ticket', { p_code: code });
  if (error) throw new Error(error.message || 'We could not find that ticket.');
  return (Array.isArray(data) ? data[0] : data) as ShowReservation;
}

/** One show by id, for /MalevAndFriends?show=<id>. */
export async function fetchShowById(showId: string): Promise<MalevShow | null> {
  const { data, error } = await (supabase as any)
    .from('audience_shows')
    .select('id, title, show_date, show_time, doors_time, venue_name, venue_address, description')
    .eq('id', showId)
    .maybeSingle();

  if (error) throw error;
  return (data as MalevShow | null) ?? null;
}

/** "Show #14": how many of these nights have run up to and including this one. */
export async function fetchShowNumber(showId: string): Promise<number | null> {
  const { data, error } = await (supabase as any).rpc('show_number', { p_show_id: showId });
  if (error) return null;
  return typeof data === 'number' ? data : null;
}

/** Every ticket on the signed-in account, newest show first. */
export async function fetchMyTickets(): Promise<TicketWithShow[]> {
  const { data, error } = await (supabase as any)
    .from('show_reservations')
    .select('*, audience_shows(id, title, show_date, show_time, doors_time, venue_name, venue_address)')
    .not('ticket_code', 'is', null)
    .order('created_at', { ascending: false });

  if (error) throw error;
  return (data ?? []) as TicketWithShow[];
}

/** An email left while no show is on sale. */
export async function joinShowWaitlist(email: string): Promise<ShowReservation> {
  const { data, error } = await (supabase as any).rpc('join_show_waitlist', { p_email: email });
  if (error) throw new Error(error.message || 'That email did not go through.');
  return (Array.isArray(data) ? data[0] : data) as ShowReservation;
}

/* ----------------------------- admin ----------------------------- */

export interface ReservationWithShow extends ShowReservation {
  audience_shows?: { title: string; show_date: string; venue_name: string } | null;
}

/** Every reservation, newest first. RLS allows this for admins only. */
export async function fetchAllReservations(): Promise<ReservationWithShow[]> {
  const { data, error } = await (supabase as any)
    .from('show_reservations')
    .select('*, audience_shows(title, show_date, venue_name)')
    .order('created_at', { ascending: false });

  if (error) throw error;
  return (data ?? []) as ReservationWithShow[];
}

export async function setStoryPosted(id: string, posted: boolean): Promise<void> {
  const { error } = await (supabase as any)
    .from('show_reservations')
    .update({ story_posted: posted })
    .eq('id', id);

  if (error) throw error;
}

/* --------------------------- formatting --------------------------- */

/** "2026-12-05" -> "Saturday, December 5". Parsed as a plain date, not UTC. */
export function formatShowDate(showDate: string): string {
  const [year, month, day] = showDate.slice(0, 10).split('-').map(Number);
  if (!year || !month || !day) return showDate;
  return new Date(year, month - 1, day).toLocaleDateString('en-US', {
    weekday: 'long',
    month: 'long',
    day: 'numeric',
  });
}

/** "21:00" -> "9:00 PM". Passes through anything already written for people. */
export function formatShowTime(showTime?: string | null): string | null {
  if (!showTime) return null;
  const match = showTime.trim().match(/^(\d{1,2}):(\d{2})/);
  if (!match) return showTime.trim();
  const hours = Number(match[1]);
  const minutes = match[2];
  const meridiem = hours >= 12 ? 'PM' : 'AM';
  const hour12 = hours % 12 === 0 ? 12 : hours % 12;
  return `${hour12}:${minutes} ${meridiem}`;
}

/** "Monday, December 7" for the StoryTime deadline, read in New York. */
export function formatStoryDue(storyDueAt: string): string {
  return new Date(storyDueAt).toLocaleDateString('en-US', {
    timeZone: 'America/New_York',
    weekday: 'long',
    month: 'long',
    day: 'numeric',
  });
}

/**
 * A one event .ics the browser can download.
 *
 * Times are written as local wall time with a TZID, which is what Calendar,
 * Google Calendar and Outlook all read correctly.
 */
export function buildShowIcs(show: MalevShow): string {
  const date = show.show_date.slice(0, 10).replace(/-/g, '');
  const time = (show.show_time ?? '20:00').trim().match(/^(\d{1,2}):(\d{2})/);
  const start = `${String(time ? Number(time[1]) : 20).padStart(2, '0')}${time ? time[2] : '00'}00`;
  const endHour = ((time ? Number(time[1]) : 20) + 2) % 24;
  const end = `${String(endHour).padStart(2, '0')}${time ? time[2] : '00'}00`;

  return [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//Comediq//Malev and Friends//EN',
    'BEGIN:VEVENT',
    `UID:malev-${show.id}@comediq.com`,
    `DTSTAMP:${new Date().toISOString().replace(/[-:]/g, '').split('.')[0]}Z`,
    `DTSTART;TZID=America/New_York:${date}T${start}`,
    `DTEND;TZID=America/New_York:${date}T${end}`,
    `SUMMARY:${show.title}`,
    `LOCATION:${[show.venue_name, show.venue_address].filter(Boolean).join(', ')}`,
    'DESCRIPTION:Your spot is reserved. See you there.',
    'END:VEVENT',
    'END:VCALENDAR',
  ].join('\r\n');
}
