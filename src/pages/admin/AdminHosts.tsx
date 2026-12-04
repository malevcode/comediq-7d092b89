import { useMemo, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import SEO from '@/components/SEO';
import { useAuth } from '@/contexts/AuthContext';
import { useOpenMics } from '@/hooks/useOpenMics';
import { supabase } from '@/integrations/supabase/client';
import { isComediqSignupMic } from '@/utils/venues';
import { v3colors, V3_DISPLAY_STYLE } from '@/theme/v3';

/**
 * Every NYC mic not yet taking signups on Comediq, with a ready-to-send DM.
 *
 * The list is the mic list we already load, filtered. The only new state is
 * host_outreach, which remembers who has been asked.
 */

export const OUTREACH_DM =
  "Hey! I'm Adam, I run Comediq (comediq.com). I'm featuring NYC mics that take signups on Comediq at the top of tonight's list and map, free. I can set yours up in 2 minutes and send you a door poster with a QR code. Want me to set it up? comediq.com/host/start";

const DAYS = ['Any day', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];

/** The first @handle in whatever the host fields hold. */
export function instagramHandleFrom(...fields: Array<string | null | undefined>): string | null {
  for (const field of fields) {
    const match = (field ?? '').match(/@([A-Za-z0-9._]{2,30})/);
    if (match) return match[1];
  }
  return null;
}

export default function AdminHosts() {
  const { isAdmin } = useAuth();
  const queryClient = useQueryClient();
  const { data: mics = [], isLoading } = useOpenMics();

  const [day, setDay] = useState('Any day');
  const [borough, setBorough] = useState('Any borough');
  const [contacted, setContacted] = useState<'all' | 'yes' | 'no'>('all');
  const [copied, setCopied] = useState<string | null>(null);

  const { data: outreach = [] } = useQuery({
    queryKey: ['hostOutreach'],
    queryFn: async () => {
      const { data, error } = await (supabase as any).from('host_outreach').select('*');
      if (error) throw error;
      return (data ?? []) as Array<{ mic_id: string; contacted_at: string | null }>;
    },
    enabled: isAdmin,
  });

  const contactedIds = useMemo(
    () => new Set(outreach.filter((row) => row.contacted_at).map((row) => row.mic_id)),
    [outreach],
  );

  const setContactedMutation = useMutation({
    mutationFn: async ({ micId, on }: { micId: string; on: boolean }) => {
      const { error } = await (supabase as any)
        .from('host_outreach')
        .upsert(
          { mic_id: micId, contacted_at: on ? new Date().toISOString() : null, updated_at: new Date().toISOString() },
          { onConflict: 'mic_id' },
        );
      if (error) throw error;
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['hostOutreach'] }),
  });

  const boroughs = useMemo(() => {
    const set = new Set<string>();
    for (const mic of mics) if (mic.borough) set.add(mic.borough);
    return ['Any borough', ...[...set].sort()];
  }, [mics]);

  const rows = useMemo(() => {
    return mics
      // useOpenMics already asks for active rows only.
      .filter((mic) => !isComediqSignupMic(mic))
      .filter((mic) => (day === 'Any day' ? true : mic.day === day))
      .filter((mic) => (borough === 'Any borough' ? true : mic.borough === borough))
      .filter((mic) => {
        if (contacted === 'all') return true;
        const was = contactedIds.has(mic.uniqueIdentifier);
        return contacted === 'yes' ? was : !was;
      })
      .sort((a, b) => (a.openMic ?? '').localeCompare(b.openMic ?? ''));
  }, [mics, day, borough, contacted, contactedIds]);

  if (!isAdmin) {
    return <div className="p-8 font-dmsans">Not authorized. You are not an admin.</div>;
  }

  const selectStyle = {
    background: v3colors.white,
    border: `1px solid ${v3colors.borderField}`,
    color: v3colors.ink,
    height: 42,
    borderRadius: 12,
    paddingInline: 12,
  };

  return (
    <div className="min-h-screen px-5 py-10 font-dmsans">
      <SEO title="Host outreach | Comediq admin" noindex />

      <div className="mx-auto max-w-5xl">
        <h1 className="m-0 mb-1" style={{ ...V3_DISPLAY_STYLE, fontSize: 32, color: v3colors.cream }}>
          Hosts to ask
        </h1>
        <p className="m-0 mb-5 text-[15px]" style={{ color: '#AEB9D6' }}>
          {isLoading ? 'Loading…' : `${rows.length} mics are not taking signups on Comediq yet.`}
        </p>

        <div className="mb-5 flex flex-wrap gap-3">
          <select aria-label="Day" value={day} onChange={(e) => setDay(e.target.value)} style={selectStyle}>
            {DAYS.map((d) => <option key={d}>{d}</option>)}
          </select>
          <select aria-label="Borough" value={borough} onChange={(e) => setBorough(e.target.value)} style={selectStyle}>
            {boroughs.map((b) => <option key={b}>{b}</option>)}
          </select>
          <select
            aria-label="Contacted"
            value={contacted}
            onChange={(e) => setContacted(e.target.value as 'all' | 'yes' | 'no')}
            style={selectStyle}
          >
            <option value="all">Contacted or not</option>
            <option value="no">Not contacted</option>
            <option value="yes">Contacted</option>
          </select>
        </div>

        <div className="overflow-x-auto rounded-2xl" style={{ background: 'rgba(255,255,255,0.06)' }}>
          <table className="w-full border-collapse text-left text-sm">
            <thead>
              <tr style={{ borderBottom: '1px solid rgba(255,255,255,0.14)' }}>
                {['Mic', 'Venue', 'When', 'Host', 'Instagram', '', 'Contacted'].map((head, i) => (
                  <th key={i} className="whitespace-nowrap px-3 py-2.5 text-xs font-semibold" style={{ color: '#AEB9D6' }}>
                    {head}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {rows.map((mic) => {
                const handle = instagramHandleFrom(mic.hosts, mic.instagramHandle);
                const was = contactedIds.has(mic.uniqueIdentifier);
                return (
                  <tr key={mic.uniqueIdentifier} style={{ borderBottom: '1px solid rgba(255,255,255,0.08)' }}>
                    <td className="px-3 py-2.5 font-semibold" style={{ color: v3colors.cream }}>{mic.openMic}</td>
                    <td className="px-3 py-2.5" style={{ color: '#D2DCF0' }}>{mic.venueName}</td>
                    <td className="whitespace-nowrap px-3 py-2.5" style={{ color: '#D2DCF0' }}>
                      {[mic.day, mic.startTime].filter(Boolean).join(' ')}
                    </td>
                    <td className="px-3 py-2.5" style={{ color: '#D2DCF0' }}>{mic.hosts || '—'}</td>
                    <td className="px-3 py-2.5" style={{ color: '#D2DCF0' }}>{handle ? `@${handle}` : '—'}</td>
                    <td className="whitespace-nowrap px-3 py-2.5">
                      <button
                        type="button"
                        onClick={() => {
                          navigator.clipboard?.writeText(OUTREACH_DM).then(
                            () => {
                              setCopied(mic.uniqueIdentifier);
                              window.setTimeout(() => setCopied(null), 1800);
                            },
                            () => undefined,
                          );
                        }}
                        className="mr-2 rounded-full px-3 py-1.5 text-xs font-bold"
                        style={{ background: v3colors.sky, color: v3colors.ink }}
                      >
                        {copied === mic.uniqueIdentifier ? 'Copied' : 'Copy DM'}
                      </button>
                      {handle && (
                        <a
                          href={`https://instagram.com/${handle}`}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="text-xs font-semibold underline"
                          style={{ color: v3colors.sky }}
                        >
                          Open IG
                        </a>
                      )}
                    </td>
                    <td className="px-3 py-2.5">
                      <input
                        type="checkbox"
                        checked={was}
                        aria-label={`Contacted ${mic.openMic}`}
                        disabled={setContactedMutation.isPending}
                        onChange={(e) =>
                          setContactedMutation.mutate({ micId: mic.uniqueIdentifier, on: e.target.checked })
                        }
                        style={{ width: 18, height: 18, accentColor: v3colors.royal }}
                      />
                    </td>
                  </tr>
                );
              })}
              {rows.length === 0 && !isLoading && (
                <tr>
                  <td colSpan={7} className="px-3 py-6" style={{ color: '#AEB9D6' }}>
                    Nothing matches those filters.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>

        <details className="mt-5 text-sm" style={{ color: '#AEB9D6' }}>
          <summary className="cursor-pointer font-semibold">The message Copy DM puts on your clipboard</summary>
          <p className="mt-2 whitespace-pre-wrap">{OUTREACH_DM}</p>
        </details>
      </div>
    </div>
  );
}
