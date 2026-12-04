import { useMemo } from 'react';
import { useQuery } from '@tanstack/react-query';

import SEO from '@/components/SEO';
import { useAuth } from '@/contexts/AuthContext';
import { useOpenMics } from '@/hooks/useOpenMics';
import { supabase } from '@/integrations/supabase/client';
import { isComediqSignupMic } from '@/utils/venues';
import { v3colors, V3_DISPLAY_STYLE } from '@/theme/v3';

/**
 * How the push to 1,000 daily visitors is going.
 *
 * Everything is counted from our own tables: daily_visitors for the line, and
 * the mic and signup tables for the rest. No analytics service, nothing paid.
 */

const TARGET = 1000;
const MILESTONES: Array<{ date: string; label: string; target: number }> = [
  { date: '2026-12-07', label: '500 by Dec 7', target: 500 },
  { date: '2026-12-14', label: '650 by Dec 14', target: 650 },
  { date: '2026-12-21', label: '800 by Dec 21', target: 800 },
  { date: '2026-12-31', label: '1,000 by Dec 31', target: 1000 },
];

const MIC_GOAL = 50;

interface DayRow {
  day: string;
  web: number;
  app: number;
  total: number;
}

function Stat({ value, label, hint }: { value: string | number; label: string; hint?: string }) {
  return (
    <div className="min-w-0">
      <div className="text-2xl" style={{ ...V3_DISPLAY_STYLE, color: v3colors.cream }}>
        {value}
      </div>
      <div className="text-sm" style={{ color: '#AEB9D6' }}>
        {label}
        {hint ? <span style={{ color: '#7F8DB0' }}> {hint}</span> : null}
      </div>
    </div>
  );
}

/** The line chart. Plain SVG: no chart library, nothing to install. */
function VisitorChart({ rows }: { rows: DayRow[] }) {
  const width = 720;
  const height = 240;
  const pad = { top: 16, right: 16, bottom: 28, left: 40 };
  const innerW = width - pad.left - pad.right;
  const innerH = height - pad.top - pad.bottom;

  const max = Math.max(TARGET, ...rows.map((r) => r.total), 1) * 1.1;
  const x = (i: number) => pad.left + (rows.length <= 1 ? 0 : (i * innerW) / (rows.length - 1));
  const y = (v: number) => pad.top + innerH - (v / max) * innerH;

  const line = (key: 'total' | 'web') =>
    rows.map((row, i) => `${i === 0 ? 'M' : 'L'}${x(i).toFixed(1)},${y(row[key]).toFixed(1)}`).join(' ');

  // Stacked: the web area sits under the total, so the gap is the app.
  const area = rows
    .map((row, i) => `${i === 0 ? 'M' : 'L'}${x(i).toFixed(1)},${y(row.web).toFixed(1)}`)
    .concat(rows.length ? [`L${x(rows.length - 1).toFixed(1)},${y(0)}`, `L${x(0).toFixed(1)},${y(0)}`, 'Z'] : [])
    .join(' ');

  if (rows.length === 0) {
    return (
      <p className="m-0 text-sm" style={{ color: '#AEB9D6' }}>
        Nobody has been counted yet. The counter starts with this deploy.
      </p>
    );
  }

  return (
    <svg viewBox={`0 0 ${width} ${height}`} className="w-full" role="img" aria-label="Daily unique visitors over the last 30 days">
      {[0, 0.5, 1].map((f) => (
        <g key={f}>
          <line x1={pad.left} x2={width - pad.right} y1={y(max * f)} y2={y(max * f)} stroke="rgba(255,255,255,0.12)" />
          <text x={4} y={y(max * f) + 4} fontSize="11" fill="#7F8DB0">{Math.round(max * f)}</text>
        </g>
      ))}

      {/* the flat goal */}
      <line x1={pad.left} x2={width - pad.right} y1={y(TARGET)} y2={y(TARGET)} stroke={v3colors.sky} strokeDasharray="6 5" />
      <text x={width - pad.right} y={y(TARGET) - 6} fontSize="11" fill={v3colors.sky} textAnchor="end">
        1,000 a day
      </text>

      <path d={area} fill="rgba(30,72,148,0.55)" stroke="none" />
      <path d={line('total')} fill="none" stroke={v3colors.cream} strokeWidth={2} />
      <path d={line('web')} fill="none" stroke={v3colors.royal} strokeWidth={2} />

      {rows.map((row, i) =>
        i % Math.ceil(rows.length / 6) === 0 ? (
          <text key={row.day} x={x(i)} y={height - 8} fontSize="10" fill="#7F8DB0" textAnchor="middle">
            {row.day.slice(5)}
          </text>
        ) : null,
      )}
    </svg>
  );
}

export default function AdminGrowth() {
  const { isAdmin } = useAuth();
  const { data: mics = [] } = useOpenMics();

  const { data: rows = [] } = useQuery({
    queryKey: ['visitorCounts'],
    queryFn: async () => {
      const { data, error } = await (supabase as any).rpc('visitor_counts', { p_days: 30 });
      if (error) throw error;
      return (data ?? []) as DayRow[];
    },
    enabled: isAdmin,
  });

  const { data: sources = [] } = useQuery({
    queryKey: ['visitorSources'],
    queryFn: async () => {
      const { data, error } = await (supabase as any).rpc('visitor_sources', { p_days: 7 });
      if (error) throw error;
      return (data ?? []) as Array<{ kind: string; label: string; visits: number }>;
    },
    enabled: isAdmin,
  });

  const { data: counts } = useQuery({
    queryKey: ['growthCounts'],
    queryFn: async () => {
      const weekAgo = new Date(Date.now() - 7 * 864e5).toISOString();
      const [signups, reservations, contacted] = await Promise.all([
        (supabase as any).from('mic_signups').select('id', { count: 'exact', head: true }).gte('created_at', weekAgo),
        (supabase as any).from('show_reservations').select('id', { count: 'exact', head: true }),
        (supabase as any).from('host_outreach').select('mic_id', { count: 'exact', head: true }).gte('contacted_at', weekAgo),
      ]);
      return {
        signups: signups.count ?? 0,
        reservations: reservations.count ?? 0,
        contacted: contacted.count ?? 0,
      };
    },
    enabled: isAdmin,
  });

  const today = rows.length ? rows[rows.length - 1] : null;
  const last7 = rows.slice(-7);
  const average7 = last7.length ? Math.round(last7.reduce((sum, r) => sum + r.total, 0) / last7.length) : 0;
  const onComediq = useMemo(() => mics.filter((mic) => isComediqSignupMic(mic)).length, [mics]);

  if (!isAdmin) {
    return <div className="p-8 font-dmsans">Not authorized. You are not an admin.</div>;
  }

  return (
    <div className="min-h-screen px-5 py-10 font-dmsans">
      <SEO title="Growth | Comediq admin" noindex />

      <div className="mx-auto max-w-4xl">
        <h1 className="m-0 mb-1" style={{ ...V3_DISPLAY_STYLE, fontSize: 32, color: v3colors.cream }}>
          Growth
        </h1>
        <p className="m-0 mb-6 text-[15px]" style={{ color: '#AEB9D6' }}>
          Unique visitors a day, counted in our own table. The goal is 1,000 by December 31.
        </p>

        <section className="mb-6 rounded-[22px] p-4" style={{ background: 'rgba(255,255,255,0.06)' }}>
          <VisitorChart rows={rows} />
          <div className="mt-3 flex flex-wrap gap-x-5 gap-y-1 text-xs" style={{ color: '#AEB9D6' }}>
            <span><span style={{ color: v3colors.cream }}>──</span> total</span>
            <span><span style={{ color: v3colors.royal }}>──</span> web</span>
            <span><span style={{ color: v3colors.sky }}>- -</span> the 1,000 goal</span>
            {MILESTONES.map((m) => <span key={m.date}>{m.label}</span>)}
          </div>
        </section>

        {/* Plain inline stats, no pill shapes. */}
        <section className="mb-6 flex flex-wrap items-start gap-x-8 gap-y-4">
          <Stat value={today?.total ?? 0} label="visitors today" />
          <Stat value={average7} label="7 day average" />
          <Stat value={onComediq} label="mics on Comediq signups" hint={`of ${MIC_GOAL}`} />
          <Stat value={counts?.contacted ?? 0} label="hosts contacted this week" />
          <Stat value={counts?.signups ?? 0} label="mic signups, last 7 days" />
          <Stat value={counts?.reservations ?? 0} label="show reservations" />
        </section>

        <section className="grid gap-5 sm:grid-cols-2">
          {(['path', 'referrer'] as const).map((kind) => (
            <div key={kind} className="rounded-[22px] p-4" style={{ background: 'rgba(255,255,255,0.06)' }}>
              <h2 className="m-0 mb-2 text-[15px] font-semibold" style={{ color: v3colors.cream }}>
                {kind === 'path' ? 'Where they land' : 'Where they come from'}
              </h2>
              <div className="flex flex-col gap-1.5">
                {sources.filter((row) => row.kind === kind).map((row) => (
                  <div key={row.label} className="flex items-baseline justify-between gap-3 text-sm">
                    <span className="min-w-0 truncate" style={{ color: '#D2DCF0' }}>{row.label}</span>
                    <span style={{ ...V3_DISPLAY_STYLE, color: v3colors.cream }}>{row.visits}</span>
                  </div>
                ))}
                {sources.filter((row) => row.kind === kind).length === 0 && (
                  <p className="m-0 text-sm" style={{ color: '#AEB9D6' }}>Nothing counted yet.</p>
                )}
              </div>
            </div>
          ))}
        </section>
      </div>
    </div>
  );
}
