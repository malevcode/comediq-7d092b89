import { supabase } from '@/integrations/supabase/client';

/**
 * The numbers the profile shows, ported from the phone app so both platforms
 * count the same way.
 *
 * Sources: comediq-app src/queries/sets.ts (comicStatsFrom) and
 * src/queries/points.ts (fetchComediqPoints). Pointed at the website's own
 * Supabase client. Keep the two in step.
 */

const db = supabase as any;

export interface SetListItem {
  id: string;
  venue: string | null;
  recordedAt: string;
}

export interface ComicStats {
  setCount: number;
  venueCount: number;
  micCount: number;
  mostPlayedVenue: string | null;
}

export interface ComediqPoints {
  doing: number;
  signupBonus: number;
  hosting: number;
  points: number;
  credits: number;
}

export const NO_POINTS: ComediqPoints = {
  doing: 0,
  signupBonus: 0,
  hosting: 0,
  points: 0,
  credits: 0,
};

const REFERRAL_POINTS: Record<string, number> = { audience: 3, comic: 5, venue: 20 };

export const setsQueryKey = (userId?: string | null) => ['profile-sets', userId ?? 'none'];
export const comediqPointsQueryKey = (userId?: string | null) => ['comediq-points', userId ?? 'none'];

/** Every set this comic has logged, newest first. */
export async function fetchSets(userId: string): Promise<SetListItem[]> {
  const { data, error } = await db
    .from('sets')
    .select('id, venue, recorded_at')
    .eq('user_id', userId)
    .order('recorded_at', { ascending: false });

  // A profile is still worth showing when the sets table is not reachable.
  if (error) {
    console.warn('Could not load sets:', error.message);
    return [];
  }

  return ((data ?? []) as Array<Record<string, any>>).map((row) => ({
    id: String(row.id),
    venue: row.venue ?? null,
    recordedAt: row.recorded_at ?? '',
  }));
}

/** Mics, sets, venues and the most played room. Same shape as the app's. */
export function comicStatsFrom(sets: SetListItem[]): ComicStats {
  const venues = new Map<string, number>();

  for (const set of sets) {
    const venue = set.venue?.trim();
    if (!venue) continue;
    venues.set(venue, (venues.get(venue) ?? 0) + 1);
  }

  let mostPlayedVenue: string | null = null;
  let best = 0;
  for (const [venue, count] of venues) {
    if (count > best) {
      best = count;
      mostPlayedVenue = venue;
    }
  }

  return {
    setCount: sets.length,
    venueCount: venues.size,
    micCount: sets.filter((set) => Boolean(set.venue?.trim())).length,
    mostPlayedVenue,
  };
}

/**
 * Comediq points and credits.
 *
 * 1 point per verified check-in, 1 more when that night was also on a Comediq
 * list the comic signed up for, plus accepted referrals. Every 10 points is a
 * credit.
 */
export async function fetchComediqPoints(userId: string): Promise<ComediqPoints> {
  const { data: checkIns, error } = await db
    .from('user_mic_checkins')
    .select('mic_id, checkin_date')
    .eq('user_id', userId)
    .eq('is_verified', true);

  if (error) {
    console.warn('Could not load check-ins:', error.message);
    return NO_POINTS;
  }
  const rows = (checkIns ?? []) as Array<{ mic_id: string; checkin_date: string }>;

  const { data: signups } = await db
    .from('mic_signups')
    .select('status, mic_signup_events(mic_id, event_date)')
    .eq('user_id', userId)
    .neq('status', 'cancelled');

  const listed = new Set<string>();
  for (const row of (signups ?? []) as Array<Record<string, any>>) {
    const event = Array.isArray(row.mic_signup_events)
      ? row.mic_signup_events[0]
      : row.mic_signup_events;
    if (event?.mic_id && event?.event_date) listed.add(`${event.mic_id}|${event.event_date}`);
  }

  const doing = rows.length;
  const signupBonus = rows.filter((row) => listed.has(`${row.mic_id}|${row.checkin_date}`)).length;

  const { data: referred } = await db
    .from('referrals')
    .select('kind')
    .eq('referrer_id', userId)
    .eq('status', 'accepted');

  const referralPoints = ((referred ?? []) as Array<{ kind: string }>).reduce(
    (sum, row) => sum + (REFERRAL_POINTS[row.kind] ?? 0),
    0,
  );

  const points = doing + signupBonus + referralPoints;
  return { doing, signupBonus, hosting: 0, points, credits: Math.floor(points / 10) };
}

/**
 * A year of sets as week columns, for the heat map.
 *
 * Ported from buildHeatMap in the app's ProfileScreen so the two look alike.
 */
export function buildHeatMap(sets: Array<{ recordedAt: string }>, today: Date) {
  const weeks: number[][] = [];
  const counts = new Map<string, number>();

  for (const set of sets) {
    if (!set.recordedAt) continue;
    const key = new Date(set.recordedAt).toISOString().slice(0, 10);
    counts.set(key, (counts.get(key) ?? 0) + 1);
  }

  // 52 weeks back, starting on the Sunday of that week.
  const start = new Date(today);
  start.setDate(start.getDate() - 364);
  start.setDate(start.getDate() - start.getDay());

  let total = 0;
  const cursor = new Date(start);
  while (cursor <= today) {
    const week: number[] = [];
    for (let day = 0; day < 7; day += 1) {
      const key = cursor.toISOString().slice(0, 10);
      const count = cursor <= today ? (counts.get(key) ?? 0) : 0;
      total += count;
      week.push(Math.min(count, 3));
      cursor.setDate(cursor.getDate() + 1);
    }
    weeks.push(week);
  }

  return { weeks, total };
}

/** Blue only, from none to a busy day. */
export const HEAT_COLORS = ['rgba(255,255,255,0.08)', '#1E4894', '#2F66C4', '#8FC2F5'];
