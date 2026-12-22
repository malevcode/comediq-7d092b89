import { useMemo } from 'react';
import { Link, useSearchParams } from 'react-router-dom';

import SEO from '@/components/SEO';
import { ConfirmWord } from '@/components/mic/ConfirmReportWords';
import { useOpenMics } from '@/hooks/useOpenMics';
import { v3colors, V3_DISPLAY_STYLE } from '@/theme/v3';

/** /confirm with no code: somebody typed the address. Find the mic, tap Confirm. */
export default function HostConfirmHome() {
  const { data: mics = [] } = useOpenMics();
  // In the address, so it survives signing in.
  const [params, setParams] = useSearchParams();
  const query = params.get('q') ?? '';
  const words = query.trim().toLowerCase();
  const results = useMemo(
    () => (words.length < 2 ? [] : mics.filter((mic) => [mic.openMic, mic.venueName, mic.instagramHandle].some((field) => field?.toLowerCase().includes(words.replace(/^@/, '')))).slice(0, 12)),
    [mics, words],
  );
  return (
    <div className="min-h-[100dvh] px-5 pb-10 pt-6 font-dmsans" style={{ color: v3colors.cream }}>
      <SEO title="Confirm your open mic | Comediq" description="Run an open mic? Tell comics it's on." />
      <div className="mx-auto max-w-[480px]">
        <h1 className="m-0 mb-2" style={{ ...V3_DISPLAY_STYLE, fontSize: 36, lineHeight: 1.05 }}>Is your mic on?</h1>
        <p className="mb-4 mt-0 text-[17px]" style={{ color: '#AEB9D6' }}>Got a link from us? Open that one, it has all your mics and needs no login. If not, find your mic here.</p>
        <label htmlFor="find-mic" className="mb-1.5 block text-[16px] font-semibold">Mic, venue or Instagram</label>
        <input id="find-mic" type="search" value={query} onChange={(event) => setParams(event.target.value ? { q: event.target.value } : {}, { replace: true })}
          className="w-full" style={{ background: v3colors.white, color: v3colors.ink, borderRadius: 12, height: 52, padding: '0 14px', fontSize: 16 }} />
        <ul className="m-0 mt-3 p-0">
          {results.map((mic) => (
            <li key={mic.uniqueIdentifier} className="flex list-none items-center justify-between gap-3 py-3" style={{ borderBottom: '1px solid rgba(255,255,255,0.18)' }}>
              <span className="min-w-0 break-words">
                <span className="block text-[16px] font-semibold">{mic.openMic}</span>
                <span className="block text-sm" style={{ color: '#AEB9D6' }}>{mic.day}, {mic.startTime}, {mic.venueName}</span>
              </span>
              <ConfirmWord micUniqueIdentifier={mic.uniqueIdentifier} micName={mic.openMic} lastConfirmedAt={mic.lastConfirmedAt} />
            </li>
          ))}
        </ul>
        {words.length >= 2 && mics.length > 0 && results.length === 0 && <p>Nothing matched. <Link to="/add-mic" className="font-semibold underline" style={{ color: v3colors.sky }}>Add your mic</Link>.</p>}
        <p className="mt-6 text-[15px]" style={{ color: '#AEB9D6' }}>Helping us message hosts? <Link to="/adminconfirm" className="font-semibold underline" style={{ color: v3colors.sky }}>Go to the sender page</Link>.</p>
      </div>
    </div>
  );
}
