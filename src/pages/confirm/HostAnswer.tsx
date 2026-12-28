import { useMemo, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';

import SEO from '@/components/SEO';
import { addHostExtra, loadHostLink, saveMicAnswers, type HostLink, type LinkMic, type MicAnswer } from '@/api/hostLink';
import { LINK_DAYS, scheduledNights } from '@/utils/hostCheckMessages';
import { toIsoDate } from '@/utils/micOccurrences';
import { v3colors, V3_DISPLAY_STYLE } from '@/theme/v3';

/**
 * /confirm/:code, the link in the DM. No account needed.
 *   1. Is your mic on? One screen per mic, saved with each tap.
 *   2. How do we reach you?
 *   3. Run your lineup on Comediq.
 * Every page is made to fit one phone screen without scrolling.
 */

/** The public TestFlight link. While it is empty the app line stays hidden. */
const APP_TEST_LINK = '';
const REAL_EXAMPLE = '/mic/red-eye-hell-s-kitchen/signup';

const DIM = '#AEB9D6';
const primary = { background: v3colors.sky, color: v3colors.ink };
const outline = { background: 'transparent', color: v3colors.cream, border: '2px solid rgba(255,255,255,0.45)' };
const button = 'flex min-h-[52px] w-full items-center justify-center rounded-xl px-4 text-center text-[17px] font-bold disabled:opacity-60';
const quiet = 'min-h-[44px] text-[15px] font-semibold underline';
const field = { background: v3colors.white, color: v3colors.ink, borderRadius: 10, height: 44, padding: '0 12px', fontSize: 16, width: '100%' };
const messageOf = (error: unknown) => (error instanceof Error ? error.message : 'That did not save. Try again.');
const shortDate = (date: Date) => date.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
/** "@Mic", "mic" or a pasted profile link. Null when it is none of those. */
const readHandle = (text: string) => {
  const handle = text.trim().replace(/^(https?:\/\/)?(www\.)?instagram\.com\//i, '').replace(/^@/, '').replace(/[/?].*$/, '').toLowerCase();
  return /^[a-z0-9._]{1,30}$/.test(handle) ? handle : null;
};

const OVER_REASONS = [
  ['low_turnout', 'Low turnout'], ['cancelled_by_venue', 'Venue ended it'], ['venue_closed', 'Venue closed'],
  ['host_stopped', 'I stopped hosting'], ['moved', 'It moved'], ['other', 'Something else'],
] as const;

export default function HostAnswer() {
  const { code = '' } = useParams<{ code: string }>();
  const { data, isLoading, error, refetch } = useQuery({ queryKey: ['hostLink', code], queryFn: () => loadHostLink(code), retry: 1, staleTime: Infinity, refetchOnWindowFocus: false });
  return (
    <div className="min-h-[100dvh] px-4 pb-4 pt-3 font-dmsans" style={{ color: v3colors.cream }}>
      <SEO title="Is your mic on? | Comediq" description="Tell comics which nights your open mic is on." noindex />
      <div className="mx-auto flex max-w-[440px] flex-col">
        {isLoading && <p style={{ color: DIM }}>Loading your mics…</p>}
        {error && <p role="alert">We could not load your mics. Refresh to try again, or just reply to the DM.</p>}
        {!isLoading && !error && !data && <p>This link does not work any more. Reply to the DM, or <Link to="/confirm" className="font-bold underline" style={{ color: v3colors.sky }}>find your mic here</Link>.</p>}
        {data && data.mics.length === 0 && <p>We don't have any active mics listed for you. Running one? <Link to="/host/start" className="font-bold underline" style={{ color: v3colors.sky }}>Add it here</Link>.</p>}
        {data && data.mics.length > 0 && <Pages code={code} data={data} reload={async () => (await refetch()).data ?? data} />}
      </div>
    </div>
  );
}

function Pages({ code, data, reload }: { code: string; data: HostLink; reload: () => Promise<HostLink> }) {
  const [queue, setQueue] = useState<LinkMic[]>(() => data.mics.filter((mic) => !mic.done));
  const [page, setPage] = useState<'mics' | 'contact' | 'signup' | 'end'>(queue.length ? 'mics' : 'contact');
  const [each, setEach] = useState(false);
  const total = data.mics.length;
  const go = (next: typeof page) => { setPage(next); window.scrollTo(0, 0); };

  const save = async (answers: MicAnswer[]) => {
    await saveMicAnswers(code, answers);
    const rest = queue.filter((mic) => !answers.some((answer) => answer.mic === mic.id));
    setQueue(rest);
    window.scrollTo(0, 0);
    if (rest.length === 0) go('contact');
  };

  return (
    <>
      <div className="mb-2 flex items-baseline justify-between">
        <span style={{ ...V3_DISPLAY_STYLE, fontSize: 20 }}>Comediq</span>
        {page !== 'end' && <span className="text-sm" style={{ color: DIM }}>Page {page === 'mics' ? 1 : page === 'contact' ? 2 : 3} of 3</span>}
      </div>
      {page === 'mics' && queue.length > 1 && !each && <ManyPage rest={queue} total={total} onSave={save} onEach={() => setEach(true)} />}
      {page === 'mics' && queue[0] && (each || queue.length === 1) && <MicPage key={queue[0].id} mic={queue[0]} number={total - queue.length + 1} total={total} onSave={save} />}
      {page === 'contact' && <ContactPage code={code} data={data} onNext={() => go('signup')}
        onChange={async () => { setQueue((await reload()).mics); setEach(false); go('mics'); }} />}
      {page === 'signup' && <SignupPage mics={data.mics} onEnd={() => go('end')} />}
      {page === 'end' && (
        <>
          <h1 className="m-0 mb-2 mt-6" style={{ ...V3_DISPLAY_STYLE, fontSize: 36, lineHeight: 1.05 }}>You're all set</h1>
          <p className="mt-0 text-[17px]" style={{ color: DIM }}>Thanks for running a room. Plans change? This link keeps working.</p>
          <Link to="/open-mics" className={button} style={outline}>See what comics see</Link>
        </>
      )}
      {APP_TEST_LINK && <a href={APP_TEST_LINK} className="mt-3 block text-center text-sm font-semibold underline" style={{ color: v3colors.sky }}>Try the new Comediq app</a>}
    </>
  );
}

function Title({ children }: { children: React.ReactNode }) {
  return <h1 className="m-0 mb-1.5" style={{ ...V3_DISPLAY_STYLE, fontSize: 28, lineHeight: 1.1 }}>{children}</h1>;
}

/** ["Dec 22 and 29", "Jan 5, 12 and 19"]: one line per month. */
function dateLines(dates: Date[]): string[] {
  const months = new Map<string, number[]>();
  dates.forEach((date) => {
    const month = date.toLocaleDateString('en-US', { month: 'short' });
    months.set(month, [...(months.get(month) ?? []), date.getDate()]);
  });
  return [...months].map(([month, days]) => `${month} ${days.length > 1 ? `${days.slice(0, -1).join(', ')} and ${days[days.length - 1]}` : days[0]}`);
}

const placeOf = (mic: LinkMic) => [mic.day && `${mic.day}s`, mic.time?.replace(':00', ''), mic.venue].filter(Boolean).join(', ');

function useSend(onSave: (answers: MicAnswer[]) => Promise<void>) {
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  const send = async (answers: MicAnswer[]) => {
    setBusy(true);
    setProblem(null);
    try { await onSave(answers); } catch (error) { setProblem(messageOf(error)); setBusy(false); }
  };
  return { busy, send, problem: problem && <p role="alert" className="mb-0 mt-2">{problem}</p> };
}

/** A host with several mics gets the short way out first. */
function ManyPage({ rest, total, onSave, onEach }: { rest: LinkMic[]; total: number; onSave: (answers: MicAnswer[]) => Promise<void>; onEach: () => void }) {
  const { busy, send, problem } = useSend(onSave);
  const until = new Date();
  until.setDate(until.getDate() + LINK_DAYS);
  return (
    <>
      <Title>Are {rest.length === total ? `all ${total} of your mics` : `your other ${rest.length} mics`} on?</Title>
      <p className="mb-3 mt-0 text-[16px]" style={{ color: DIM }}>Every date from now through {shortDate(until)}.</p>
      <ul className="mb-4 mt-0 p-0">
        {rest.slice(0, 4).map((mic) => (
          <li key={mic.id} className="list-none py-1.5" style={{ borderBottom: '1px solid rgba(255,255,255,0.18)' }}>
            <span className="block truncate text-[16px] font-semibold">{mic.name}</span>
            <span className="block truncate text-sm" style={{ color: DIM }}>{placeOf(mic)}</span>
          </li>
        ))}
        {rest.length > 4 && <li className="list-none pt-2 text-[15px]" style={{ color: DIM }}>and {rest.length - 4} more</li>}
      </ul>
      <button type="button" className={button} style={primary} disabled={busy} onClick={() => send(rest.map((mic) => ({ mic: mic.id })))}>{busy ? 'Saving…' : `Yes, all ${rest.length} are on`}</button>
      <button type="button" className={`${button} mt-2.5`} style={outline} disabled={busy} onClick={onEach}>No, go one by one</button>
      {problem}
    </>
  );
}

/** One mic: one question, two answers. The dates to pick from only show for a host who is skipping. */
function MicPage({ mic, number, total, onSave }: { mic: LinkMic; number: number; total: number; onSave: (answers: MicAnswer[]) => Promise<void> }) {
  const all = useMemo(() => scheduledNights(mic, new Date(), LINK_DAYS), [mic]);
  const isOff = (date: Date) => !!mic.off?.includes(toIsoDate(date));
  const nights = all.filter((date) => !isOff(date));
  const already = all.filter(isOff);
  const [view, setView] = useState<'ask' | 'skip' | 'over'>('ask');
  const [off, setOff] = useState<string[]>([]);
  const [why, setWhy] = useState('');
  const [reason, setReason] = useState('');
  const { busy, send, problem } = useSend(onSave);
  const show = (next: typeof view) => { setView(next); setOff([]); setWhy(''); setReason(''); window.scrollTo(0, 0); };
  const back = <button type="button" className={quiet} style={{ color: DIM }} onClick={() => show('ask')}>Go back</button>;

  return (
    <>
      {total > 1 && <p className="mb-1 mt-0 text-[15px]" style={{ color: DIM }}>Mic {number} of {total}</p>}
      <Title>{view === 'skip' ? 'Which nights are off?' : view === 'over' ? 'What happened?' : nights.length ? 'Is this mic on?' : 'Still running this mic?'}</Title>
      <div className="mb-4 mt-2">
        <h2 className="m-0 break-words text-[19px] font-bold leading-snug">{mic.name}</h2>
        <p className="m-0 text-[16px]" style={{ color: DIM }}>{placeOf(mic)}</p>
        {view === 'ask' && nights.length > 0 && (
          <p className="mb-0 mt-3 text-[26px] font-bold leading-[1.25]">{dateLines(nights).map((line) => <span key={line} className="block">{line}</span>)}</p>
        )}
        {view === 'ask' && already.length > 0 && <p className="mb-0 mt-1 text-[15px]" style={{ color: DIM }}>Already marked off: {dateLines(already).join(', ')}</p>}
      </div>

      {view === 'ask' && (
        <>
          <button type="button" className={button} style={primary} disabled={busy} onClick={() => send([{ mic: mic.id, off: [], shown: nights.length }])}>
            {busy ? 'Saving…' : nights.length > 1 ? "Yes, it's on every night" : nights.length ? "Yes, it's on" : 'Yes, still running'}
          </button>
          {nights.length > 0 && <button type="button" className={`${button} mt-2.5`} style={outline} disabled={busy} onClick={() => show('skip')}>No, I'm skipping {nights.length > 1 ? 'some nights' : 'it'}</button>}
          <button type="button" className={`${quiet} mt-2`} style={{ color: DIM }} disabled={busy} onClick={() => show('over')}>This mic is cancelled for good</button>
        </>
      )}

      {view === 'skip' && (
        <>
          <div className="mb-3 grid grid-cols-3 gap-2">
            {nights.map((date) => {
              const iso = toIsoDate(date);
              const picked = off.includes(iso);
              return (
                <button key={iso} type="button" aria-pressed={picked} onClick={() => setOff((list) => (picked ? list.filter((day) => day !== iso) : [...list, iso]))}
                  className="flex min-h-[56px] flex-col items-center justify-center rounded-xl text-[16px] font-bold leading-tight"
                  style={picked ? { background: v3colors.cream, color: v3colors.ink, border: '2px solid transparent' } : outline}>
                  {shortDate(date)}{picked && <span className="text-[13px] font-semibold">Off</span>}
                </button>
              );
            })}
          </div>
          <input aria-label="Why are you skipping?" placeholder="Why? Comics will see this (optional)" maxLength={300} value={why} onChange={(event) => setWhy(event.target.value)} className="mb-3" style={field} />
          <button type="button" className={button} style={primary} disabled={busy || off.length === 0} onClick={() => send([{ mic: mic.id, off, shown: nights.length, why }])}>
            {busy ? 'Saving…' : off.length ? `Save, ${off.length} ${off.length === 1 ? 'night' : 'nights'} off` : 'Pick a night'}
          </button>
          {back}
        </>
      )}

      {view === 'over' && (
        <>
          <div className="mb-3 grid grid-cols-2 gap-2">
            {OVER_REASONS.map(([value, label]) => (
              <button key={value} type="button" aria-pressed={reason === value} onClick={() => setReason(value)} className="min-h-[48px] rounded-xl px-2 text-[15px] font-semibold" style={reason === value ? { background: v3colors.cream, color: v3colors.ink, border: '2px solid transparent' } : outline}>{label}</button>
            ))}
          </div>
          <input aria-label="Anything else about why it ended" placeholder="Anything else? (optional)" maxLength={300} value={why} onChange={(event) => setWhy(event.target.value)} className="mb-3" style={field} />
          <button type="button" className={button} style={primary} disabled={busy || !reason} onClick={() => send([{ mic: mic.id, over: true, reason, why }])}>{busy ? 'Saving…' : reason ? "Save, it's cancelled" : 'Pick a reason'}</button>
          {back}
        </>
      )}
      {problem}
    </>
  );
}

function ContactPage({ code, data, onNext, onChange }: { code: string; data: HostLink; onNext: () => void; onChange: () => void }) {
  const [form, setForm] = useState({ name: '', email: '', phone: '', ig: data.ig ? `@${data.ig}` : '', more: '', cohost: '', fix: '' });
  const [more, setMore] = useState(false);
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  const input = (key: keyof typeof form, label: string, props: React.InputHTMLAttributes<HTMLInputElement> = {}) => (
    <label className="block min-w-0 text-[14px] font-semibold">{label}
      <input {...props} maxLength={400} value={form[key]} onChange={(event) => setForm((old) => ({ ...old, [key]: event.target.value }))} className="mt-0.5 font-normal" style={field} />
    </label>
  );
  const handle = { autoCapitalize: 'none', autoCorrect: 'off', spellCheck: false };

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    setProblem(null);
    const ig = form.ig.trim() ? readHandle(form.ig) : null;
    if (form.ig.trim() && !ig) { setProblem('That Instagram does not look right. Just the handle is fine, like @comediqapp.'); return; }
    // Handles, co-hosts and fixes go in as a note, so a person checks them before a listing changes.
    const note = [
      ig && ig !== data.ig?.toLowerCase() && `Instagram: use @${ig}${data.ig ? ` instead of @${data.ig}` : ''}.`,
      form.more.trim() && `Other Instagrams: ${form.more.trim()}.`,
      form.cohost.trim() && `Co-host: ${form.cohost.trim()}.`,
      form.fix.trim() && `Fix: ${form.fix.trim()}`,
    ].filter(Boolean).join(' ');
    if (!note && !form.name.trim() && !form.email.trim() && !form.phone.trim()) { onNext(); return; }
    setBusy(true);
    try { await addHostExtra(code, { name: form.name, phone: form.phone, email: form.email, note }); onNext(); } catch (error) { setProblem(messageOf(error)); setBusy(false); }
  };

  return (
    <form onSubmit={submit}>
      <p className="mb-3 mt-0 text-[16px]"><strong>Saved, thank you.</strong> <button type="button" className="min-h-[32px] font-semibold underline" style={{ color: v3colors.sky }} onClick={onChange}>Change it</button></p>
      <Title>How do we reach you?</Title>
      <p className="mb-3 mt-0 text-[15px]" style={{ color: DIM }}>So next month's check is one text, not a DM. Share what you like.</p>
      <div className="grid gap-2.5">
        {!data.has_name && input('name', 'Your name', { autoComplete: 'name' })}
        {!data.has_email && input('email', 'Email', { type: 'email', autoComplete: 'email' })}
        {!data.has_phone && input('phone', 'Phone (one text a month, reply STOP any time)', { type: 'tel', autoComplete: 'tel' })}
        {input('ig', "Your mic's Instagram", { ...handle, placeholder: '@yourmic' })}
        {more ? (
          <>
            {input('cohost', 'Co-host', { autoFocus: true, placeholder: 'Name, phone, email or Instagram' })}
            {input('more', 'Other Instagrams', { ...handle, placeholder: '@venue' })}
            {input('fix', data.mics.length === 1 ? "What's wrong on your listing?" : "What's wrong, and on which mic?", { placeholder: 'New time, price, later nights off' })}
          </>
        ) : <button type="button" className={`${quiet} text-left`} style={{ color: v3colors.sky }} onClick={() => setMore(true)}>Add a co-host or fix my listing</button>}
      </div>
      {problem && <p role="alert" className="mb-0 mt-2 text-[15px]">{problem}</p>}
      <div className="mt-2.5 flex items-center gap-4">
        <button type="submit" className={button} style={primary} disabled={busy}>{busy ? 'Saving…' : 'Save and next'}</button>
        <button type="button" className={`${quiet} shrink-0 px-2`} style={{ color: DIM }} onClick={onNext}>Skip</button>
      </div>
    </form>
  );
}

const TAKEN = [1, 2, 4, 7, 9];

function SignupPage({ mics, onEnd }: { mics: LinkMic[]; onEnd: () => void }) {
  const start = mics.length === 1 ? `/host/start?mic=${mics[0].id}` : '/host/start';
  return (
    <>
      <Title>Run your lineup free</Title>
      <p className="mb-2.5 mt-0 text-[16px]" style={{ color: DIM }}>Comics sign up on their phone and pick their number. No paper list, no monthly fee.</p>
      <div className="mb-3 rounded-xl p-3" style={{ background: v3colors.cream, color: v3colors.ink }}>
        <p className="mb-2 mt-0 text-[15px] font-bold">Your lineup could look like this</p>
        <div className="grid grid-cols-5 gap-1.5" aria-hidden="true">
          {Array.from({ length: 10 }, (_, i) => i + 1).map((spot) => (
            <span key={spot} className="flex h-10 items-center justify-center rounded-lg text-[17px] font-extrabold"
              style={TAKEN.includes(spot) ? { background: v3colors.deep, color: v3colors.white } : { background: v3colors.white, border: `2px solid ${v3colors.royal}` }}>{spot}</span>
          ))}
        </div>
        <p className="mb-0 mt-2 text-sm">Dark spots are taken. <Link to={REAL_EXAMPLE} target="_blank" className="font-semibold underline" style={{ color: v3colors.royal }}>See a real one</Link></p>
      </div>
      <ul className="mb-3 mt-0 grid list-none gap-1.5 p-0 text-[16px]">
        <li><strong>You see who's coming,</strong> in order, before doors.</li>
        <li><strong>We stop bugging you.</strong> When comics sign up, we know your mic is on.</li>
      </ul>
      <Link to={start} className={button} style={primary}>{mics.length === 1 ? 'Claim my mic and set it up' : 'Claim a mic and set it up'}</Link>
      <p className="mb-0 mt-1 text-center text-sm" style={{ color: DIM }}>Takes a free Comediq account.</p>
      <button type="button" className={`${quiet} w-full`} onClick={onEnd}>Not now, I'm done</button>
    </>
  );
}
