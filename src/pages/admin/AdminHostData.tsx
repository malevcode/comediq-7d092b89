import { useMemo, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import SEO from '@/components/SEO';
import { CANONICAL_ORIGIN } from '@/components/CanonicalTag';
import { useAuth } from '@/contexts/AuthContext';
import { useOpenMics } from '@/hooks/useOpenMics';
import { backfillHostPeople, fetchHostLinks, fetchHostPeople } from '@/api/hostDirectory';
import { v3colors, V3_DISPLAY_STYLE } from '@/theme/v3';
import type { OpenMic } from '@/types/openMic';

/**
 * What we know about every NYC mic host, and what is missing.
 *
 * The point of this page is the gap, not the data: 146 hosts cover 308 of the
 * 341 active NYC mics, and almost none of them has a phone number yet. The
 * "Copy DM" button on each row is the whole outreach loop — it writes a message
 * with that host's own mics and their own confirm link.
 *
 * Reading it needs an admin JWT twice over: the row level policies on
 * mic_host_people and mic_host_links are admin-only, so a non-admin sees an
 * empty page even if they reach the route.
 */

/** A mic counts as covered for a field if ANY of its hosts has that field. */
interface HostRow {
  id: string;
  name: string | null;
  instagram: string | null;
  phone: string | null;
  email: string | null;
  token: string;
  optedOut: boolean;
  consented: boolean;
  mics: OpenMic[];
  /** Every different name typed against this handle in the mic sheet. */
  nameVariants: string[];
}

const NYC = 'New York';

/** Minutes past midnight, for sorting mic names that start with their time. */
function startMinutes(mic: OpenMic): number {
  const match = String(mic.startTime || '').match(/^(\d{1,2})(?::(\d{2}))?\s*([ap]\.?m\.?)?/i);
  if (!match) return 24 * 60;
  let hour = Number(match[1]) % 12;
  const minute = Number(match[2] ?? 0);
  const meridiem = (match[3] || '').toLowerCase();
  if (meridiem.startsWith('p')) hour += 12;
  // No am/pm written: a mic at "7" is 7pm, not 7am.
  else if (!meridiem && hour < 11) hour += 12;
  return hour * 60 + minute;
}

const micLabel = (mic: OpenMic) => mic.openMic || mic.uniqueIdentifier;

export default function AdminHostData() {
  const { isAdmin } = useAuth();
  const queryClient = useQueryClient();
  const { data: allMics = [] } = useOpenMics();
  const [copied, setCopied] = useState<string | null>(null);

  const { data: people = [], isLoading: loadingPeople } = useQuery({
    queryKey: ['hostPeople'],
    queryFn: fetchHostPeople,
    enabled: isAdmin,
  });
  const { data: links = [] } = useQuery({
    queryKey: ['hostLinks'],
    queryFn: fetchHostLinks,
    enabled: isAdmin,
  });

  const refill = useMutation({
    mutationFn: backfillHostPeople,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['hostPeople'] });
      queryClient.invalidateQueries({ queryKey: ['hostLinks'] });
    },
  });

  const nycMics = useMemo(
    () => allMics.filter((mic) => mic.city === NYC),
    [allMics],
  );

  const { rows, stats, orphans } = useMemo(() => {
    const micById = new Map(nycMics.map((mic) => [mic.uniqueIdentifier, mic]));

    const micsByHost = new Map<string, OpenMic[]>();
    for (const link of links) {
      const mic = micById.get(link.mic_id);
      if (!mic) continue; // not an active NYC mic any more
      if (!micsByHost.has(link.host_id)) micsByHost.set(link.host_id, []);
      micsByHost.get(link.host_id)!.push(mic);
    }

    // Every different name typed against this host's own mics. Eight names on
    // ten mics means the handle is a club account, not a person — worth seeing
    // before DMing it "Hey <name>".
    const variantsOf = (hostMics: OpenMic[]) => {
      const seen = new Set<string>();
      for (const mic of hostMics) {
        const typed = String(mic.hosts || '')
          .replace(/(?:https?:\/\/)?(?:www\.)?instagram\.com\/[A-Za-z0-9._]+/gi, ' ')
          .replace(/@[A-Za-z0-9._]+/g, ' ')
          .replace(/\s+/g, ' ')
          .trim();
        if (typed && !['and', 'with', 'w/', '&', 'x'].includes(typed.toLowerCase())) seen.add(typed);
      }
      return [...seen];
    };

    const built: HostRow[] = people.map((person) => {
      const hostMics = (micsByHost.get(person.id) ?? []).sort(
        (a, b) => startMinutes(a) - startMinutes(b) || micLabel(a).localeCompare(micLabel(b)),
      );
      return {
        id: person.id,
        name: person.name,
        instagram: person.instagram,
        phone: person.phone,
        email: person.email,
        token: person.confirm_token,
        optedOut: Boolean(person.opted_out_at),
        consented: Boolean(person.text_consent_at) && !person.opted_out_at,
        mics: hostMics,
        nameVariants: variantsOf(hostMics),
      };
    });

    built.sort((a, b) => b.mics.length - a.mics.length || (a.instagram ?? '').localeCompare(b.instagram ?? ''));

    // Stats are per MIC, not per host: a mic is covered for a field when at
    // least one of its hosts has that field filled in.
    const hostsOf = new Map<string, HostRow[]>();
    for (const row of built) {
      for (const mic of row.mics) {
        if (!hostsOf.has(mic.uniqueIdentifier)) hostsOf.set(mic.uniqueIdentifier, []);
        hostsOf.get(mic.uniqueIdentifier)!.push(row);
      }
    }
    const has = (mic: OpenMic, field: 'name' | 'instagram' | 'phone' | 'email') =>
      (hostsOf.get(mic.uniqueIdentifier) ?? []).some((row) => Boolean(row[field]));

    const computed = {
      totalMics: nycMics.length,
      full: nycMics.filter((m) => has(m, 'name') && has(m, 'instagram') && has(m, 'phone') && has(m, 'email')).length,
      noName: nycMics.filter((m) => !has(m, 'name')).length,
      noIg: nycMics.filter((m) => !has(m, 'instagram')).length,
      noPhone: nycMics.filter((m) => !has(m, 'phone')).length,
      noEmail: nycMics.filter((m) => !has(m, 'email')).length,
      hosts: built.length,
      micsCovered: hostsOf.size,
      consented: built.filter((row) => row.consented).length,
    };

    const noHost = nycMics
      .filter((mic) => !hostsOf.has(mic.uniqueIdentifier))
      .sort((a, b) => (a.venueName || '').localeCompare(b.venueName || '') || micLabel(a).localeCompare(micLabel(b)));

    return { rows: built, stats: computed, orphans: noHost };
  }, [nycMics, people, links]);

  const missingOf = (row: HostRow) =>
    (['name', 'instagram', 'phone', 'email'] as const).filter((field) => !row[field]);

  const dmFor = (row: HostRow) => {
    const names = row.mics.map(micLabel).join(', ');
    return `Hey! I'm Adam from Comediq. We list your mic${row.mics.length === 1 ? '' : 's'}: ${names}. Want to make sure it's always accurate? Add your contact here and I'll text you once a week to confirm it's still on: ${CANONICAL_ORIGIN}/host/confirm/${row.token}. Takes 20 seconds.`;
  };

  const copyDm = async (row: HostRow) => {
    try {
      await navigator.clipboard.writeText(dmFor(row));
      setCopied(row.id);
      window.setTimeout(() => setCopied((id) => (id === row.id ? null : id)), 2000);
    } catch {
      setCopied(null);
    }
  };

  const downloadCsv = () => {
    const cell = (value: string | number | null) => `"${String(value ?? '').replace(/"/g, '""')}"`;
    const lines = [
      'Name,Instagram,Phone,Email,Mics,Mic names,Missing,Weekly texts,Confirm link',
      ...rows.map((row) =>
        [
          cell(row.name),
          cell(row.instagram ? `@${row.instagram}` : ''),
          cell(row.phone),
          cell(row.email),
          row.mics.length,
          cell(row.mics.map(micLabel).join(' | ')),
          cell(missingOf(row).join(' ')),
          cell(row.optedOut ? 'opted out' : row.consented ? 'yes' : 'not asked'),
          cell(`${CANONICAL_ORIGIN}/host/confirm/${row.token}`),
        ].join(','),
      ),
      '',
      'Mics with no host at all',
      'Mic,Venue,Day,Time,Typed host',
      ...orphans.map((mic) =>
        [cell(micLabel(mic)), cell(mic.venueName), cell(mic.day), cell(mic.startTime), cell(mic.hosts)].join(','),
      ),
    ];
    const blob = new Blob([lines.join('\n')], { type: 'text/csv' });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement('a');
    anchor.href = url;
    anchor.download = `comediq-host-data-${new Date().toISOString().slice(0, 10)}.csv`;
    anchor.click();
    URL.revokeObjectURL(url);
  };

  if (!isAdmin) {
    return <div className="p-8 font-dmsans">Not authorized. You are not an admin.</div>;
  }

  const cellStyle = { padding: '8px 10px', borderBottom: `1px solid rgba(255,255,255,0.08)`, verticalAlign: 'top' as const };
  const headStyle = { ...cellStyle, color: '#AEB9D6', fontWeight: 600, whiteSpace: 'nowrap' as const };

  return (
    <div className="min-h-screen px-5 py-10 font-dmsans">
      <SEO title="Host data | Comediq admin" noindex />

      <div className="mx-auto max-w-6xl">
        <h1 className="m-0 mb-1" style={{ ...V3_DISPLAY_STYLE, fontSize: 32, color: v3colors.cream }}>
          Host data
        </h1>
        <p className="m-0 mb-5 text-[15px]" style={{ color: '#AEB9D6' }}>
          Who runs every NYC mic, and what we still need before we can text them.
        </p>

        {/* Plain inline row, no cards. */}
        <p className="m-0 mb-1 text-[15px]" style={{ color: v3colors.cream }}>
          <strong>{stats.full}</strong> of {stats.totalMics} mics have full contact info
          {' · '}<strong>{stats.noName}</strong> missing name
          {' · '}<strong>{stats.noIg}</strong> missing Instagram
          {' · '}<strong>{stats.noPhone}</strong> missing phone
          {' · '}<strong>{stats.noEmail}</strong> missing email
        </p>
        <p className="m-0 mb-6 text-sm" style={{ color: '#7F8DB0' }}>
          {stats.hosts} hosts cover {stats.micsCovered} mics. {stats.consented} have said yes to weekly texts.
          A mic counts as having a field when any of its hosts has it.
        </p>

        <div className="mb-6 flex flex-wrap items-center gap-3">
          <button
            type="button"
            onClick={downloadCsv}
            className="rounded-full px-5 py-2 text-sm font-bold"
            style={{ background: v3colors.royal, color: v3colors.white }}
          >
            Export CSV
          </button>
          <button
            type="button"
            onClick={() => refill.mutate()}
            disabled={refill.isPending}
            className="rounded-full px-5 py-2 text-sm font-semibold"
            style={{ background: 'rgba(255,255,255,0.10)', color: v3colors.cream }}
          >
            {refill.isPending ? 'Reading the sheet…' : 'Pick up new mics'}
          </button>
          {refill.data && (
            <span className="text-sm" style={{ color: v3colors.sky }}>
              Added {refill.data.hosts_added} hosts and {refill.data.links_added} links.
            </span>
          )}
          {refill.error && (
            <span className="text-sm" role="alert" style={{ color: '#FFB4AB' }}>
              {(refill.error as Error).message}
            </span>
          )}
        </div>

        {loadingPeople && <p className="text-sm" style={{ color: '#AEB9D6' }}>Loading…</p>}

        <div className="mb-10 overflow-x-auto">
          <table className="w-full border-collapse text-[13px]" style={{ color: v3colors.cream }}>
            <thead>
              <tr>
                <th style={{ ...headStyle, textAlign: 'left' }}>Host</th>
                <th style={{ ...headStyle, textAlign: 'left' }}>Instagram</th>
                <th style={{ ...headStyle, textAlign: 'left' }}>Phone</th>
                <th style={{ ...headStyle, textAlign: 'left' }}>Email</th>
                <th style={{ ...headStyle, textAlign: 'right' }}>Mics</th>
                <th style={{ ...headStyle, textAlign: 'left' }}>Which mics</th>
                <th style={{ ...headStyle, textAlign: 'left' }}>Missing</th>
                <th style={{ ...headStyle, textAlign: 'left' }}>DM</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((row) => {
                const missing = missingOf(row);
                return (
                  <tr key={row.id}>
                    <td style={cellStyle}>
                      {row.name ?? <span style={{ color: '#7F8DB0' }}>no name</span>}
                      {row.nameVariants.length > 1 && (
                        <span className="block text-[11px]" style={{ color: '#D9A94A' }}>
                          {row.nameVariants.length} names on these mics: {row.nameVariants.slice(0, 4).join(', ')}
                          {row.nameVariants.length > 4 ? '…' : ''} — likely a room account
                        </span>
                      )}
                    </td>
                    <td style={cellStyle}>
                      {row.instagram ? (
                        <a
                          href={`https://instagram.com/${row.instagram}`}
                          target="_blank"
                          rel="noreferrer noopener"
                          style={{ color: v3colors.sky }}
                        >
                          @{row.instagram}
                        </a>
                      ) : (
                        <span style={{ color: '#7F8DB0' }}>—</span>
                      )}
                    </td>
                    <td style={cellStyle}>{row.phone ?? <span style={{ color: '#7F8DB0' }}>—</span>}</td>
                    <td style={cellStyle}>{row.email ?? <span style={{ color: '#7F8DB0' }}>—</span>}</td>
                    <td style={{ ...cellStyle, textAlign: 'right', fontWeight: 700 }}>{row.mics.length}</td>
                    <td style={{ ...cellStyle, maxWidth: 320 }}>
                      {row.mics.map(micLabel).join(', ') || <span style={{ color: '#7F8DB0' }}>none active</span>}
                    </td>
                    <td style={cellStyle}>
                      {missing.length === 0 ? (
                        <span style={{ color: v3colors.sky }}>complete</span>
                      ) : (
                        <span style={{ color: '#D9A94A' }}>{missing.join(', ')}</span>
                      )}
                      {row.optedOut && <span className="block text-[11px]" style={{ color: '#FFB4AB' }}>opted out</span>}
                      {row.consented && <span className="block text-[11px]" style={{ color: v3colors.sky }}>texts on</span>}
                    </td>
                    <td style={cellStyle}>
                      <button
                        type="button"
                        onClick={() => copyDm(row)}
                        disabled={row.mics.length === 0}
                        className="rounded-full px-3 py-1 text-xs font-semibold"
                        style={{
                          background: row.mics.length === 0 ? v3colors.busy : 'rgba(255,255,255,0.12)',
                          color: v3colors.cream,
                          whiteSpace: 'nowrap',
                        }}
                      >
                        {copied === row.id ? 'Copied' : 'Copy DM'}
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>

        <h2 className="m-0 mb-1" style={{ ...V3_DISPLAY_STYLE, fontSize: 24, color: v3colors.cream }}>
          Mics with no host at all
        </h2>
        <p className="m-0 mb-4 text-sm" style={{ color: '#AEB9D6' }}>
          {orphans.length} active NYC mics have no Instagram handle anywhere in the sheet, so there is nobody to
          DM. These need looking up by hand.
        </p>

        <div className="overflow-x-auto">
          <table className="w-full border-collapse text-[13px]" style={{ color: v3colors.cream }}>
            <thead>
              <tr>
                <th style={{ ...headStyle, textAlign: 'left' }}>Mic</th>
                <th style={{ ...headStyle, textAlign: 'left' }}>Venue</th>
                <th style={{ ...headStyle, textAlign: 'left' }}>Day</th>
                <th style={{ ...headStyle, textAlign: 'left' }}>Time</th>
                <th style={{ ...headStyle, textAlign: 'left' }}>Name typed in the sheet</th>
              </tr>
            </thead>
            <tbody>
              {orphans.map((mic) => (
                <tr key={mic.uniqueIdentifier}>
                  <td style={cellStyle}>{micLabel(mic)}</td>
                  <td style={cellStyle}>{mic.venueName || '—'}</td>
                  <td style={cellStyle}>{mic.day || '—'}</td>
                  <td style={cellStyle}>{mic.startTime || '—'}</td>
                  <td style={cellStyle}>{mic.hosts || <span style={{ color: '#7F8DB0' }}>—</span>}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
