import { useMemo, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';

import SEO from '@/components/SEO';
import { addHostExtra, answerHostLink, loadHostLink, type HostLink } from '@/api/hostLink';
import { knownOffNights, micLabel, nightsOf } from '@/utils/hostCheckMessages';
import { formatOccurrence, toIsoDate } from '@/utils/micOccurrences';
import { v3colors, V3_DISPLAY_STYLE } from '@/theme/v3';

/**
 * /c/:code: the link in the DM. A host says which nights are on, without an
 * account. The common answer, everything is on, is one tap. Contact details and
 * fixes come after the answer is saved, so they never cost us the answer.
 */

const DIM = '#AEB9D6';
const primary = { background: v3colors.sky, color: v3colors.ink };
const outline = { background: 'transparent', color: v3colors.cream, border: '1px solid rgba(255,255,255,0.35)' };
const button = 'flex min-h-[56px] w-full items-center justify-center rounded-xl px-5 text-center text-lg font-bold disabled:opacity-60';
const field = { background: v3colors.white, color: v3colors.ink, border: `1px solid ${v3colors.borderField}`, borderRadius: 12, padding: 14, fontSize: 16 };
const messageOf = (error: unknown) => (error instanceof Error ? error.message : 'That did not save. Try again.');
/** "@Mic", "mic" or a pasted profile link. Null when it is none of those. */
const readHandle = (text: string) => {
  const handle = text.trim().replace(/^(https?:\/\/)?(www\.)?instagram\.com\//i, '').replace(/^@/, '').replace(/[/?].*$/, '').toLowerCase();
  return /^[a-z0-9._]{1,30}$/.test(handle) ? handle : null;
};
const dayLabel = (date: Date) => formatOccurrence(date, new Date(0));

export default function HostAnswer() {
  const { code = '' } = useParams<{ code: string }>();
  const { data, isLoading, error } = useQuery({ queryKey: ['hostLink', code], queryFn: () => loadHostLink(code), retry: 1, staleTime: Infinity, refetchOnWindowFocus: false });
  return (
    <div className="min-h-screen px-5 pb-16 pt-10 font-dmsans">
      <SEO title="Is your mic on? | Comediq" description="Tell comics which nights your open mic is on." noindex />
      <div className="mx-auto max-w-[560px]">
        {isLoading && <p style={{ color: DIM }}>Loading your mics…</p>}
        {error && <p role="alert" style={{ color: v3colors.cream }}>We could not load your mics. Refresh to try again, or just reply to the DM.</p>}
        {!isLoading && !error && !data && <p style={{ color: v3colors.cream }}>This link does not work any more. Reply to the DM and we'll sort it out.</p>}
        {data && <Answer code={code} data={data} />}
      </div>
    </div>
  );
}

function Answer({ code, data }: { code: string; data: HostLink }) {
  const [off, setOff] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  const [done, setDone] = useState<string | null>(null);

  const nights = useMemo(
    () => data.mics.flatMap((mic) => nightsOf(mic).map((date) => ({ mic, date, iso: toIsoDate(date), key: `${mic.id}|${toIsoDate(date)}` })))
      .sort((a, b) => a.iso.localeCompare(b.iso)),
    [data],
  );
  const days = [...new Set(nights.map((night) => night.iso))];
  const undated = data.mics.filter((mic) => nightsOf(mic).length === 0 && !mic.off?.length);
  const already = knownOffNights(data.mics);
  const flip = (keys: string[], makeOff: boolean) => setOff((list) => (makeOff ? [...new Set([...list, ...keys])] : list.filter((key) => !keys.includes(key))));

  const save = async (over = false) => {
    setBusy(true);
    setProblem(null);
    try {
      await answerHostLink(code, nights.length, over ? [] : off.map((key) => { const cut = key.lastIndexOf('|'); return { mic: key.slice(0, cut), date: key.slice(cut + 1) }; }), over);
      setDone(over ? "Got it. Thanks for telling us, and thanks for running it."
        : off.length ? `Done. ${off.length} ${off.length === 1 ? 'night is' : 'nights are'} marked off, and your ${data.mics.length === 1 ? 'listing stays' : 'listings stay'} up.`
        : "Done. Comics can see you're on.");
      window.scrollTo(0, 0);
    } catch (error) {
      setProblem(messageOf(error));
    } finally {
      setBusy(false);
    }
  };

  if (data.mics.length === 0) {
    return <p style={{ color: v3colors.cream }}>We don't have any active mics listed for you. Running one? <Link to="/host/start" className="font-bold underline" style={{ color: v3colors.sky }}>Add it here</Link>.</p>;
  }
  if (done) return <Thanks code={code} data={data} message={done} />;

  return (
    <>
      <h1 className="m-0 mb-2" style={{ ...V3_DISPLAY_STYLE, fontSize: 36, lineHeight: 1.05, color: v3colors.cream }}>
        {nights.length === 0 ? (data.mics.length === 1 ? 'Still running your mic?' : 'Still running these mics?') : data.mics.length === 1 ? 'Is your mic on?' : 'Are your mics on?'}
      </h1>
      <p className="mb-6 mt-0 text-[17px]" style={{ color: DIM }}>
        {nights.length ? `Your next two weeks on Comediq. Tap a night to turn it off.` : 'We want comics to see the right thing.'}
      </p>
      {off.length === 0 && (
        <button type="button" className={`${button} mb-6`} style={primary} disabled={busy} onClick={() => save()}>
          {busy ? 'Saving…' : nights.length === 0 ? 'Yes, still running' : nights.length === 1 ? "Yes, it's on" : 'Yes, all on'}
        </button>
      )}

      {days.map((iso) => {
        const rows = nights.filter((night) => night.iso === iso);
        const keys = rows.map((night) => night.key);
        const allOff = keys.every((key) => off.includes(key));
        return (
          <section key={iso} className="mb-5">
            <div className="flex min-h-[44px] items-center justify-between gap-3">
              <h2 className="m-0 text-lg font-bold" style={{ color: v3colors.cream }}>{dayLabel(rows[0].date)}</h2>
              {rows.length > 1 && (
                <button type="button" className="min-h-[44px] text-[15px] font-semibold underline" style={{ color: v3colors.sky }} onClick={() => flip(keys, !allOff)}>
                  {allOff ? 'Turn all on' : 'Turn all off'}
                </button>
              )}
            </div>
            {rows.map((night) => {
              const isOff = off.includes(night.key);
              return (
                <button key={night.key} type="button" role="switch" aria-checked={!isOff} onClick={() => flip([night.key], !isOff)}
                  className="mb-2 flex min-h-[56px] w-full items-center justify-between gap-4 rounded-xl px-4 py-2.5 text-left"
                  style={isOff ? { background: 'transparent', color: DIM, border: '2px dashed rgba(255,255,255,0.35)' } : { background: 'rgba(143,194,245,0.16)', color: v3colors.cream, border: '2px solid transparent' }}>
                  <span className="min-w-0 break-words text-[16px]">{micLabel(night.mic)}{night.mic.venue && data.mics.length > 1 ? <span className="block text-sm" style={{ color: DIM }}>{night.mic.venue}</span> : null}</span>
                  <span className="shrink-0 text-[17px] font-bold">{isOff ? 'Off' : 'On'}</span>
                </button>
              );
            })}
          </section>
        );
      })}

      {already && <p className="mb-5 mt-0 text-[15px]" style={{ color: DIM }}>Already marked off: {already}. Back on after all? Save first, then tell us in the note.</p>}
      {undated.length > 0 && nights.length > 0 && <p className="mb-5 mt-0 text-[15px]" style={{ color: DIM }}>No dates coming up for {undated.slice(0, 3).map(micLabel).join(', ')}{undated.length > 3 ? ` and ${undated.length - 3} more` : ''}. If you have some, save first, then tell us in the note.</p>}

      {off.length > 0 && (
        <button type="button" className={button} style={primary} disabled={busy} onClick={() => save()}>
          {busy ? 'Saving…' : `Save, ${off.length} ${off.length === 1 ? 'night' : 'nights'} off`}
        </button>
      )}
      {data.mics.length === 1 && (
        <button type="button" className="mt-3 min-h-[48px] text-[15px] underline" style={{ color: DIM }} disabled={busy} onClick={() => save(true)}>I don't run this mic any more</button>
      )}
      {problem && <p role="alert" className="mt-3" style={{ color: v3colors.cream }}>{problem}</p>}
    </>
  );
}

function Thanks({ code, data, message }: { code: string; data: HostLink; message: string }) {
  const [note, setNote] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [igChoice, setIgChoice] = useState<'right' | 'instead' | 'also'>(data.ig ? 'right' : 'instead');
  const [ig, setIg] = useState('');
  const [state, setState] = useState<'idle' | 'busy' | 'saved'>('idle');
  const [problem, setProblem] = useState<string | null>(null);
  // Goes in with the note, so a person checks it before a listing's Instagram changes.
  const newIg = igChoice === 'right' ? null : readHandle(ig);
  const empty = !note.trim() && !phone.trim() && !email.trim() && !ig.trim();

  return (
    <>
      <h1 className="m-0 mb-2" style={{ ...V3_DISPLAY_STYLE, fontSize: 36, lineHeight: 1.05, color: v3colors.cream }}>Thank you</h1>
      <p role="status" className="mb-8 mt-0 text-[18px]" style={{ color: v3colors.cream }}>{message}</p>

      {state === 'saved' ? <p role="status" className="mb-8 text-[17px]" style={{ color: v3colors.cream }}>Got it, thanks.</p> : (
        <form className="mb-9" onSubmit={async (event) => {
          event.preventDefault();
          setProblem(null);
          if (igChoice !== 'right' && ig.trim() && !newIg) { setProblem('That Instagram does not look right. Just the handle is fine, like @comediq.'); return; }
          setState('busy');
          const igNote = newIg ? `Instagram: ${igChoice === 'also' ? 'also add' : 'use'} @${newIg}${igChoice === 'instead' && data.ig ? ` instead of @${data.ig}` : ''}.` : '';
          try { await addHostExtra(code, phone, email, [igNote, note.trim()].filter(Boolean).join(' ')); setState('saved'); } catch (error) { setProblem(messageOf(error)); setState('idle'); }
        }}>
          <label htmlFor="host-note" className="mb-1.5 block text-[16px] font-semibold" style={{ color: v3colors.cream }}>Anything wrong on your listing?</label>
          <textarea id="host-note" rows={3} maxLength={900} value={note} placeholder="New time, new price, new dates" onChange={(event) => setNote(event.target.value)} className="w-full" style={field} />
          <fieldset className="m-0 mt-5 border-0 p-0">
            <legend className="mb-1 p-0 text-[16px] font-semibold" style={{ color: v3colors.cream }}>{data.ig ? `Is @${data.ig} the right Instagram?` : "What's your Instagram?"}</legend>
            {data.ig && ([['right', "Yes, that's right"], ['instead', 'Use a different one'], ['also', 'Add another one']] as const).map(([value, label]) => (
              <label key={value} className="flex min-h-[44px] cursor-pointer items-center gap-3 text-[16px]" style={{ color: v3colors.cream }}>
                <input type="radio" name="host-ig" checked={igChoice === value} onChange={() => setIgChoice(value)} className="h-5 w-5" />{label}
              </label>
            ))}
            {igChoice !== 'right' && <input aria-label="Instagram" autoCapitalize="none" autoCorrect="off" spellCheck={false} placeholder="@yourmic" value={ig} onChange={(event) => setIg(event.target.value)} className="mt-1 w-[94%]" style={field} />}
          </fieldset>
          {(!data.has_phone || !data.has_email) && (
            <>
              <p className="mb-1.5 mt-5 text-[16px] font-semibold" style={{ color: v3colors.cream }}>Rather get a text than a DM?</p>
              <p className="mb-2.5 mt-0 text-[15px]" style={{ color: DIM }}>Leave your number and we'll text you once a month to check. Reply STOP any time.</p>
              <div className="grid gap-2.5">
                {!data.has_phone && <input aria-label="Phone" type="tel" autoComplete="tel" placeholder="Phone" value={phone} onChange={(event) => setPhone(event.target.value)} className="w-[88%]" style={field} />}
                {!data.has_email && <input aria-label="Email" type="email" autoComplete="email" placeholder="Email" value={email} onChange={(event) => setEmail(event.target.value)} className="w-[76%]" style={field} />}
              </div>
            </>
          )}
          <button type="submit" className="mt-4 min-h-[48px] rounded-xl px-6 text-base font-bold disabled:opacity-50" style={outline} disabled={empty || state === 'busy'}>{state === 'busy' ? 'Sending…' : 'Send'}</button>
          {problem && <p role="alert" className="mt-2" style={{ color: v3colors.cream }}>{problem}</p>}
        </form>
      )}

      <section className="pt-6" style={{ borderTop: '1px solid rgba(255,255,255,0.18)' }}>
        <h2 className="m-0 mb-1.5 text-xl font-bold" style={{ color: v3colors.cream }}>Run signup on Comediq, free</h2>
        <p className="mb-4 mt-0 text-[16px]" style={{ color: DIM }}>Comics grab a spot on their phone. You see the lineup and who showed up. No paper list.</p>
        <Link to="/host/start" className={button} style={primary}>Set up signup</Link>
      </section>
    </>
  );
}
