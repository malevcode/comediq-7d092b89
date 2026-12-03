import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';

import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/contexts/AuthContext';
import { formatShowDate } from '@/api/showReservations';

/**
 * The shows this person has listed, on Manage.
 *
 * Shows live in audience_shows and mics live in open_mics_historical, so they
 * cannot share the one "Your listings" query. This is a second, small list
 * rather than a rewrite of the first.
 *
 * TODO: viewing only. Editing a show from here still has to be built; for now
 * a wrong detail means listing it again and asking an admin to retire the old
 * row. See documentation.md, 2026-12-05.
 */
export function MyShowsList() {
  const { user } = useAuth();

  const { data: shows = [], isLoading } = useQuery({
    queryKey: ['myShows', user?.id],
    queryFn: async () => {
      const { data, error } = await (supabase as any)
        .from('audience_shows')
        .select('id, title, show_date, venue_name, is_active')
        .eq('submitted_by', user!.id)
        .order('show_date', { ascending: false });
      if (error) throw error;
      return (data ?? []) as Array<{
        id: string;
        title: string;
        show_date: string;
        venue_name: string;
        is_active: boolean | null;
      }>;
    },
    enabled: Boolean(user?.id),
  });

  if (isLoading || shows.length === 0) return null;

  return (
    <>
      <div className="h2">Your shows</div>
      <div className="flex flex-col gap-1.5">
        {shows.map((show) => (
          <div key={show.id} className="flex items-center gap-3 rounded-[14px] p-3">
            <div className="min-w-0 flex-1">
              <div className="lf truncate text-[15px]">{show.title}</div>
              <div className="mt-0.5 text-xs" style={{ color: '#AEB9D6' }}>
                {[
                  formatShowDate(show.show_date),
                  show.venue_name,
                  show.is_active === false ? 'Hidden' : 'Live',
                ]
                  .filter(Boolean)
                  .join(' · ')}
              </div>
            </div>
            <Link
              to={`/laugh?show=${show.id}`}
              className="shrink-0 text-xs font-semibold underline"
              style={{ color: '#AEB9D6' }}
            >
              View
            </Link>
            <Link
              to={`/manage/show/${show.id}`}
              className="shrink-0 rounded-full px-4 py-2 text-sm font-bold"
              style={{ background: '#1E4894', color: '#FFFFFF' }}
            >
              Edit
            </Link>
          </div>
        ))}
      </div>
    </>
  );
}
