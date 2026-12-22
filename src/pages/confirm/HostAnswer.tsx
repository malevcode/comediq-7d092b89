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
      {page === 'mics' && queue[0] && <MicPage key={queue[0].id} mic={queue[0]} number={total - queue.length + 1} total={total} rest={queue} onSave={save} />}
      {page === 'contact' && <ContactPage code={code} data={data} onNext={() => go('signup')}
        onChange={async () => { setQueue((await reload()).mics); go('mics'); }} />}
      {page === 'signup' && <SignupPage mics={data.mics} onEnd={() => go('end')} />}
      {page === 'end' && (
        <>
          <h1 className="m-0 mb-2 mt-6" style={{ ...V3_DISPLAY_STYLE, fontSize: 36, lineHeight: 1.05 }}>You're all set</h1>
          <p className="mt-0 text-[17px]" style={{ color: DIM }}>Thanks for running a room. Plans change? This link keeps working.</p>
          <Link to="/open-mics" className={button} style={outline}>See what comics see</Link>
        </>
      )}
      {APP_TEST_LINK && <p className="mb-0 mt-3 text-sm">By the way, the Comediq app is ready to test. <a href={APP_TEST_LINK} className="font-bold underline" style={{ color: v3colors.sky }}>Try it and tell us what you think</a>.</p>}
    </>
  );
}

function Title({ children }: { children: React.ReactNode }) {
  return <h1 className="m-0 mb-1.5" style={{ ...V3_DISPLAY_STYLE, fontSize: 28, lineHeight: 1.1 }}>{children}</h1>;
}

/** One mic, one screen. Tap a night to turn it off. */
function MicPage({ mic, number, total, rest, onSave }: { mic: LinkMic; number: number; total: number; rest: LinkMic[]; onSave: (answers: MicAnswer[]) => Promise<void> }) {
  const nights = useMemo(() => scheduledNights(mic, new Date(), LINK_DAYS).map((date) => ({ iso: toIsoDate(date), label: shortDate(date) })), [mic]);
  const locked = nights.filter((night) => mic.off?.includes(night.iso)).map((night) => night.iso);
  const [off, setOff] = useState<string[]>([]);
  const [why, setWhy] = useState('');
  const [over, setOver] = useState(false);
  const [reason, setReason] = useState('');
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);

  const send = async (answers: MicAnswer[]) => {
    setBusy(true);
    setProblem(null);
    try { await onSave(answers); } catch (error) { setProblem(messageOf(error)); setBusy(false); }
  };
  const answer: MicAnswer = over ? { mic: mic.id, over: true, reason, why } : { mic: mic.id, off, shown: nights.length - locked.length, why };
  const time = mic.time?.replace(':00', '');

  return (
    <>
      <Title>{total === 1 ? 'Is your mic on?' : `Mic ${number} of ${total}: is it on?`}</Title>
      <div className="mb-3 rounded-xl px-3.5 py-2.5" style={{ background: 'rgba(143,194,245,0.16)' }}>
        <h2 className="m-0 break-words text-[18px] font-bold leading-snug">{mic.name}</h2>
        <p className="m-0 text-[15px]" style={{ color: DIM }}>{[mic.day && `${mic.day}s`, time, mic.venue].filter(Boolean).join(', ')}</p>
      </div>

      {over ? (
        <>
          <p className="mb-2 mt-0 text-[16px] font-semibold">What happened?</p>
          <div className="mb-3 grid grid-cols-2 gap-2">
            {OVER_REASONS.map(([value, label]) => (
              <button key={value} type="button" aria-pressed={reason === value} onClick={() => setReason(value)} className="min-h-[48px] rounded-xl px-2 text-[15px] font-semibold" style={reason === value ? { background: v3colors.cream, color: v3colors.ink, border: '2px solid transparent' } : outline}>{label}</button>
            ))}
          </div>
          <input aria-label="Anything else about why it ended" placeholder="Anything else? (optional)" maxLength={300} value={why} onChange={(event) => setWhy(event.target.value)} className="mb-3" style={field} />
          <button type="button" className={button} style={primary} disabled={busy || !reason} onClick={() => send([answer])}>{busy ? 'Saving…' : "Save, it's over"}</button>
          <button type="button" className={quiet} onClick={() => { setOver(false); setWhy(''); }}>Never mind, it's running</button>
        </>
      ) : (
        <>
          <p className="mb-2 mt-0 text-[15px]" style={{ color: DIM }}>{nights.length ? 'Tap any night you\'re skipping.' : 'We don\'t have dates for this one.'}</p>
          {nights.length > 0 && (
            <div className="mb-3 grid grid-cols-3 gap-2">
              {nights.map((night) => {
                const isLocked = locked.includes(night.iso);
                const isOff = isLocked || off.includes(night.iso);
                return (
                  <button key={night.iso} type="button" role="switch" aria-checked={!isOff} disabled={isLocked}
                    onClick={() => setOff((list) => (list.includes(night.iso) ? list.filter((iso) => iso !== night.iso) : [...list, night.iso]))}
                    className="flex min-h-[60px] flex-col items-center justify-center rounded-xl text-[16px] font-bold leading-tight"
                    style={isOff ? { background: 'transparent', color: DIM, border: '2px dashed rgba(255,255,255,0.45)' } : { background: v3colors.cream, color: v3colors.ink, border: '2px solid transparent' }}>
                    <span style={isOff ? { textDecoration: 'line-through' } : undefined}>{night.label}</span>
                    <span className="text-[13px] font-semibold">{isOff ? 'Off' : 'On'}</span>
                  </button>
                );
              })}
            </div>
          )}
          {off.length > 0 && <input aria-label="Why are you skipping?" placeholder="Why? Comics will see this" maxLength={300} value={why} onChange={(event) => setWhy(event.target.value)} className="mb-3" style={field} />}
          <button type="button" className={button} style={primary} disabled={busy} onClick={() => send([answer])}>
            {busy ? 'Saving…' : off.length ? `Save, ${off.length} ${off.length === 1 ? 'night' : 'nights'} off` : nights.length - locked.length > 1 ? 'Yes, all on' : nights.length ? "Yes, it's on" : 'Yes, still running'}
          </button>
          {rest.length > 1 && off.length === 0 && (
            <button type="button" className={`${button} mt-2`} style={outline} disabled={busy} onClick={() => send(rest.map((other) => ({ mic: other.id })))}>
              {rest.length === total ? `All ${total} of my mics are on` : `The other ${rest.length} are on too`}
            </button>
          )}
          <button type="button" className={quiet} style={{ color: DIM }} onClick={() => { setOver(true); setOff([]); setWhy(''); }}>This mic is over for good</button>
        </>
      )}
      {problem && <p role="alert" className="mb-0 mt-2">{problem}</p>}
    </>
  );
}

function ContactPage({ code, data, onNext, onChange }: { code: string; data: HostLink; onNext: () => void; onChange: () => void }) {
  const [form, setForm] = useState({ name: '', email: '', phone: '', ig: data.ig ? `@${data.ig}` : '', more: '', cohost: '', fix: '' });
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
    if (form.ig.trim() && !ig) { setProblem('That Instagram does not look right. Just the handle is fine, like @comediq.'); return; }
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
      <Title>How do we reach you?</Title>
      <p className="mb-2.5 mt-0 text-[15px]" style={{ color: DIM }}>
        <strong style={{ color: v3colors.cream }}>Your mic answers are saved.</strong> Share what you like. <button type="button" className="font-semibold underline" style={{ color: v3colors.sky }} onClick={onChange}>Change my nights</button>
      </p>
      <div className="grid gap-2">
        {!data.has_email && input('email', 'Email', { type: 'email', autoComplete: 'email' })}
        {(!data.has_name || !data.has_phone) && (
          <div className="grid grid-cols-2 gap-2">
            {!data.has_name && input('name', 'Your name', { autoComplete: 'name' })}
            {!data.has_phone && input('phone', 'Phone', { type: 'tel', autoComplete: 'tel' })}
          </div>
        )}
        {!data.has_phone && <p className="m-0 text-[13px]" style={{ color: DIM }}>One text a month to check your mic. Reply STOP any time.</p>}
        <div className="grid grid-cols-2 gap-2">
          {input('ig', data.ig ? 'Right Instagram?' : 'Instagram', { ...handle, placeholder: '@yourmic' })}
          {input('more', 'Other Instagrams', { ...handle, placeholder: '@venue' })}
        </div>
        {input('cohost', 'Co-host', { placeholder: 'Name, phone, email or Instagram' })}
        {input('fix', data.mics.length === 1 ? 'Anything wrong on your listing?' : 'Anything wrong? Say which mic', { placeholder: 'New time, price, later nights off' })}
      </div>
      {problem && <p role="alert" className="mb-0 mt-2 text-[15px]">{problem}</p>}
      <div className="mt-3 flex items-center gap-4">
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
