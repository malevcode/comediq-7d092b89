/**
 * /fancy: an event-page style mic listing (2026-12-30).
 *
 * PREVIEW ONLY. Everything a visitor does is kept in their own browser
 * (localStorage). Nothing is sent, texted or written to Supabase.
 * See documentation.md, "Fancy listing".
 */
import { useEffect, useRef, useState, type FormEvent } from 'react';
import { Link, useParams } from 'react-router-dom';
import { Helmet } from 'react-helmet-async';
import { FANCY_LISTINGS, type FancyListing } from '@/config/fancyListings';
import './fancy.css';

type Post = { id: number; who: string; text: string; blast?: boolean; hearts: number; replies: string[] };
type Me = { status: 'going' | 'maybe' | 'no' | 'wait'; name: string; party: number; slot: number | null; answer: string; approved: boolean };
type State = {
  me: Me | null;
  posts: Post[];
  photos: string[];
  theme: FancyListing['theme'];
  font: 'display' | 'classic' | 'simple';
  lights: boolean;
  capacity: number;
  waitlist: boolean;
  allowMaybe: boolean;
  showGuests: boolean;
  showCount: boolean;
  approval: boolean;
  question: string;
  payHandle: string;
  password: string;
  poll: string[];
  votes: number[];
  title: string;
  description: string;
  start: string;
  link: string;
  music: string;
  rsvps: boolean;
  weekly: boolean;
  color: string;
  hostName: string;
};

const initial = (l: FancyListing): State => ({
  me: null,
  posts: [
    { id: 2, who: 'Host', text: 'Sample text blast: doors at 5:45, lineup goes up at 6.', blast: true, hearts: 0, replies: [] },
    { id: 1, who: 'Sample comic', text: 'updated their RSVP to Going', hearts: 0, replies: [] },
  ],
  photos: [],
  theme: l.theme,
  font: 'display',
  lights: true,
  capacity: l.capacity,
  waitlist: true,
  allowMaybe: false,
  showGuests: true,
  showCount: true,
  approval: false,
  question: '',
  payHandle: '',
  password: '',
  poll: [],
  votes: [],
  title: l.title,
  description: l.description,
  start: l.start,
  link: '',
  music: '',
  rsvps: true,
  weekly: false,
  color: '',
  hostName: '',
});

const clock = (d: Date) => d.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit', timeZone: 'America/New_York' });
const icsTime = (d: Date) => d.toISOString().replace(/[-:]|\.\d{3}/g, '');

/** Only real web links are ever turned into an href. */
const webLink = (v: string) => (/^https?:\/\//i.test(v.trim()) ? v.trim() : '');

function downloadCsv(name: string, rows: string[][]) {
  // Quote every cell and defuse spreadsheet formulas.
  const csv = rows.map((r) => r.map((c) => `"${c.replace(/^[=+\-@]/, "'$&").replace(/"/g, '""')}"`).join(',')).join('\r\n');
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([csv], { type: 'text/csv' }));
  a.download = name;
  a.click();
  URL.revokeObjectURL(a.href);
}

function downloadInvite(l: FancyListing) {
  const start = new Date(l.start);
  const ics = [
    'BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Comediq//Fancy//EN', 'BEGIN:VEVENT',
    `UID:${l.slug}@comediq.com`, `DTSTAMP:${icsTime(new Date())}`, `DTSTART:${icsTime(start)}`,
    `DTEND:${icsTime(new Date(start.getTime() + l.minutes * 60000))}`, `SUMMARY:${l.title}`,
    `LOCATION:${l.area.replace(',', '\\,')}`, 'BEGIN:VALARM', 'TRIGGER:-PT2H', 'ACTION:DISPLAY',
    `DESCRIPTION:${l.title}`, 'END:VALARM', 'END:VEVENT', 'END:VCALENDAR',
  ].join('\r\n');
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([ics], { type: 'text/calendar' }));
  a.download = `${l.slug}.ics`;
  a.click();
  URL.revokeObjectURL(a.href);
}

function FancyPage({ listing }: { listing: FancyListing }) {
  const key = `comediq.fancy.${listing.slug}`;
  const [s, setS] = useState<State>(() => {
    try {
      return { ...initial(listing), ...JSON.parse(localStorage.getItem(key) || '{}') };
    } catch {
      return initial(listing);
    }
  });
  useEffect(() => {
    try {
      localStorage.setItem(key, JSON.stringify(s));
    } catch {
      /* private mode or full storage: the page still works */
    }
  }, [key, s]);
  const set = (patch: Partial<State>) => setS((old) => ({ ...old, ...patch }));

  const [pick, setPick] = useState<Me['status']>('going');
  const [slot, setSlot] = useState<number | null>(null);
  const [draft, setDraft] = useState('');
  const [blast, setBlast] = useState('');
  const [host, setHost] = useState(false);
  const [more, setMore] = useState(false);
  const [notice, setNotice] = useState('');
  const [unlocked, setUnlocked] = useState(false);
  const [guess, setGuess] = useState('');
  const dialog = useRef<HTMLDialogElement>(null);

  const parsed = new Date(s.start);
  const start = Number.isNaN(parsed.getTime()) ? new Date(listing.start) : parsed;
  const current = { ...listing, title: s.title, start: start.toISOString() };
  const { me } = s;
  const inRoom = me?.status === 'going' && (!s.approval || me.approved);
  const going = listing.going + (inRoom ? me!.party : 0);
  const left = Math.max(0, s.capacity - going);
  // The sample comics fill the first numbers; the rest are open.
  const takenByOthers = (n: number) => n <= Math.min(listing.going, s.capacity);
  const canSee = !!me && me.status !== 'no';
  const slotTime = (n: number) => clock(new Date(start.getTime() + (n - 1) * listing.setMinutes * 60000));

  const openRsvp = (status: Me['status'], n: number | null = null) => {
    setPick(status);
    setSlot(n ?? me?.slot ?? null);
    dialog.current?.showModal();
  };

  const submit = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    const name = String(f.get('name') || '').trim();
    if (!name) return;
    const room = s.capacity - listing.going; // seats open to this visitor
    const party = Math.min(Number(f.get('party')) || 1, 5);
    let status = pick;
    if (status === 'going' && party > room) {
      if (!s.waitlist) return setNotice('This mic is full.');
      status = 'wait';
    }
    const verb = { going: 'RSVPed Going', maybe: 'RSVPed Maybe', no: "can't go", wait: 'joined the waitlist' }[status];
    set({
      me: { status, name, party, slot: status === 'going' ? slot : null, answer: String(f.get('answer') || ''), approved: false },
      posts: [{ id: Date.now(), who: name, text: verb, hearts: 0, replies: [] }, ...s.posts],
    });
    setNotice(status === 'wait' ? "You're on the waitlist." : status === 'going' && s.approval ? 'Sent. Waiting for the host to approve you.' : 'Saved.');
    dialog.current?.close();
  };

  const share = async () => {
    try {
      await navigator.clipboard.writeText(window.location.href);
      setNotice('Link copied.');
    } catch {
      setNotice(window.location.href);
    }
  };

  const post = (text: string, extra: Partial<Post> = {}) =>
    set({ posts: [{ id: Date.now(), who: me?.name || 'Host', text, hearts: 0, replies: [], ...extra }, ...s.posts] });
  const editPost = (id: number, patch: (p: Post) => Post) => set({ posts: s.posts.map((p) => (p.id === id ? patch(p) : p)) });

  const addPhoto = (file?: File) => {
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => setS((old) => ({ ...old, photos: [...old.photos, String(reader.result)].slice(-6) }));
    reader.readAsDataURL(file);
  };

  const check = (label: string, k: 'rsvps' | 'weekly' | 'lights' | 'waitlist' | 'allowMaybe' | 'showGuests' | 'showCount' | 'approval') => (
    <label className="fz-check">
      <input type="checkbox" checked={s[k]} onChange={(e) => set({ [k]: e.target.checked } as Partial<State>)} />
      {label}
    </label>
  );

  const shell = `fz fz-${s.theme} fz-font-${s.font}`;

  if (s.password && !unlocked && !host) {
    return (
      <div className={shell}>
        <div className="fz-wrap">
          <h1>{listing.title}</h1>
          <form className="fz-card" onSubmit={(e) => { e.preventDefault(); if (guess === s.password) setUnlocked(true); else setNotice('Wrong password.'); }}>
            <label>Password<input type="text" value={guess} onChange={(e) => setGuess(e.target.value)} /></label>
            <button className="fz-btn fz-primary">Open</button>
            <button type="button" className="fz-btn" onClick={() => setHost(true)}>I'm the host</button>
            <p role="status">{notice}</p>
          </form>
        </div>
      </div>
    );
  }

  return (
    <div className={shell} style={s.color ? { background: s.color } : undefined}>
      <Helmet>
        <title>{`${s.title} | Comediq`}</title>
        <meta name="robots" content="noindex, nofollow" />
      </Helmet>
      {s.lights && (
        <div className="fz-lights" aria-hidden="true">
          {Array.from({ length: 14 }, (_, i) => (
            <i key={i} style={{ left: `${(i * 37) % 100}%`, width: 14 + (i % 4) * 12, height: 14 + (i % 4) * 12, animationDuration: `${11 + (i % 5) * 3}s`, animationDelay: `-${i * 1.7}s` }} />
          ))}
        </div>
      )}
      <main className="fz-wrap">
        <div className="fz-bar">
          <Link to="/perform" style={{ fontWeight: 800 }}>Comediq</Link>
          <button className="fz-btn" aria-pressed={host} onClick={() => setHost(!host)}>{host ? 'Close host view' : 'Host view'}</button>
        </div>
        <p className="fz-note">Preview. Nothing you type here is sent anywhere.</p>

        <h1>{s.title}</h1>
        {listing.poster && <img className="fz-poster" src={listing.poster} alt={`Flyer for ${listing.title}`} />}

        <section>
          <h2>{start.toLocaleDateString('en-US', { weekday: 'long', month: 'short', day: 'numeric', timeZone: 'America/New_York' })}</h2>
          <p className="fz-soft">{clock(start)} to {clock(new Date(start.getTime() + listing.minutes * 60000))}</p>
          {s.weekly && <p className="fz-soft">Repeats every {start.toLocaleDateString('en-US', { weekday: 'long', timeZone: 'America/New_York' })}</p>}
        </section>

        <div className="fz-row">
          <button className="fz-btn" onClick={() => { downloadInvite(current); setNotice('Open the file to add it with a 2 hour reminder.'); }}>Remind me</button>
          <button className="fz-btn" onClick={share}>Copy link</button>
          <button className="fz-btn" aria-expanded={more} onClick={() => setMore(!more)}>More</button>
        </div>
        {more && (
          <div className="fz-card">
            <button className="fz-btn" onClick={() => downloadInvite(current)}>Add to calendar</button>
            <a className="fz-btn" href={`sms:?&body=${encodeURIComponent(`${listing.title} ${window.location.href}`)}`}>Invite by text</a>
            <a className="fz-btn" href={`mailto:?subject=${encodeURIComponent(listing.title)}&body=${encodeURIComponent(window.location.href)}`}>Invite by email</a>
            <a className="fz-btn" href={`https://maps.google.com/?q=${encodeURIComponent((inRoom && listing.address) || listing.area)}`} target="_blank" rel="noreferrer">Directions</a>
            <a className="fz-btn" href={`mailto:bookings@comediq.com?subject=${encodeURIComponent(`Report: ${listing.title}`)}`}>Report listing</a>
          </div>
        )}
        <p role="status" className="fz-note">{notice}</p>

        <section className="fz-card">
          <div><strong>Hosted by {s.hostName}</strong>
            <div className="fz-faces" style={{ marginTop: 8 }}>
              {Array.from({ length: listing.hosts }, (_, i) => <span key={i} className="fz-face" title={`Host ${i + 1}`}>👑</span>)}
            </div>
          </div>
          <div><strong>{listing.area}</strong><p className="fz-soft">{inRoom ? listing.address || 'Ask the host for the address.' : 'RSVP for full location'}</p></div>
          {s.showCount && <strong>{left > 0 ? `${left}/${s.capacity} spots left` : s.waitlist ? 'Full. Waitlist is open.' : 'Full'}</strong>}
          <p style={{ whiteSpace: 'pre-line' }}>{s.description}</p>
          {webLink(s.link) && <a className="fz-btn" href={webLink(s.link)} target="_blank" rel="noreferrer">Open link</a>}
          {webLink(s.music) && <a className="fz-btn" href={webLink(s.music)} target="_blank" rel="noreferrer">Play the music</a>}
          {s.payHandle && <a className="fz-btn" href={`https://venmo.com/u/${encodeURIComponent(s.payHandle.replace('@', ''))}`} target="_blank" rel="noreferrer">Chip in on Venmo</a>}
        </section>

        {s.poll.length > 0 && (
          <section className="fz-card">
            <h2>Which time works?</h2>
            {s.poll.map((option, i) => (
              <button key={i} className="fz-btn" onClick={() => { const votes = [...s.votes]; votes[i] = (votes[i] || 0) + 1; set({ votes }); }}>
                {option} · {s.votes[i] || 0}
              </button>
            ))}
          </section>
        )}

        {s.showGuests && (
          <section>
            <div className="fz-bar">
              <div><h2>Guest list</h2>{s.showCount && <p className="fz-soft">{going} Going</p>}</div>
            </div>
            <div className="fz-faces" style={{ marginTop: 8 }}>
              {Array.from({ length: listing.going }, (_, i) => <span key={i} className="fz-face">{canSee ? `C${i + 1}` : '?'}</span>)}
              {inRoom && <span className="fz-face" title={me!.name}>{me!.name.slice(0, 2).toUpperCase()}</span>}
            </div>
          </section>
        )}

        {s.rsvps && <div className="fz-row fz-rsvp">
          <button className={`fz-btn ${me?.status === 'going' ? 'is-on' : ''}`} onClick={() => openRsvp('going')}><span>❤️</span><span>{left === 0 && !inRoom && s.waitlist ? 'Waitlist' : 'Going'}</span></button>
          {s.allowMaybe && <button className={`fz-btn ${me?.status === 'maybe' ? 'is-on' : ''}`} onClick={() => openRsvp('maybe')}><span>🤔</span><span>Maybe</span></button>}
          <button className={`fz-btn ${me?.status === 'no' ? 'is-on' : ''}`} onClick={() => openRsvp('no')}><span>💔</span><span>Can't go</span></button>
        </div>}
        {me && <button className="fz-btn" onClick={() => { set({ me: null }); setNotice('RSVP removed.'); }}>Remove my RSVP</button>}

        {s.rsvps && <section className="fz-card">
          <h2>Pick your spot</h2>
          <p className="fz-soft">{listing.setMinutes} minutes each. Times are estimates.</p>
          <div className="fz-slots">
            {Array.from({ length: s.capacity }, (_, i) => i + 1).map((n) => (
              <button key={n} className={`fz-btn ${me?.slot === n ? 'is-on' : ''}`} disabled={takenByOthers(n)} onClick={() => openRsvp('going', n)}>
                <span>#{n}</span>
                <small>{me?.slot === n ? 'You' : takenByOthers(n) ? 'Taken' : slotTime(n)}</small>
              </button>
            ))}
          </div>
        </section>}

        {!canSee ? (
          <section className="fz-card fz-lock">
            <h2>🔒 Restricted access</h2>
            <p className="fz-soft">Only RSVP'd guests can see the activity and who's going.</p>
            <button className="fz-btn fz-primary" onClick={() => openRsvp('going')}>RSVP</button>
          </section>
        ) : (
          <>
            <section className="fz-card">
              <h2>Activity</h2>
              <form className="fz-row" onSubmit={(e) => { e.preventDefault(); if (draft.trim()) post(draft.trim()); setDraft(''); }}>
                <input type="text" aria-label="Write a comment" placeholder="Say something" value={draft} onChange={(e) => setDraft(e.target.value)} />
                <button className="fz-btn fz-primary">Post</button>
              </form>
              {s.posts.map((p) => (
                <div key={p.id} className="fz-post">
                  <p><strong>{p.who}</strong> {p.blast && '📣 '}{p.text}</p>
                  {p.replies.map((r, i) => <p key={i} className="fz-soft">↳ {r}</p>)}
                  <div className="fz-row">
                    <button className="fz-btn" onClick={() => editPost(p.id, (x) => ({ ...x, hearts: x.hearts + 1 }))}>❤️ {p.hearts}</button>
                    <button className="fz-btn" onClick={() => { const r = window.prompt('Reply'); if (r?.trim()) editPost(p.id, (x) => ({ ...x, replies: [...x.replies, r.trim()] })); }}>Reply</button>
                  </div>
                </div>
              ))}
            </section>
            <section className="fz-card">
              <h2>Photo album</h2>
              <div className="fz-grid3">{s.photos.map((src, i) => <img key={i} src={src} alt={`Upload ${i + 1}`} />)}</div>
              <label>Add a photo<input type="file" accept="image/*" onChange={(e) => addPhoto(e.target.files?.[0])} /></label>
            </section>
          </>
        )}

        {host && (
          <section className="fz-card">
            <h2>Host view</h2>
            <label>Title<input type="text" value={s.title} onChange={(e) => set({ title: e.target.value })} /></label>
            <label>Start (year-month-day T time)<input type="text" value={s.start} onChange={(e) => set({ start: e.target.value })} /></label>
            <label>Description<textarea rows={4} value={s.description} onChange={(e) => set({ description: e.target.value })} /></label>
            <label>Host name shown<input type="text" value={s.hostName} onChange={(e) => set({ hostName: e.target.value })} /></label>
            <label>Link<input type="text" placeholder="https://" value={s.link} onChange={(e) => set({ link: e.target.value })} /></label>
            <label>Music link<input type="text" placeholder="https://" value={s.music} onChange={(e) => set({ music: e.target.value })} /></label>
            <label>Custom background color<input type="color" value={s.color || '#4a0f0d'} onChange={(e) => set({ color: e.target.value })} /></label>
            {check('RSVPs on', 'rsvps')}
            {check('Repeats weekly', 'weekly')}
            <label>Send a text blast<textarea value={blast} onChange={(e) => setBlast(e.target.value)} /></label>
            <button className="fz-btn" onClick={() => { if (!blast.trim()) return; post(blast.trim(), { who: 'Host', blast: true }); setBlast(''); setNotice('Posted to the page. No texts are sent in the preview.'); }}>Send blast</button>
            <label>Theme<select value={s.theme} onChange={(e) => set({ theme: e.target.value as State['theme'], color: '' })}>
              <option value="oxblood">Oxblood</option><option value="royal">Comediq blue</option><option value="midnight">Midnight</option><option value="cream">Cream</option>
            </select></label>
            <label>Title font<select value={s.font} onChange={(e) => set({ font: e.target.value as State['font'] })}>
              <option value="display">Display</option><option value="classic">Classic</option><option value="simple">Simple</option>
            </select></label>
            {check('Lights effect', 'lights')}
            <label>Spots<input type="number" min={1} max={60} value={s.capacity} onChange={(e) => set({ capacity: Math.min(60, Math.max(1, Number(e.target.value) || 1)) })} /></label>
            {check('Waitlist when full', 'waitlist')}
            {check('Allow Maybe', 'allowMaybe')}
            {check('Show guest list', 'showGuests')}
            {check('Show spot and guest counts', 'showCount')}
            {check('Approve each guest', 'approval')}
            <label>Question for guests<input type="text" value={s.question} onChange={(e) => set({ question: e.target.value })} placeholder="Your Instagram?" /></label>
            <label>Venmo handle for chip-ins<input type="text" value={s.payHandle} onChange={(e) => set({ payHandle: e.target.value })} /></label>
            <label>Page password<input type="text" value={s.password} onChange={(e) => set({ password: e.target.value })} /></label>
            <label>Time poll, one option per line<textarea value={s.poll.join('\n')} onChange={(e) => set({ poll: e.target.value ? e.target.value.split('\n') : [], votes: [] })} /></label>
            <button className="fz-btn" onClick={share}>Copy co-host link</button>
            <button className="fz-btn" onClick={() => downloadCsv(`${listing.slug}-guests.csv`, [['name', 'rsvp', 'spot', 'attendees', 'answer'], ...(me ? [[me.name, me.status, String(me.slot ?? ''), String(me.party), me.answer]] : [])])}>Export guest list</button>
            {me && (
              <div className="fz-post">
                <p><strong>{me.name}</strong> · {me.status}{me.slot ? ` · #${me.slot}` : ''}{me.answer ? ` · ${me.answer}` : ''}</p>
                <div className="fz-row">
                  {s.approval && !me.approved && <button className="fz-btn" onClick={() => set({ me: { ...me, approved: true } })}>Approve</button>}
                  <button className="fz-btn" onClick={() => set({ me: null })}>Remove guest</button>
                </div>
              </div>
            )}
            <button className="fz-btn" onClick={() => { setS(initial(listing)); setNotice('Preview reset.'); }}>Reset preview</button>
          </section>
        )}

        <Link className="fz-btn" to="/perform">Explore more mics</Link>
      </main>

      <dialog ref={dialog} aria-label={`RSVP to ${listing.title}`}>
        <form onSubmit={submit} key={`${pick}-${slot}`}>
          <h2>RSVP to {listing.title}</h2>
          <label>Your name<input type="text" name="name" required maxLength={40} defaultValue={me?.name} /></label>
          <label>Phone number<input type="tel" name="phone" autoComplete="tel" /></label>
          <p className="fz-soft">For event updates. The preview does not keep it.</p>
          {pick === 'going' && <label>Attendees<input type="number" name="party" min={1} max={5} defaultValue={me?.party || 1} /></label>}
          {s.question && <label>{s.question}<input type="text" name="answer" defaultValue={me?.answer} /></label>}
          {pick === 'going' && slot && <p>Your spot: #{slot}, about {slotTime(slot)}</p>}
          <div className="fz-row">
            <button type="button" className="fz-btn" onClick={() => dialog.current?.close()}>Cancel</button>
            <button className="fz-btn fz-primary">Continue</button>
          </div>
        </form>
      </dialog>
    </div>
  );
}

export default function Fancy() {
  const { slug } = useParams();
  const listing = slug ? FANCY_LISTINGS.find((l) => l.slug === slug) : FANCY_LISTINGS[0];
  if (!listing) return <p className="p-8 text-center">No fancy listing here yet. <Link to="/perform">See all mics</Link></p>;
  return <FancyPage key={listing.slug} listing={listing} />;
}
