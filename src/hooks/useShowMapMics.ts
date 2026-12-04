import { useQuery } from '@tanstack/react-query';

import { supabase } from '@/integrations/supabase/client';
import type { OpenMic } from '@/types/openMic';
import { isMissingSchemaError } from '@/hooks/useMicSkips';
import { MAP_WEEK_DAYS, mapDateWindow } from '@/utils/mapAudience';
import { toIsoDate } from '@/utils/micOccurrences';

/**
 * This week's shows, shaped like mic rows so the map can draw them with the
 * same code.
 *
 * Why not `useAudienceShows`: that hook feeds the Laugh tab, and its query
 * carries filters the map does not want (one page of a list, the recurring
 * template split, a second copy of the source allowlist) while missing the one
 * the map does need, a geocoded point.
 *
 * Shaped as `OpenMic` rather than `AudienceShow` on purpose: `buildVenues` and
 * the bubble images take mic rows, and a show that arrives as one gets the
 * grouping, the now/next maths and the rounded-square bubble for free. The
 * mobile app's `fetchAudienceShows` does the same thing for the same reason.
 */

const DAY_NAMES = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

/** "19:00:00" becomes "7:00 PM", the format mic rows use. */
function clock(value: string | null): string {
  if (!value) return '';
  const [hourText, minuteText] = value.split(':');
  const hour = Number(hourText);
  if (!Number.isFinite(hour)) return '';
  const period = hour >= 12 ? 'PM' : 'AM';
  return `${hour % 12 === 0 ? 12 : hour % 12}:${minuteText ?? '00'} ${period}`;
}

/** The show's weekday, from its own date, so the now/next maths lines up. */
function weekdayOf(isoDate: string): string {
  const [year, month, day] = isoDate.split('-').map(Number);
  if (!year || !month || !day) return '';
  return DAY_NAMES[new Date(year, month - 1, day).getDay()] ?? '';
}

export const SHOW_MIC_ID_PREFIX = 'show:';

export function isShowMicId(id: string | null | undefined): boolean {
  return typeof id === 'string' && id.startsWith(SHOW_MIC_ID_PREFIX);
}

function showToMapMic(row: Record<string, unknown>): OpenMic {
  const showDate = String(row.show_date ?? '').slice(0, 10);
  const id = `${SHOW_MIC_ID_PREFIX}${String(row.id)}`;
  const paid = Boolean(row.is_paid);
  const price = row.ticket_price ? String(row.ticket_price) : '';

  return {
    id,
    uniqueIdentifier: id,
    openMic: (row.title as string) || 'Comedy show',
    venueName: (row.venue_name as string) || '',
    location: (row.venue_address as string) || '',
    borough: (row.borough as string) || '',
    neighborhood: '',
    city: 'New York',
    day: weekdayOf(showDate),
    startTime: clock((row.show_time as string | null) ?? null),
    latestEndTime: '',
    cost: paid ? (price ? (price.startsWith('$') ? price : `$${price}`) : 'Paid') : 'Free',
    stageTime: '',
    signUpInstructions: '',
    hosts: (row.host_name as string) || '',
    instagramHandle: (row.instagram_handle as string) || '',
    lastVerified: '',
    otherRules: '',
    coverImageUrl: (row.image_url as string) || undefined,
    // A show is one night, so it never repeats the way a mic does.
    frequency: 'one_off',
    status: 'verified',
    signupEnabled: false,
    slotsEnabled: false,
    slotDurationMinutes: 0,
    signupMethod: 'other',
    latitude: row.latitude as number | null,
    longitude: row.longitude as number | null,
    isShow: true,
    showDate,
    active: true,
    ticketUrl: ((row.ticket_url ?? row.external_ticket_url) as string | null) ?? null,
  };
}

/**
 * Verified and active are the database's own words, not ours.
 *
 * The SELECT policy on `audience_shows` is
 * `verified IS TRUE AND coalesce(status,'active') = 'active' AND
 *  coalesce(is_active,true) IS TRUE AND (source IS NULL OR the source is an
 *  approved venue_source)`, so these two filters only restate what a visitor can
 * already see. They are kept because the brief named them and because a signed-in
 * admin, who the policy does not restrict, should get the same map as everyone
 * else.
 *
 * Worth knowing: this map is SMALL, and the reason is the `source` clause, not
 * these filters. Checked against the live table on 2026-12-04 as an anonymous
 * visitor: 28 shows are readable in total, 10 of them upcoming, 4 inside the
 * eight-day window. The other 476 rows are scraped from venues that have not
 * approved us in `venue_sources`, and nobody outside an admin can see them.
 */
export async function fetchShowMapMics(now: Date = new Date()): Promise<OpenMic[]> {
  const window = mapDateWindow(now, MAP_WEEK_DAYS);
  const from = toIsoDate(window[0]);
  const to = toIsoDate(window[window.length - 1]);

  const { data, error } = await (supabase as any)
    .from('audience_shows')
    .select(
      'id, title, venue_name, venue_address, borough, show_date, show_time, latitude, longitude, host_name, instagram_handle, image_url, ticket_url, external_ticket_url, ticket_price, is_paid',
    )
    .eq('verified', true)
    .eq('is_active', true)
    .gte('show_date', from)
    .lte('show_date', to)
    .not('latitude', 'is', null)
    .not('longitude', 'is', null)
    .limit(1000);

  if (error) {
    if (isMissingSchemaError(error)) return [];
    throw error;
  }

  return ((data ?? []) as Array<Record<string, unknown>>).map(showToMapMic);
}

export function useShowMapMics(enabled = true) {
  const { data, isLoading } = useQuery({
    queryKey: ['showMapMics'],
    queryFn: () => fetchShowMapMics(),
    enabled,
    // The window only moves at midnight, and a show that sells out does not
    // vanish from the map, so this is safe to hold on to.
    staleTime: 15 * 60 * 1000,
  });

  return { shows: data ?? [], isLoading: enabled && isLoading };
}
