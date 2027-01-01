import { useQuery } from '@tanstack/react-query';

import { supabase } from '@/integrations/supabase/client';

/** Who reserved this show. The database only answers the lister or an admin. */
export function ShowGuestList({ showId }: { showId: string }) {
  const { data, error } = useQuery({
    queryKey: ['showGuests', showId],
    queryFn: async () => {
      const { data, error } = await (supabase as any).rpc('show_guest_list', { p_show_id: showId });
      if (error) throw error;
      return data as Array<{ name: string; instagram: string | null; party_size: number }>;
    },
  });

  const seats = (data ?? []).reduce((sum, g) => sum + g.party_size, 0);

  return (
    <div className="w-full rounded-2xl border border-slate-200 bg-white p-4 text-left text-slate-900">
      <p className="text-lg font-bold">Guest list{data ? ` (${seats})` : ''}</p>
      {error && <p className="text-sm text-slate-600">Could not load the guest list.</p>}
      {data?.length === 0 && <p className="text-sm text-slate-600">No reservations yet.</p>}
      <ul className="mt-1">
        {data?.map((g, i) => (
          <li key={i} className="flex justify-between gap-2 border-b border-slate-100 py-2 text-sm">
            <span className="min-w-0 truncate font-semibold">
              {g.name}
              {g.instagram ? <span className="font-normal text-slate-500"> @{g.instagram.replace(/^@/, '')}</span> : null}
            </span>
            <span>{g.party_size === 1 ? '1 seat' : `${g.party_size} seats`}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}
