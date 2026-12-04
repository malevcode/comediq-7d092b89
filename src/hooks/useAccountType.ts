import { useQuery } from '@tanstack/react-query';

import { useAuth } from '@/contexts/AuthContext';
import { supabase } from '@/integrations/supabase/client';

/**
 * Who the signed-in person says they are, read from their auth metadata
 * (account_type), the same place the phone app keeps it
 * (comediq-app src/hooks/useAccountType.ts). No database change needed.
 *
 * Anyone who hosts a mic or has listed a show counts as a producer whatever
 * they picked at signup, because that is what they are doing.
 */

export type AccountType = 'comedian' | 'audience' | 'producer';

const VALID: AccountType[] = ['comedian', 'audience', 'producer'];

export function useAccountType() {
  const { user, role } = useAuth();

  const { data: isHost = false } = useQuery({
    queryKey: ['isHostOrShowOwner', user?.id],
    queryFn: async () => {
      const [{ count: hostCount }, { count: showCount }] = await Promise.all([
        (supabase as any)
          .from('mic_hosts')
          .select('id', { count: 'exact', head: true })
          .eq('user_id', user!.id),
        (supabase as any)
          .from('audience_shows')
          .select('id', { count: 'exact', head: true })
          .eq('submitted_by', user!.id),
      ]);
      return (hostCount ?? 0) > 0 || (showCount ?? 0) > 0;
    },
    enabled: Boolean(user?.id),
    staleTime: 5 * 60 * 1000,
  });

  const raw = (user?.user_metadata?.account_type ?? null) as string | null;
  const chosen = VALID.includes(raw as AccountType) ? (raw as AccountType) : null;

  // The role on the profile is the older signal; it still counts.
  const fromRole: AccountType | null =
    role === 'host' || role === 'showrunner' ? 'producer' : role === 'performer' ? 'comedian' : null;

  const accountType: AccountType | null = isHost ? 'producer' : (chosen ?? fromRole);

  return {
    accountType,
    chosen,
    isProducer: accountType === 'producer',
    isAudience: accountType === 'audience',
    // A comedian is the default: everything the site was built for assumes one.
    isComedian: accountType !== 'audience',
  };
}
