import { useMemo, useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';

import { setChangeOpen, type BoardHost, type HostStates } from '@/api/hostChecks';
import { micLabel } from '@/utils/hostCheckMessages';
import { standingOf, type HostState, type Standing } from '@/utils/hostStanding';
import { v3colors } from '@/theme/v3';

/** Every host and their mics, coloured by where they stand this month. Tap one to open it in Send. */

const DIM = '#AEB9D6';
const PAGE = 40;
const REPLY_LINE = { on: 'All on', some: 'Some nights off, marked on Comediq', skip: 'All off for now', over: 'Says the mic is over', stop: 'Asked us not to message' } as const;

/** Blue and white only, so solid, hollow and dashed do some of the work. The words are always there too. */
export const STANDINGS: Array<{ key: Standing; label: string; swatch: React.CSSProperties }> = [
  { key: 'waiting', label: 'Sent, no answer yet', swatch: { background: '#3D6FC4' } },
  { key: 'yes', label: 'Yes, on or changes made', swatch: { background: v3colors.sky } },
  { key: 'no', label: 'Off, over or changes to make', swatch: { background: v3colors.white } },
  { key: 'todo', label: 'Not messaged this month', swatch: { border: '2px solid #7F8DB0' } },
  { key: 'quiet', label: 'No contact in 2+ months', swatch: { border: '2px dashed #FFFFFF' } },
];

const dateLabel = (iso: string) => new Date(iso).toLocaleDateString('en-US', { month: 'short', day: 'numeric', timeZone: 'America/New_York' });

export function standingLine(state: HostState | undefined): string {
  const standing = standingOf(state);
  if (standing === 'todo' || standing === 'quiet') {
    if (state?.sent) return `Last messaged ${dateLabel(state.sent)}`;
    return state?.checked ? `Never messaged here. Listing last checked ${dateLabel(state.checked)}` : 'Never messaged here';
  }
  const by = state!.mine ? 'You sent it' : 'A helper sent it';
  if (!state!.reply) return `${by} ${dateLabel(state!.sent!)}. No answer yet`;
  return `${REPLY_LINE[state!.reply]}${state!.change ? '. Change to make' : ''}`;
}

export function Swatch({ standing }: { standing: Standing }) {
  return <span aria-hidden="true" className="mt-1 inline-block shrink-0" style={{ width: 16, height: 16, borderRadius: 4, ...STANDINGS.find((row) => row.key === standing)!.swatch }} />;
}

export default function HostList({ hosts, states, isAdmin, onOpen }: { hosts: BoardHost[]; states: HostStates; isAdmin: boolean; onOpen: (hostId: string) => void }) {
  const queryClient = useQueryClient();
  const [pick, setPick] = useState<Standing | null>(null);
  const [search, setSearch] = useState('');
  const [shown, setShown] = useState(PAGE);

  const rows = useMemo(() => hosts.map((host) => ({ host, state: states.hosts[host.id], standing: standingOf(states.hosts[host.id]) })), [hosts, states]);
  const count = (key: Standing) => rows.filter((row) => row.standing === key).reduce((sum, row) => sum + row.host.mics.length, 0);
  const words = search.trim().toLowerCase();
  const visible = rows.filter((row) =>
    (!pick || row.standing === pick) &&
    (!words || [row.host.ig, row.host.name, ...row.host.mics.flatMap((mic) => [mic.name, mic.venue, mic.day])].join(' ').toLowerCase().includes(words)));

  return (
    <div>
      <div className="mb-4 grid gap-1">
        {STANDINGS.map(({ key, label }) => (
          <button key={key} type="button" aria-pressed={pick === key} onClick={() => { setPick(pick === key ? null : key); setShown(PAGE); }}
            className="flex min-h-[44px] items-center gap-3 rounded-xl px-3 text-left text-[15px]"
            style={{ color: v3colors.cream, background: pick === key ? 'rgba(255,255,255,0.14)' : 'transparent' }}>
            <Swatch standing={key} />
            <span className="min-w-0 flex-1">{label}</span>
            <span className="tabular-nums" style={{ color: DIM }}>{count(key)} mics</span>
          </button>
        ))}
      </div>
      <input type="search" aria-label="Search hosts and mics" placeholder="Search by mic, venue or host" value={search}
        onChange={(event) => { setSearch(event.target.value); setShown(PAGE); }}
        style={{ background: v3colors.white, color: v3colors.ink, borderRadius: 12, padding: 13, width: '100%', fontSize: 16 }} />
      <p className="mb-1 mt-3 text-sm" style={{ color: DIM }}>{visible.length} {visible.length === 1 ? 'host' : 'hosts'}{pick ? ', tap the color again to see all' : ''}</p>

      <ul className="m-0 p-0">
        {visible.slice(0, shown).map(({ host, state, standing }) => (
          <li key={host.id} className="list-none py-3.5" style={{ borderTop: '1px solid rgba(255,255,255,0.14)' }}>
            <div className="flex gap-3">
              <Swatch standing={standing} />
              <div className="min-w-0 flex-1">
                <button type="button" onClick={() => onOpen(host.id)} className="min-h-[32px] break-all text-left text-lg font-bold underline underline-offset-4" style={{ color: v3colors.cream }}>@{host.ig}</button>
                <p className="m-0 text-[15px]" style={{ color: v3colors.cream }}>{standingLine(state)}</p>
                {host.mics.length <= 3 ? (
                  <p className="m-0 text-sm" style={{ color: DIM }}>{host.mics.map(micLabel).join(', ')}</p>
                ) : (
                  <details className="text-sm" style={{ color: DIM }}>
                    <summary className="min-h-[32px] cursor-pointer">{host.mics.length} mics</summary>
                    {host.mics.map((mic) => <p key={mic.id} className="m-0 py-0.5">{micLabel(mic)}{mic.venue ? `, ${mic.venue}` : ''}</p>)}
                  </details>
                )}
                {state?.change && (
                  <div className="mt-1">
                    {state.note && <p className="m-0 text-[15px]" style={{ color: v3colors.cream }}>They said: {state.note}</p>}
                    {(state.mine || isAdmin) && (
                      <button type="button" className="min-h-[44px] text-[15px] font-semibold underline" style={{ color: v3colors.sky }}
                        onClick={async () => { await setChangeOpen(host.id, false).catch(() => undefined); await queryClient.invalidateQueries({ queryKey: ['hostCheckStates'] }); }}>
                        The listing is fixed
                      </button>
                    )}
                  </div>
                )}
              </div>
            </div>
          </li>
        ))}
      </ul>
      {visible.length > shown && (
        <button type="button" onClick={() => setShown(shown + PAGE)} className="mt-2 min-h-[48px] w-full rounded-xl text-base font-bold" style={{ color: v3colors.cream, border: '1px solid rgba(255,255,255,0.35)' }}>Show more</button>
      )}
      {!pick && !words && states.no_instagram.length > 0 && (
        <p className="mt-5 text-sm" style={{ color: DIM }}>No Instagram on file: {states.no_instagram.map((mic) => `${mic.name}, ${mic.venue}`).join('; ')}</p>
      )}
    </div>
  );
}
