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
  /** 2026-12-07: the number printed on the ticket, unique site-wide. */
  ticket_serial?: number | null;
  cancelled_at?: string | null;
  checked_in_at?: string | null;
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

/* ------------------------- the ticket, v2 ------------------------- */
/*
 * Added 2026-12-07 for the ticket redesign. Everything above is left alone:
 * reserve_show_ticket_v2 and claim_ticket still do the reserving and claiming.
 */

/** One ticket and its show, as show_ticket_for_key returns them. */
export interface TicketView {
  id: string;
  name: string;
  party_size: number;
  ticket_code: string | null;
  ticket_no: number | null;
  ticket_serial: number | null;
  source: string | null;
  laughpass: boolean | null;
  cancelled_at: string | null;
  checked_in_at: string | null;
  user_id: string | null;
  show_id: string;
  show_title: string;
  show_date: string;
  show_time: string | null;
  doors_time: string | null;
  venue_name: string | null;
  venue_address: string | null;
  show_number: number | null;
}

/**
 * The next night that is actually happening, skipping cancelled dates.
 *
 * Replaces fetchNextMalevShow for the ticket page. That one had no filter on
 * is_active or status, so a skipped Saturday (2026-10-24 and 2026-10-31 are
 * both stored as is_active false, status cancelled) would have been advertised
 * as the next show. It also picked up the recurring parent row, which shares
 * its date with the first instance.
 */
export async function fetchNextMalevShowV2(): Promise<MalevShow | null> {
  const { data, error } = await (supabase as any).rpc('next_malev_show');
  if (error) throw new Error(error.message);
  const row = Array.isArray(data) ? data[0] : data;
  return (row as MalevShow | null) ?? null;
}

/**
 * Every upcoming night that is actually happening, soonest first, for the
 * date picker on /storytime and /MalevAndFriends.
 *
 * Same filters as next_malev_show (no recurring parent, nothing inactive or
 * cancelled), read straight from audience_shows, which anon can already
 * select. Added 2026-12-18; nothing above changed.
 */
export async function fetchUpcomingMalevShows(limit = 12): Promise<MalevShow[]> {
  const { data, error } = await (supabase as any)
    .from('audience_shows')
    .select('id, title, show_date, show_time, doors_time, venue_name, venue_address, description, is_recurring, is_active, status')
    .ilike('title', '%malev%friends%')
    .gte('show_date', todayNY())
    .order('show_date', { ascending: true })
    .limit(limit * 2);

  if (error) throw new Error(error.message);
  return ((data ?? []) as Array<MalevShow & { is_recurring?: boolean; is_active?: boolean; status?: string }>)
    .filter((row) => isMalevShow(row.title))
    .filter((row) => !row.is_recurring && row.is_active !== false && row.status !== 'cancelled')
    .slice(0, limit);
}

/** "Show #14", counted in Saturdays from the base Adam sets in the admin. */
export async function fetchMalevShowNumber(showId: string): Promise<number | null> {
  const { data, error } = await (supabase as any).rpc('malev_show_number', { p_show_id: showId });
  if (error) return null;
  return typeof data === 'number' ? data : null;
}

/**
 * Open a ticket from /t/<key>, where key is the QR code or the ticket number.
 *
 * A code works for anybody holding it. A number only works for the person it
 * belongs to, because numbers are guessable and the ticket carries a name.
 */
export async function fetchTicketByKey(key: string): Promise<TicketView | null> {
  const { data, error } = await (supabase as any).rpc('show_ticket_for_key', { p_key: key });
  if (error) throw new Error(error.message);
  const row = Array.isArray(data) ? data[0] : data;
  return (row as TicketView | null) ?? null;
}

/** "Can't make it?" Frees the spot without deleting the row. */
export async function cancelReservation(code: string): Promise<'cancelled' | 'already' | 'unknown'> {
  const { data, error } = await (supabase as any).rpc('cancel_show_reservation', { p_code: code });
  if (error) throw new Error(error.message);
  return (data as 'cancelled' | 'already' | 'unknown') ?? 'unknown';
}

/** The door marks somebody in. Admins only; the function checks again. */
export async function checkInReservation(id: string, inDoor = true): Promise<string | null> {
  const { data, error } = await (supabase as any).rpc('check_in_show_reservation', { p_id: id, p_in: inDoor });
  if (error) throw new Error(error.message);
  return (data as string | null) ?? null;
}

/* --------------------------- calendar --------------------------- */

/** The show's start and end as plain local parts, so no time zone maths leaks in. */
function showClock(show: { show_date: string; show_time?: string | null }) {
  const date = show.show_date.slice(0, 10);
  const match = (show.show_time ?? '20:00').trim().match(/^(\d{1,2}):(\d{2})/);
  const hour = match ? Number(match[1]) : 20;
  const minute = match ? match[2] : '00';
  return {
    date: date.replace(/-/g, ''),
    start: `${String(hour).padStart(2, '0')}${minute}00`,
    end: `${String((hour + 2) % 24).padStart(2, '0')}${minute}00`,
  };
}

/**
 * A one event .ics with a 2 hour alert.
 *
 * buildShowIcs above is kept as it was. This one adds the VALARM and the
 * ticket link, and is what the ticket screen downloads.
 */
export function buildTicketIcs(
  show: MalevShow,
  options: { ticketUrl?: string; address?: string | null } = {},
): string {
  const { date, start, end } = showClock(show);
  const where = [show.venue_name, options.address ?? show.venue_address].filter(Boolean).join(', ');
  const stamp = new Date().toISOString().replace(/[-:]/g, '').split('.')[0];

  return [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//Comediq//Malev and Friends//EN',
    'CALSCALE:GREGORIAN',
    'BEGIN:VEVENT',
    `UID:malev-${show.id}@comediq.com`,
    `DTSTAMP:${stamp}Z`,
    `DTSTART;TZID=America/New_York:${date}T${start}`,
    `DTEND;TZID=America/New_York:${date}T${end}`,
    `SUMMARY:${show.title}`,
    `LOCATION:${where}`,
    `DESCRIPTION:Your spot is reserved.${options.ticketUrl ? ` Your ticket: ${options.ticketUrl}` : ''}`,
    'BEGIN:VALARM',
    'TRIGGER:-PT2H',
    'ACTION:DISPLAY',
    'DESCRIPTION:Malev & Friends in 2 hours',
    'END:VALARM',
    'END:VEVENT',
    'END:VCALENDAR',
  ].join('\r\n');
}

/**
 * An "add to Google Calendar" link.
 *
 * Google takes the times as UTC. New York is UTC-5 in winter and UTC-4 on
 * daylight time, worked out from the date itself rather than assumed, because
 * this show runs all year.
 */
export function googleCalendarUrl(
  show: MalevShow,
  options: { ticketUrl?: string; address?: string | null } = {},
): string {
  const [year, month, day] = show.show_date.slice(0, 10).split('-').map(Number);
  const match = (show.show_time ?? '20:00').trim().match(/^(\d{1,2}):(\d{2})/);
  const hour = match ? Number(match[1]) : 20;
  const minute = match ? Number(match[2]) : 0;

  // Is this date inside US daylight time? Ask the runtime rather than guess.
  const offsetHours = (() => {
    const probe = new Date(Date.UTC(year, month - 1, day, 12));
    const tz = new Intl.DateTimeFormat('en-US', {
      timeZone: 'America/New_York',
      timeZoneName: 'short',
    }).format(probe);
    return tz.includes('EDT') ? 4 : 5;
  })();

  const startUtc = new Date(Date.UTC(year, month - 1, day, hour + offsetHours, minute));
  const endUtc = new Date(startUtc.getTime() + 2 * 60 * 60 * 1000);
  const stamp = (d: Date) => d.toISOString().replace(/[-:]/g, '').split('.')[0] + 'Z';

  const params = new URLSearchParams({
    action: 'TEMPLATE',
    text: show.title,
    dates: `${stamp(startUtc)}/${stamp(endUtc)}`,
    location: [show.venue_name, options.address ?? show.venue_address].filter(Boolean).join(', '),
    details: `Your spot is reserved.${options.ticketUrl ? ` Your ticket: ${options.ticketUrl}` : ''}`,
  });
  return `https://calendar.google.com/calendar/render?${params.toString()}`;
}

/** "Sat Dec 12", the way the ticket writes it. */
export function shortShowDate(showDate: string): string {
  const [year, month, day] = showDate.slice(0, 10).split('-').map(Number);
  if (!year || !month || !day) return showDate;
  return new Date(year, month - 1, day)
    .toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' })
    .replace(',', '');
}

/** Doors is half an hour before the show unless the row says otherwise. */
export function doorsTimeLabel(show: { doors_time?: string | null; show_time?: string | null }): string {
  if (show.doors_time) return formatShowTime(show.doors_time) ?? '';
  const match = (show.show_time ?? '').trim().match(/^(\d{1,2}):(\d{2})/);
  if (!match) return '';
  const minutes = Number(match[1]) * 60 + Number(match[2]) - 30;
  const wrapped = (minutes + 24 * 60) % (24 * 60);
  const hh = String(Math.floor(wrapped / 60)).padStart(2, '0');
  const mm = String(wrapped % 60).padStart(2, '0');
  return formatShowTime(`${hh}:${mm}`) ?? '';
}

/** A map link that opens the right app on a phone and Google Maps elsewhere. */
export function mapsUrl(address: string): string {
  return `https://maps.google.com/?q=${encodeURIComponent(address)}`;
}
