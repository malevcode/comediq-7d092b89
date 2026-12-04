import { useMemo } from 'react';
import { useQuery } from '@tanstack/react-query';

import { supabase } from '@/integrations/supabase/client';
import { useMicOfTheDay } from '@/hooks/useMicOfTheDay';

/**
 * The mics that draw as a featured bubble: today's mic of the day, and
 * anything with a paid placement running today.
 *
 * Both are small lists, and both are safe for a logged-out visitor to read:
 * the promotions policy only hands back rows whose window includes today.
 */
export function useFeaturedMicIds() {
  const { data: promoted = [] } = useQuery({
    queryKey: ['liveMapPromotions'],
    queryFn: async () => {
      const { data, error } = await (supabase as any).rpc('live_map_promotions');
      if (error) return [] as string[];
      return ((data ?? []) as Array<{ mic_id: string }>).map((row) => row.mic_id);
    },
    staleTime: 5 * 60 * 1000,
  });

  // The existing hook already works out which mic is pinned today, including
  // the standing picks and the auction. No second opinion here.
  const { mic: micOfDay } = useMicOfTheDay();

  // Memoised because the map's symbol layer takes this set as a dependency: a
  // fresh Set on every render would redraw every bubble on every render.
  return useMemo(
    () => new Set<string>([...promoted, micOfDay?.uniqueIdentifier].filter(Boolean) as string[]),
    [promoted, micOfDay?.uniqueIdentifier],
  );
}
