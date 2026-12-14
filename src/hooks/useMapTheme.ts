import { useCallback } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';

import { useAuth } from '@/contexts/AuthContext';
import { useAccountType } from '@/hooks/useAccountType';
import { supabase } from '@/integrations/supabase/client';
import { mapRoleFor, type MapRole } from '@/utils/mapAudience';
import {
  isMapThemeSetting,
  resolveMapTheme,
  type MapTheme,
  type MapThemeSetting,
} from '@/utils/gameMapStyle';

// `map_theme` is newer than the generated types.
const db = supabase as any;

export const mapThemeQueryKey = (userId: string | undefined) => ['profile-map-theme', userId];

async function fetchMapTheme(userId: string): Promise<MapThemeSetting> {
  const { data, error } = await db.from('profiles').select('map_theme').eq('id', userId).maybeSingle();
  // An older database without the column should not break the map.
  if (error) return 'auto';
  return isMapThemeSetting(data?.map_theme) ? data.map_theme : 'auto';
}

/**
 * The map's look: Game Night for comedians, Game Day for everyone else,
 * unless Profile says Day or Night. Signed out is always Game Day. This is the
 * map only, and it replaces following the system's light or dark setting
 * there. Same rule as the app's src/hooks/useMapTheme.ts.
 */
export function useMapTheme() {
  const { user } = useAuth();
  const userId = user?.id;
  const { accountType } = useAccountType();
  const queryClient = useQueryClient();

  const { data: setting = 'auto' } = useQuery({
    queryKey: mapThemeQueryKey(userId),
    queryFn: () => fetchMapTheme(userId!),
    enabled: Boolean(userId),
    staleTime: Infinity,
  });

  const dev = devOverrides();
  const role = dev.role ?? mapRoleFor(Boolean(user), accountType);
  const theme: MapTheme = dev.theme ?? resolveMapTheme(userId ? setting : 'auto', role);

  const setSetting = useCallback(
    async (next: MapThemeSetting) => {
      if (!userId) return;
      queryClient.setQueryData(mapThemeQueryKey(userId), next);
      const { error } = await db.from('profiles').update({ map_theme: next }).eq('id', userId);
      if (error) console.warn('[map theme] could not save', error.message);
    },
    [queryClient, userId],
  );

  return { theme, setting: setting as MapThemeSetting, setSetting };
}

/**
 * Dev only: `?mapRole=comedian` and `?mapTheme=night` pick a look without
 * signing in, for screenshots. Compiled out of the production bundle.
 */
function devOverrides(): { role: MapRole | null; theme: MapTheme | null } {
  if (!import.meta.env?.DEV || typeof window === 'undefined') return { role: null, theme: null };
  const params = new URLSearchParams(window.location.search);
  const role = params.get('mapRole');
  const theme = params.get('mapTheme');
  return {
    role: role === 'audience' || role === 'comedian' || role === 'producer' ? role : null,
    theme: theme === 'day' || theme === 'night' ? theme : null,
  };
}
