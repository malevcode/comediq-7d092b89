import { useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { useQuery, useQueryClient } from '@tanstack/react-query';

import SEO from '@/components/SEO';
import { useAuth } from '@/contexts/AuthContext';
import { claimHost, fetchBoard, saveCheck, type BoardHost, type CheckReply, type MyCheck } from '@/api/hostChecks';
import { fetchHostPeople } from '@/api/hostDirectory';
import { firstMessage, followUpMessage, micLabel, nightsOf } from '@/utils/hostCheckMessages';
import { formatOccurrence, toIsoDate } from '@/utils/micOccurrences';
import { v3colors, V3_DISPLAY_STYLE } from '@/theme/v3';

/**
 * /confirm: one host at a time, message already written.
 *
 * Open to anyone with a free account. The host is held for 20 minutes while it
 * is on screen, so two people never message the same one. Nobody's phone, email
 * or private link is sent to this page, except an admin's own admin-only read.
 */

const DIM = '#AEB9D6';
const NAME_KEY = 'comediq_confirm_name';
const primary = { background: v3colors.sky, color: v3colors.ink };
const outline = { background: 'transparent', color: v3colors.cream, border: '1px solid rgba(255,255,255,0.35)' };
const button = 'inline-flex min-h-[48px] flex-1 basis-[150px] items-center justify-center rounded-xl px-4 py-3 text-center text-base font-bold disabled:opacity-60';
const field = { background: v3colors.white, color: v3colors.ink, border: `1px solid ${v3colors.borderField}`, borderRadius: 12, padding: 14, width: '100%', fontSize: 16 };

const REPLIES: Array<[CheckReply, string]> = [
  ['on', 'All on'],
  ['some', 'Some nights off'],
  ['skip', 'All off for now'],
  ['over', 'Mic is over'],
  ['stop', "Don't message me"],
];

const instagram = (host: BoardHost) => `https://www.instagram.com/${encodeURIComponent(host.ig)}/`;
const messageOf = (error: unknown) => (error instanceof Error ? error.message : 'That did not save. Try again.');

function savedName(): string {
  try { return localStorage.getItem(NAME_KEY) ?? ''; } catch { return ''; }
}

export default function ConfirmHosts() {
  const { user, loading } = useAuth();
  return (
    <div className="min-h-screen px-5 pb-16 pt-10 font-dmsans">
      <SEO title="Confirm NYC open mics | Comediq" description="Help keep the NYC open mic list right. Message a host, log the answer, earn a point." />
      <div className="mx-auto max-w-[680px]">
        <h1 className="m-0 mb-2" style={{ ...V3_DISPLAY_STYLE, fontSize: 34, color: v3colors.cream }}>Is your mic on this week?</h1>
        {loading ? <p style={{ color: DIM }}>Loading…</p> : user ? <Sender /> : <SignedOut />}
      </div>
    </div>
  );
}

function SignedOut() {
  return (
    <>
      <p className="mb-5 mt-0 text-[17px]" style={{ color: DIM }}>
        Help comics stop showing up to dark rooms. We give you a host and a message, you send it from your own Instagram and
        log what they say. You get 1 Comediq point for every host who answers.
      </p>
      <Link to={`/auth?next=${encodeURIComponent('/confirm')}`} className={button} style={primary}>Sign in to start, free</Link>
    </>
  );
}

function Sender() {
  const { isAdmin } = useAuth();
  const queryClient = useQueryClient();
  const [tab, setTab] = useState<'send' | 'replies'>('send');
  const [name, setName] = useState(savedName);
  const { data: board, error } = useQuery({ queryKey: ['hostCheckBoard'], queryFn: fetchBoard });
  // Row level security returns nothing here for a non-admin.
  const { data: people = [] } = useQuery({ queryKey: ['hostPeople'], queryFn: fetchHostPeople, enabled: isAdmin });
  const tokens = useMemo(() => new Map(people.map((person) => [person.id, person.confirm_token])), [people]);
  const refresh = () => queryClient.invalidateQueries({ queryKey: ['hostCheckBoard'] });

  if (error) return <p role="alert" style={{ color: v3colors.cream }}>{messageOf(error)}</p>;
  if (!board) return <p style={{ color: DIM }}>Loading hosts…</p>;

  const total = board.hosts.filter((host) => !host.backup).length;
  return (
    <>
      <p className="mb-3 mt-0 text-[15px]" style={{ color: DIM }}>
        {board.sent} of {total} hosts messaged, {board.answered} answered
        {board.helpers > 1 ? `, ${board.helpers} people helping` : ''}
      </p>
      <div className="mb-5 h-2 overflow-hidden rounded" style={{ background: 'rgba(255,255,255,0.14)' }}>
        <div className="h-full" style={{ width: `${Math.min(100, (100 * board.sent) / Math.max(1, total))}%`, background: v3colors.sky }} />
      </div>
      <div className="mb-6 flex gap-2">
        <button type="button" className={button} aria-pressed={tab === 'send'} style={tab === 'send' ? primary : outline} onClick={() => setTab('send')}>Send</button>
        <button type="button" className={button} aria-pressed={tab === 'replies'} style={tab === 'replies' ? primary : outline} onClick={() => setTab('replies')}>
          My replies{board.mine.length ? ` (${board.mine.length})` : ''}
        </button>
      </div>
      {tab === 'send' && (
        <>
          <label htmlFor="sender-name" className="mb-1.5 block text-[15px] font-semibold" style={{ color: v3colors.cream }}>Your first name</label>
          <input
            id="sender-name"
            value={name}
            placeholder="So the host knows who's asking"
            maxLength={30}
            className="mb-6"
            style={field}
            onChange={(event) => {
              setName(event.target.value);
              try { localStorage.setItem(NAME_KEY, event.target.value); } catch { /* private mode */ }
            }}
          />
          {name.trim() ? <NextHost hosts={board.hosts} sender={{ name: name.trim(), isAdmin }} onSaved={refresh} />
            : <p style={{ color: DIM }}>Add your name and we'll write the first message.</p>}
        </>
      )}
      {tab === 'replies' && <Replies hosts={board.hosts} mine={board.mine} tokens={tokens} onSaved={refresh} />}
    </>
  );
}

function CopyAndOpen({ host, text }: { host: BoardHost; text: string }) {
  const [failed, setFailed] = useState(false);
  return (
    <>
      <a
        href={instagram(host)} target="_blank" rel="noopener noreferrer" className={button} style={primary}
        onClick={() => { void navigator.clipboard?.writeText(text).then(() => setFailed(false), () => setFailed(true)); }}
      >
        Copy and open Instagram
      </a>
      {failed && <p role="alert" className="m-0 w-full text-sm" style={{ color: v3colors.cream }}>It did not copy. Copy the message by hand.</p>}
    </>
  );
}

function NextHost({ hosts, sender, onSaved }: { hosts: BoardHost[]; sender: { name: string; isAdmin: boolean }; onSaved: () => Promise<unknown> }) {
  const [passed, setPassed] = useState<string[]>([]);
  const [held, setHeld] = useState<string | null>(null);
  const [draft, setDraft] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  const claiming = useRef<string | null>(null);

  // Clubs with four or more mics first, then whoever is on soonest.
  const queue = useMemo(() => {
    const now = new Date();
    const soonest = (host: BoardHost) => Math.min(...host.mics.map((mic) => nightsOf(mic, now)[0]?.getTime() ?? Infinity));
    return hosts
      .filter((host) => !host.taken && !host.backup)
      .map((host) => ({ host, big: host.mics.length >= 4 ? host.mics.length : 0, soon: soonest(host) }))
      .sort((a, b) => b.big - a.big || (a.soon === b.soon ? 0 : a.soon - b.soon))
      .map((row) => row.host);
  }, [hosts]);
  const host = queue.find((row) => !passed.includes(row.id)) ?? null;
  const hostId = host?.id ?? null;

  useEffect(() => {
    if (!hostId || claiming.current === hostId) return;
    claiming.current = hostId;
    setDraft(null);
    claimHost(hostId).then(
      (ok) => (ok ? setHeld(hostId) : setPassed((ids) => [...ids, hostId])),
      (error) => { claiming.current = null; setProblem(messageOf(error)); },
    );
  }, [hostId]);

  if (!host) {
    return (
      <div>
        <h2 className="m-0 mb-2" style={{ ...V3_DISPLAY_STYLE, fontSize: 28, color: v3colors.cream }}>Every host is covered.</h2>
        <p className="m-0" style={{ color: DIM }}>Check My replies for anyone who wrote back.</p>
        {passed.length > 0 && <button type="button" className={`${button} mt-4`} style={outline} onClick={() => { claiming.current = null; setPassed([]); void onSaved(); }}>Go back to the ones I passed on</button>}
      </div>
    );
  }

  const text = draft ?? firstMessage(host, sender);
  const step = async (action: 'sent' | 'gone' | 'release') => {
    setBusy(true);
    setProblem(null);
    try {
      await saveCheck({ hostId: host.id, action });
      setPassed((ids) => [...ids, host.id]);
      if (action !== 'release') await onSaved();
    } catch (error) {
      setProblem(messageOf(error));
    } finally {
      setBusy(false);
    }
  };
  const ready = held === host.id;
  const venues = [...new Set(host.mics.map((mic) => mic.venue).filter(Boolean))].slice(0, 3).join(', ');

  return (
    <section>
      <h2 className="m-0" style={{ ...V3_DISPLAY_STYLE, fontSize: 30, color: v3colors.cream, overflowWrap: 'anywhere' }}>@{host.ig}</h2>
      <p className="mb-3 mt-1 text-[15px]" style={{ color: DIM }}>
        {host.mics.length} {host.mics.length === 1 ? 'mic' : 'mics'}{venues ? ` at ${venues}` : ''}
      </p>
      <textarea aria-label="Message" rows={9} value={text} onChange={(event) => setDraft(event.target.value)} style={field} />
      <div className="mt-3 flex flex-wrap gap-2.5">
        {ready ? <CopyAndOpen host={host} text={text} /> : <span className={button} style={outline}>Saving this one for you…</span>}
        <button type="button" className={button} style={outline} disabled={!ready || busy} onClick={() => step('sent')}>I sent it, next</button>
      </div>
      <div className="mt-2 flex gap-5">
        <button type="button" className="min-h-[44px] text-[15px] underline" style={{ color: DIM }} disabled={!ready || busy} onClick={() => step('release')}>Pass on this one</button>
        <button type="button" className="min-h-[44px] text-[15px] underline" style={{ color: DIM }} disabled={!ready || busy} onClick={() => step('gone')}>Account is gone</button>
      </div>
      {problem && <p role="alert" className="mt-2" style={{ color: v3colors.cream }}>{problem}</p>}
    </section>
  );
}

function Replies({ hosts, mine, tokens, onSaved }: { hosts: BoardHost[]; mine: MyCheck[]; tokens: Map<string, string>; onSaved: () => Promise<unknown> }) {
  const byId = useMemo(() => new Map(hosts.map((host) => [host.id, host])), [hosts]);
  // Waiting first, then answered but no follow-up, then finished.
  const rank = (check: MyCheck) => (!check.reply ? 1 : check.followup_at || check.reply === 'stop' ? 2 : 0);
  const rows = [...mine].sort((a, b) => rank(a) - rank(b));
  if (!rows.length) return <p style={{ color: DIM }}>Nobody yet. Hosts show up here once you send them a message.</p>;
  return <>{rows.map((check) => { const host = byId.get(check.host_id); return host ? <ReplyRow key={check.id} host={host} check={check} token={tokens.get(host.id)} onSaved={onSaved} /> : null; })}</>;
}

function ReplyRow({ host, check, token, onSaved }: { host: BoardHost; check: MyCheck; token?: string; onSaved: () => Promise<unknown> }) {
  const [reply, setReply] = useState<CheckReply | null>(check.reply);
  const [note, setNote] = useState(check.note ?? '');
  const [off, setOff] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState<string | null>(null);
  const [followUp, setFollowUp] = useState<string | null>(null);
  const nights = useMemo(
    () => host.mics.flatMap((mic) => nightsOf(mic).map((date) => ({ key: `${mic.id}|${toIsoDate(date)}`, date, mic })))
      .sort((a, b) => a.date.getTime() - b.date.getTime()),
    [host],
  );
  const asksNights = (reply === 'some' || reply === 'skip') && nights.length > 0;
  const text = followUp ?? followUpMessage(host, token);

  const run = async (job: () => Promise<{ nights_hidden?: number }>, done: (hidden: number) => string) => {
    setBusy(true);
    setStatus(null);
    try {
      const result = await job();
      setStatus(done(result.nights_hidden ?? 0));
      await onSaved();
    } catch (error) {
      setStatus(messageOf(error));
    } finally {
      setBusy(false);
    }
  };

  const save = () => run(
    () => saveCheck({
      hostId: host.id, action: 'reply', reply: reply!, note,
      off: asksNights ? off.map((key) => { const cut = key.lastIndexOf('|'); return { mic: key.slice(0, cut), date: key.slice(cut + 1) }; }) : [],
    }),
    (hidden) => (hidden ? `Saved. ${hidden} ${hidden === 1 ? 'night is' : 'nights are'} now marked off on Comediq.`
      : reply === 'on' || reply === 'some' ? 'Saved. Confirmed on Comediq.' : 'Saved. Adam will take a look.'),
  );

  return (
    <section className="py-5" style={{ borderTop: '1px solid rgba(255,255,255,0.18)' }}>
      <h2 className="m-0 text-[21px] font-bold" style={{ color: v3colors.cream, overflowWrap: 'anywhere' }}>
        <a href={instagram(host)} target="_blank" rel="noopener noreferrer" className="underline" style={{ color: v3colors.cream }}>@{host.ig}</a>
      </h2>
      <p className="mb-3 mt-1 text-sm" style={{ color: DIM }}>
        {host.mics.slice(0, 3).map(micLabel).join(', ')}{host.mics.length > 3 ? ` and ${host.mics.length - 3} more` : ''}
      </p>
      <div className="flex flex-wrap gap-2">
        {REPLIES.map(([value, label]) => (
          <button key={value} type="button" aria-pressed={reply === value} className="min-h-[44px] rounded-xl px-3.5 text-[15px] font-semibold"
            style={reply === value ? primary : outline}
            onClick={() => { setReply(value); setStatus(null); setOff(value === 'skip' ? nights.map((night) => night.key) : []); }}>
            {label}
          </button>
        ))}
      </div>

      {asksNights && (
        <fieldset className="m-0 mt-4 border-0 p-0">
          <legend className="mb-1 text-[15px] font-semibold" style={{ color: v3colors.cream }}>Which nights are off?</legend>
          <div className="max-h-[320px] overflow-y-auto">
            {nights.map((night) => (
              <label key={night.key} className="flex min-h-[44px] items-center gap-3 text-[15px]" style={{ color: v3colors.cream }}>
                <input type="checkbox" checked={off.includes(night.key)} style={{ width: 20, height: 20, accentColor: v3colors.royal }}
                  onChange={() => setOff((keys) => (keys.includes(night.key) ? keys.filter((key) => key !== night.key) : [...keys, night.key]))} />
                <span>{formatOccurrence(night.date, new Date(0))}: {micLabel(night.mic)}</span>
              </label>
            ))}
          </div>
        </fieldset>
      )}

      {reply && (
        <div className="mt-4">
          <label className="mb-1.5 block text-sm" htmlFor={`note-${check.id}`} style={{ color: DIM }}>Anything else they said (new time, new venue)</label>
          <input id={`note-${check.id}`} value={note} maxLength={1000} onChange={(event) => setNote(event.target.value)} style={{ ...field, padding: 11 }} />
          <button type="button" className={`${button} mt-3`} style={primary} disabled={busy || (reply === 'some' && nights.length > 0 && off.length === 0)} onClick={save}>
            {busy ? 'Saving…' : 'Save answer'}
          </button>
        </div>
      )}
      {status && <p role="status" className="mb-0 mt-3 text-[15px]" style={{ color: v3colors.cream }}>{status}</p>}

      {check.reply && check.reply !== 'stop' && check.reply !== 'over' && (
        <details className="mt-4" open={!check.followup_at}>
          <summary className="min-h-[36px] cursor-pointer text-[15px] font-semibold" style={{ color: v3colors.cream }}>
            {check.followup_at ? 'Thank you sent' : 'Now say thank you'}
          </summary>
          <textarea aria-label="Thank you message" rows={8} value={text} onChange={(event) => setFollowUp(event.target.value)} style={field} />
          <div className="mt-3 flex flex-wrap gap-2.5">
            <CopyAndOpen host={host} text={text} />
            <button type="button" className={button} style={outline} disabled={busy} onClick={() => run(() => saveCheck({ hostId: host.id, action: 'followup' }), () => 'Done with this one.')}>I sent it</button>
          </div>
        </details>
      )}
    </section>
  );
}
