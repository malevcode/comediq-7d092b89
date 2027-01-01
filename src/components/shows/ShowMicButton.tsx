import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { useQuery, useQueryClient } from '@tanstack/react-query';

import { supabase } from '@/integrations/supabase/client';

/**
 * One tap: "this show becomes a mic". Lists an open mic that starts when the show
 * ends (1 hour recommended), then offers it as Mic of the Day.
 */
const db = supabase as any; // newer than the generated types

const field =
  'h-12 w-full rounded-xl border border-slate-300 bg-white pl-3 pr-10 text-base text-slate-900';
const button = 'h-12 w-full rounded-xl bg-[#1E4894] font-bold text-white disabled:opacity-50';

const plusOneHour = (time: string) => {
  const [h, m] = time.split(':').map(Number);
  return Number.isFinite(h) ? `${String((h + 1) % 24).padStart(2, '0')}:${String(m || 0).padStart(2, '0')}` : '';
};

export function ShowMicButton({ showId }: { showId: string }) {
  const queryClient = useQueryClient();
  const [end, setEnd] = useState('');
  const [minutes, setMinutes] = useState(60);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');

  const { data: show } = useQuery({
    queryKey: ['showMic', showId],
    queryFn: async () => {
      const { data, error } = await db.from('audience_shows').select('show_time, show_mic_id').eq('id', showId).single();
      if (error) throw error;
      return data as { show_time: string | null; show_mic_id: string | null };
    },
  });

  // Suggest a one hour show; the host can change it.
  useEffect(() => {
    if (show?.show_time) setEnd((old) => old || plusOneHour(show.show_time!));
  }, [show?.show_time]);

  const run = async (name: string, args: Record<string, unknown>, done: string) => {
    setBusy(true);
    setMessage('');
    const { error } = await db.rpc(name, args);
    setBusy(false);
    setMessage(error ? error.message : done);
    if (!error) {
      queryClient.invalidateQueries({ queryKey: ['showMic', showId] });
      queryClient.invalidateQueries({ queryKey: ['openMics'] });
      queryClient.invalidateQueries({ queryKey: ['micOfTheDay'] });
    }
  };

  if (!show) return null;

  return (
    <div className="w-full rounded-2xl border border-slate-200 bg-white p-4 text-left text-slate-900">
      <p className="text-lg font-bold">Make it a show mic</p>
      <p className="text-sm text-slate-600">An open mic starts when your show ends. We recommend 1 hour of each.</p>
      <div className="mt-3 grid grid-cols-2 gap-2">
        <label className="text-sm font-semibold">
          Show ends
          <input type="time" className={field} value={end} onChange={(e) => setEnd(e.target.value)} />
        </label>
        <label className="text-sm font-semibold">
          Mic length
          <select className={field} value={minutes} onChange={(e) => setMinutes(Number(e.target.value))}>
            <option value={30}>30 min</option>
            <option value={60}>1 hour</option>
            <option value={90}>90 min</option>
            <option value={120}>2 hours</option>
          </select>
        </label>
      </div>
      <button
        type="button"
        className={`${button} mt-3`}
        disabled={busy || !end}
        onClick={() => run('make_show_mic', { p_show_id: showId, p_end: end, p_minutes: minutes }, 'Your mic is listed on Perform.')}
      >
        {show.show_mic_id ? 'Update the mic' : 'Add the mic after my show'}
      </button>
      {show.show_mic_id && (
        <>
          <button
            type="button"
            className={`${button} mt-2`}
            disabled={busy}
            onClick={() => run('show_mic_of_the_day', { p_show_id: showId }, 'It is Mic of the Day. Free for show mics.')}
          >
            Submit as Mic of the Day
          </button>
          <Link className="mt-2 block text-center text-sm font-semibold underline" to={`/v3/mic/${show.show_mic_id}`}>
            View the mic and sign-up list
          </Link>
        </>
      )}
      {message && <p className="mt-2 font-semibold" role="status">{message}</p>}
    </div>
  );
}
