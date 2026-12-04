import { useMemo } from 'react';
import { useQuery } from '@tanstack/react-query';

import { isMissingSchemaError } from '@/api/listings';
import { useAuth } from '@/contexts/AuthContext';
import { supabase } from '@/integrations/supabase/client';

/**
 * The ids of the listings this user created, and nothing else.
 *
 * `useMyListings` already reads these rows, but it also fetches the pending
 * change requests and every skipped date, which the map does not want. A
 * producer's map only needs to know which pins are theirs, so this is one
 * id-only read, and it is off entirely for anyone who is not a producer.
 *
 * Also covers the rooms someone hosts rather than created: a mic claimed
 * through `mic_hosts` is theirs on the map too.
 */
export function useMyMicIds(enabled = true) {
  const { user } = useAuth();
  const userId = user?.id;

  const { data } = useQuery({
    queryKey: ['myMicIds', userId],
    queryFn: async (): Promise<string[]> => {
      const [created, hosted] = await Promise.all([
        (supabase as any)
          .from('open_mics_historical')
          .select('unique_identifier')
          .eq('creator_id', userId!),
        (supabase as any).from('mic_hosts').select('mic_id').eq('user_id', userId!),
      ]);

      // A missing column or table is a schema that predates this; an empty
      // list is the right answer there, not a thrown map.
      for (const result of [created, hosted]) {
        if (result.error && !isMissingSchemaError(result.error)) throw result.error;
      }

      const ids = [
        ...((created.data ?? []) as Array<{ unique_identifier: string | null }>).map(
          (row) => row.unique_identifier,
        ),
        ...((hosted.data ?? []) as Array<{ mic_id: string | null }>).map((row) => row.mic_id),
      ];

      return ids.filter((id): id is string => typeof id === 'string' && id.length > 0);
    },
    enabled: enabled && Boolean(userId),
    staleTime: 5 * 60 * 1000,
  });

  return useMemo(() => new Set(data ?? []), [data]);
}
