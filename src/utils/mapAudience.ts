// What the map draws, by who is looking at it.
//
// Three people open the same map and want three different things:
//
//   audience / signed out  the shows they could buy a ticket to this week,
//                          plus whatever we are featuring. Not 450 open mics,
//                          which mean nothing to someone who does not perform.
//   comedian               mics, and by default only the ones running TONIGHT,
//                          with a toggle out to this week and to all of them.
//   producer               the audience map, plus their own listings, always,
//                          so a host can see their room on the map whatever
//                          night it is.
//
// Pure on purpose: no React, no Supabase, no Mapbox. This file is kept
// deliberately identical to the mobile app's `src/utils/mapAudience.ts`
// (malevcode/comediq-app) so the phone and the site cannot disagree about who
// sees what. The only difference between the two copies is the row shape:
// the web reads camelCase `OpenMic`, the app reads snake_case Postgres rows,
// so each copy takes the few fields it needs through small accessors.

import type { OpenMic } from '@/types/openMic';
import { micRunsOnDate, toIsoDate } from '@/utils/micOccurrences';
import { micIdOf, skipKey, type SkipKeys } from '@/utils/venues';

/** How much of the week a comedian is looking at. */
export type MapScope = 'tonight' | 'week' | 'all';

export const MAP_SCOPES: ReadonlyArray<{ value: MapScope; label: string }> = [
  { value: 'tonight', label: 'Tonight' },
  { value: 'week', label: 'This week' },
  { value: 'all', label: 'All mics' },
];

export const DEFAULT_MAP_SCOPE: MapScope = 'tonight';

export function isMapScope(value: unknown): value is MapScope {
  return value === 'tonight' || value === 'week' || value === 'all';
}

/** Everything on this map is in New York, so "today" is New York's today. */
export const MAP_TIME_ZONE = 'America/New_York';

/**
 * Midnight today in New York, as a local Date.
 *
 * A comic in Los Angeles at 10pm on Tuesday is looking at Wednesday's mics,
 * because the mics are in New York. `en-CA` formats as "YYYY-MM-DD", which is
 * the one locale whose output parses back without rearranging.
 */
export function todayInMapTimeZone(now: Date = new Date()): Date {
  const iso = new Intl.DateTimeFormat('en-CA', { timeZone: MAP_TIME_ZONE }).format(now);
  const [year, month, day] = iso.split('-').map(Number);
  return new Date(year, month - 1, day);
}

/** `count` days starting today, in New York. */
export function mapDateWindow(now: Date = new Date(), count = 8): Date[] {
  const start = todayInMapTimeZone(now);
  return Array.from({ length: count }, (_, offset) => {
    const date = new Date(start);
    date.setDate(start.getDate() + offset);
    return date;
  });
}

/** Today, through seven more days: the window the audience map and the shows use. */
export const MAP_WEEK_DAYS = 8;

/** True when this row is a show rather than an open mic. */
export function isShowRow(mic: OpenMic): boolean {
  return Boolean((mic as { isShow?: boolean }).isShow);
}

/**
 * Does this mic run on this date, as the map means it?
 *
 * Three gates, in the order they are cheapest to check: the listing is active,
 * the weekday and the frequency rules put it on this date, and the host has not
 * marked the date as skipped.
 */
export function micOnDate(mic: OpenMic, date: Date, skips: SkipKeys): boolean {
  if (!isMicActive(mic)) return false;
  if (!micRunsOnDate(mic, date)) return false;
  const id = micIdOf(mic);
  return !(id !== null && skips.has(skipKey(id, toIsoDate(date))));
}

/**
 * A listing counts as active unless it says otherwise.
 *
 * `status` is the real signal on `open_mics_historical`: a host's new listing
 * arrives as 'trial', an admin promotes it to 'verified', and a dead one is
 * 'inactive'. The scraped historical rows carry no status at all, which is why
 * a missing value reads as active rather than as off.
 */
export function isMicActive(mic: OpenMic): boolean {
  const active = (mic as { active?: boolean | null }).active;
  if (active === false) return false;
  const status = typeof mic.status === 'string' ? mic.status.trim().toLowerCase() : '';
  return status !== 'inactive' && status !== 'closed' && status !== 'rejected';
}

/** Mics running today in New York. */
export function micsTonight(mics: OpenMic[], skips: SkipKeys, now = new Date()): OpenMic[] {
  const today = todayInMapTimeZone(now);
  return mics.filter((mic) => micOnDate(mic, today, skips));
}

/** Mics running on any of the next eight days, today included. */
export function micsThisWeek(mics: OpenMic[], skips: SkipKeys, now = new Date()): OpenMic[] {
  const days = mapDateWindow(now, MAP_WEEK_DAYS);
  return mics.filter((mic) => days.some((date) => micOnDate(mic, date, skips)));
}

/** Everything still listed. The toggle's widest setting. */
export function micsAll(mics: OpenMic[]): OpenMic[] {
  return mics.filter(isMicActive);
}

export function micsForScope(
  mics: OpenMic[],
  scope: MapScope,
  skips: SkipKeys,
  now = new Date(),
): OpenMic[] {
  if (scope === 'all') return micsAll(mics);
  if (scope === 'week') return micsThisWeek(mics, skips, now);
  return micsTonight(mics, skips, now);
}

/** Who the map is being drawn for. */
export type MapRole = 'audience' | 'comedian' | 'producer';

/**
 * Which map this visitor gets.
 *
 * Signed out is audience: someone who has not told us anything is far more
 * likely to be looking for a show to go to than for the 7pm sign-up list.
 * Signed in with nothing stated is a comedian, because that is what the rest of
 * the site already assumes (see `useAccountType`) and a comic who skipped the
 * signup question should not lose the mic map over it.
 */
export function mapRoleFor(signedIn: boolean, accountType: string | null | undefined): MapRole {
  if (!signedIn) return 'audience';
  if (accountType === 'audience') return 'audience';
  if (accountType === 'producer') return 'producer';
  return 'comedian';
}

export interface MapAudienceInput {
  /** From `mapRoleFor`. */
  role: MapRole;
  /** Which part of the week a comedian asked for. Ignored for everyone else. */
  scope: MapScope;
  /** Every open mic row. */
  mics: OpenMic[];
  /** This week's shows, already shaped like mic rows. */
  shows: OpenMic[];
  /** Mic of the day, plus any paid placement running today. */
  featuredMicIds: ReadonlySet<string>;
  /** The signed-in producer's own listing ids. */
  ownMicIds?: ReadonlySet<string>;
  skips: SkipKeys;
  now?: Date;
}

export interface MapAudienceResult {
  /** The rows the map should draw. */
  mics: OpenMic[];
  /** Of those, the ones that get the bigger featured bubble. */
  featuredMicIds: ReadonlySet<string>;
  /** True when the Tonight / This week / All mics toggle belongs on screen. */
  showScopeToggle: boolean;
}

/**
 * The one rule both platforms call.
 *
 * A featured mic earns its bubble on the audience map even though no other mic
 * does — that is what the spot is sold as. On the comedian map it has to be
 * running today like anything else, because a comic looking at Tonight is
 * deciding where to walk, and a bubble for a mic that is not on tonight is the
 * exact mistake the map exists to prevent.
 */
export function visibleMapMics(input: MapAudienceInput): MapAudienceResult {
  const { role, scope, mics, shows, featuredMicIds, ownMicIds, skips } = input;
  const now = input.now ?? new Date();
  const isComedian = role === 'comedian';

  const byId = new Map<string, OpenMic>();
  const add = (row: OpenMic) => {
    const id = micIdOf(row);
    if (id !== null && !byId.has(id)) byId.set(id, row);
  };

  if (isComedian) {
    // Mics for the chosen slice of the week. Featured mics are in this list
    // like any other, and are only featured when they are actually on today.
    for (const mic of micsForScope(mics, scope, skips, now)) add(mic);

    const today = todayInMapTimeZone(now);
    const featuredToday = new Set<string>();
    for (const [id, row] of byId) {
      if (featuredMicIds.has(id) && micOnDate(row, today, skips)) featuredToday.add(id);
    }

    return { mics: [...byId.values()], featuredMicIds: featuredToday, showScopeToggle: true };
  }

  // Audience, producer, and anyone not signed in.
  for (const show of showsThisWeek(shows, now)) add(show);

  const featured = new Set<string>();
  for (const mic of micsAll(mics)) {
    const id = micIdOf(mic);
    if (id === null || !featuredMicIds.has(id)) continue;
    add(mic);
    featured.add(id);
  }

  // A producer always sees their own rooms, on whatever night, so they can
  // check their pin is where they think it is.
  if (role === 'producer' && ownMicIds && ownMicIds.size > 0) {
    for (const mic of mics) {
      const id = micIdOf(mic);
      if (id !== null && ownMicIds.has(id)) add(mic);
    }
  }

  return { mics: [...byId.values()], featuredMicIds: featured, showScopeToggle: false };
}

/**
 * Shows inside the window, by their own date.
 *
 * A show row carries one `showDate`, unlike a mic, which carries a weekday and
 * a repeat rule. Rows with no date are kept: the query that fetched them has
 * already bounded the window, so dropping them here would only lose a show
 * whose date column is empty.
 */
export function showsThisWeek(shows: OpenMic[], now = new Date()): OpenMic[] {
  const days = new Set(mapDateWindow(now, MAP_WEEK_DAYS).map(toIsoDate));
  return shows.filter((show) => {
    const date = (show as { showDate?: string | null }).showDate;
    return !date || days.has(String(date).slice(0, 10));
  });
}
