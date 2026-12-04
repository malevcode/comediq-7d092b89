import { useMemo, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import SEO from '@/components/SEO';
import { useAuth } from '@/contexts/AuthContext';
import { useOpenMics } from '@/hooks/useOpenMics';
import { supabase } from '@/integrations/supabase/client';
import { v3colors, V3_DISPLAY_STYLE } from '@/theme/v3';

/**
 * Paid map placement, for Adam.
 *
 * A mic with a placement running today draws as a featured bubble for
 * everyone, including people who would not otherwise see mics on the map.
 * Rows are never deleted; switching one off is what ends it.
 */

interface Placement {
  id: string;
  mic_id: string;
  starts_on: string;
  ends_on: string;
  active: boolean;
  note: string | null;
}

const todayNY = () => new Intl.DateTimeFormat('en-CA', { timeZone: 'America/New_York' }).format(new Date());

export default function AdminMapPlacements() {
  const { isAdmin } = useAuth();
  const queryClient = useQueryClient();
  const { data: mics = [] } = useOpenMics();

  const [micQuery, setMicQuery] = useState('');
  const [micId, setMicId] = useState('');
  const [startsOn, setStartsOn] = useState(todayNY());
  const [endsOn, setEndsOn] = useState(todayNY());
  const [note, setNote] = useState('');
  const [error, setError] = useState<string | null>(null);

  const { data: placements = [] } = useQuery({
    queryKey: ['mapPlacements'],
    queryFn: async () => {
      const { data, error: err } = await (supabase as any)
        .from('mic_map_promotions')
        .select('*')
        .order('starts_on', { ascending: false });
      if (err) throw err;
      return (data ?? []) as Placement[];
    },
    enabled: isAdmin,
  });

  const matches = useMemo(() => {
    const q = micQuery.trim().toLowerCase();
    if (q.length < 2) return [];
    return mics
      .filter((mic) =>
        [mic.openMic, mic.venueName, mic.neighborhood].filter(Boolean).some((f) => String(f).toLowerCase().includes(q)),
      )
      .slice(0, 6);
  }, [mics, micQuery]);

  const nameFor = (id: string) => mics.find((mic) => mic.uniqueIdentifier === id)?.openMic ?? id;

  const add = useMutation({
    mutationFn: async () => {
      const { error: err } = await (supabase as any).from('mic_map_promotions').insert({
        mic_id: micId,
        starts_on: startsOn,
        ends_on: endsOn,
        note: note.trim() || null,
      });
      if (err) throw new Error(err.message);
    },
    onSuccess: () => {
      setMicId('');
      setMicQuery('');
      setNote('');
      setError(null);
      queryClient.invalidateQueries({ queryKey: ['mapPlacements'] });
      queryClient.invalidateQueries({ queryKey: ['liveMapPromotions'] });
    },
    onError: (err: unknown) => setError(err instanceof Error ? err.message : 'Could not add that.'),
  });

  const toggle = useMutation({
    mutationFn: async ({ id, active }: { id: string; active: boolean }) => {
      const { error: err } = await (supabase as any)
        .from('mic_map_promotions')
        .update({ active })
        .eq('id', id);
      if (err) throw new Error(err.message);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['mapPlacements'] });
      queryClient.invalidateQueries({ queryKey: ['liveMapPromotions'] });
    },
  });

  if (!isAdmin) {
    return <div className="p-8 font-dmsans">Not authorized. You are not an admin.</div>;
  }

  const field = {
    background: v3colors.white,
    border: `1px solid ${v3colors.borderField}`,
    color: v3colors.ink,
    borderRadius: 12,
    paddingInline: 12,
  };

  const today = todayNY();
  const isLive = (p: Placement) => p.active && p.starts_on <= today && p.ends_on >= today;

  return (
    <div className="min-h-screen px-5 py-10 font-dmsans">
      <SEO title="Map placements | Comediq admin" noindex />

      <div className="mx-auto max-w-3xl">
        <h1 className="m-0 mb-1" style={{ ...V3_DISPLAY_STYLE, fontSize: 32, color: v3colors.cream }}>
          Map placements
        </h1>
        <p className="m-0 mb-6 text-[15px]" style={{ color: '#AEB9D6' }}>
          A mic with a placement running today sits on top of the map, for everyone.
        </p>

        {/* Biggest field first: which mic. */}
        <section className="mb-8 rounded-[22px] p-5" style={{ background: 'rgba(255,255,255,0.06)' }}>
          <label className="mb-1.5 block text-base font-semibold" style={{ color: v3colors.cream }}>
            Which mic
          </label>
          {micId ? (
            <div className="flex items-center gap-3">
              <span className="text-lg font-semibold" style={{ color: v3colors.cream }}>{nameFor(micId)}</span>
              <button
                type="button"
                onClick={() => { setMicId(''); setMicQuery(''); }}
                className="text-sm font-semibold underline"
                style={{ color: v3colors.sky }}
              >
                Change
              </button>
            </div>
          ) : (
            <>
              <input
                value={micQuery}
                onChange={(e) => setMicQuery(e.target.value)}
                placeholder="Search mics"
                aria-label="Search mics"
                className="w-full text-lg"
                style={{ ...field, height: 54 }}
              />
              <div className="mt-2 flex flex-col gap-1.5">
                {matches.map((mic) => (
                  <button
                    key={mic.uniqueIdentifier}
                    type="button"
                    onClick={() => { setMicId(mic.uniqueIdentifier); setMicQuery(''); }}
                    className="rounded-xl px-3 py-2 text-left text-sm"
                    style={{ background: 'rgba(255,255,255,0.06)', color: v3colors.cream }}
                  >
                    {mic.openMic}
                    <span className="block text-xs" style={{ color: '#AEB9D6' }}>
                      {[mic.venueName, mic.day].filter(Boolean).join(' · ')}
                    </span>
                  </button>
                ))}
              </div>
            </>
          )}

          {/* Then the dates, smaller. */}
          <div className="mt-4 flex flex-wrap gap-3">
            <div>
              <label className="mb-1 block text-sm font-semibold" style={{ color: v3colors.cream }}>Starts</label>
              <input type="date" value={startsOn} onChange={(e) => setStartsOn(e.target.value)} style={{ ...field, height: 44 }} />
            </div>
            <div>
              <label className="mb-1 block text-sm font-semibold" style={{ color: v3colors.cream }}>Ends</label>
              <input type="date" value={endsOn} onChange={(e) => setEndsOn(e.target.value)} style={{ ...field, height: 44 }} />
            </div>
          </div>

          {/* Smallest row last. */}
          <div className="mt-3">
            <label className="mb-1 block text-sm font-semibold" style={{ color: v3colors.cream }}>Note</label>
            <input
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder="Who paid, and how much"
              aria-label="Note"
              className="w-full text-sm"
              style={{ ...field, height: 40 }}
            />
          </div>

          <button
            type="button"
            disabled={!micId || endsOn < startsOn || add.isPending}
            onClick={() => add.mutate()}
            className="mt-4 rounded-full px-6 py-2.5 text-base font-bold"
            style={{
              background: !micId || endsOn < startsOn ? v3colors.busy : v3colors.royal,
              color: v3colors.white,
            }}
          >
            {add.isPending ? 'Saving…' : 'Add placement'}
          </button>

          {error && <p className="mt-2 text-sm" style={{ color: '#B3261E' }} role="alert">{error}</p>}
        </section>

        <div className="flex flex-col gap-2">
          {placements.map((p) => (
            <div
              key={p.id}
              className="flex flex-wrap items-center gap-3 rounded-2xl px-4 py-3"
              style={{ background: 'rgba(255,255,255,0.06)' }}
            >
              <span className="text-[15px] font-semibold" style={{ color: v3colors.cream }}>{nameFor(p.mic_id)}</span>
              <span className="text-sm" style={{ color: '#AEB9D6' }}>{p.starts_on} to {p.ends_on}</span>
              <span className="text-sm" style={{ color: isLive(p) ? v3colors.sky : '#7F8DB0' }}>
                {isLive(p) ? 'Running now' : p.active ? 'Scheduled' : 'Off'}
              </span>
              {p.note && <span className="text-sm" style={{ color: '#7F8DB0' }}>{p.note}</span>}
              <label className="ml-auto flex items-center gap-2 text-sm" style={{ color: '#AEB9D6' }}>
                <input
                  type="checkbox"
                  checked={p.active}
                  disabled={toggle.isPending}
                  onChange={(e) => toggle.mutate({ id: p.id, active: e.target.checked })}
                  style={{ width: 18, height: 18, accentColor: v3colors.royal }}
                />
                Active
              </label>
            </div>
          ))}
          {placements.length === 0 && (
            <p className="m-0 text-sm" style={{ color: '#AEB9D6' }}>No placements yet.</p>
          )}
        </div>
      </div>
    </div>
  );
}
