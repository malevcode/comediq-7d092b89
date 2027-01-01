/**
 * /fancy: an event-page style listing (2026-12-30).
 *
 * PREVIEW ONLY. Everything a visitor does is kept in their own browser
 * (localStorage). Nothing is sent, texted or written to Supabase. The one
 * real thing is a host's own payment links, if they type a handle in.
 * See documentation.md, "Fancy listing".
 */
import { useEffect, useState, type FormEvent } from 'react';
import { Link, useParams } from 'react-router-dom';
import { Helmet } from 'react-helmet-async';
import { Calendar, Camera, Compass, Crown, Globe, Home, ImagePlus, Instagram, Link as LinkIcon, Megaphone, MessageCircle, MoreHorizontal, Music, Pencil, PlusSquare, Send, Settings as Gear, Share, Share2, User, UserPlus, Users, Lock, MapPin } from 'lucide-react';
import { FANCY_LISTINGS, type EffectName, type FancyListing, type ThemeName } from '@/config/fancyListings';
import { Sheet } from './fancy/Sheet';
import { Settings, type Panel } from './fancy/Settings';
import {
  EMOJI, FONTS, LABEL, clock, dayLabel, download, downloadInvite, fromInput, initial, money, payLinks, shrink, spotifyEmbed, toCsv, toInput, webLink,
  type Post, type State, type Status,
} from './fancy/state';
import './fancy.css';

type Open = '' | 'rsvp' | 'share' | 'guests' | 'more' | 'blast' | 'invite' | 'settings' | 'theme' | 'effect' | 'mutuals';
const REACTIONS = ['❤️', '😂', '🔥', '👏', '🎤'];
const SECTION_PRESETS = ['Link', 'Registry', 'Dress code', 'Food situation', 'Parking'];
const THEMES: Array<[ThemeName, string]> = [['oxblood', 'Oxblood'], ['royal', 'Comediq blue'], ['midnight', 'Midnight'], ['cream', 'Cream'], ['clouds', 'Clouds']];
const EFFECTS: Array<[EffectName, string]> = [['none', 'None'], ['lights', 'Lights'], ['fireflies', 'Fireflies'], ['confetti', 'Confetti'], ['snow', 'Snow']];

function FancyPage({ listing }: { listing: FancyListing }) {
  const key = `comediq.fancy.v3.${listing.slug}`;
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

  const [open, setOpen] = useState<Open>('');
  const [panel, setPanel] = useState<Panel>('');
  const [host, setHost] = useState(false);
  const [editing, setEditing] = useState(false);
  const [notice, setNotice] = useState('');
  const [pick, setPick] = useState<Status>('going');
  const [slot, setSlot] = useState<number | null>(null);
  const [party, setParty] = useState(1);
  const [amount, setAmount] = useState(0);
  const [draft, setDraft] = useState('');
  const [blast, setBlast] = useState('');
  const [audienceTo, setAudienceTo] = useState('Everyone');
  const [replyTo, setReplyTo] = useState<number | null>(null);
  const [reply, setReply] = useState('');
  const [tab, setTab] = useState<Status>('going');
  const [unlocked, setUnlocked] = useState(false);
  const [guess, setGuess] = useState('');

  const { me } = s;
  const parsed = new Date(s.start);
  const start = Number.isNaN(parsed.getTime()) ? new Date(listing.start) : parsed;
  const counted = me?.status === 'going' && (!s.approval || me.approved);
  const mine = (status: Status) => (me?.status === status ? me.party : 0);
  const going = listing.going + (counted ? me!.party : 0);
  const counts: Record<Status, number> = { going, maybe: listing.maybe + mine('maybe'), interested: listing.interested + mine('interested'), no: mine('no'), wait: mine('wait') };
  const left = s.capacity ? Math.max(0, s.capacity - going) : Infinity;
  const canSee = !!me && me.status !== 'no';
  const showAddress = !s.hideLocation || counted || host;
  const location = showAddress ? s.address || s.area : s.area;
  const past = start.getTime() + (s.minutes || 180) * 60000 < Date.now();
  const time = (d: Date) => clock(d).replace(/\s/g, '').toLowerCase();
  const closed = s.cancelled || !s.rsvps || (!!s.deadline && new Date(s.deadline).getTime() < Date.now());
  const emoji = EMOJI[s.emoji] || EMOJI.thumbs;
  const url = window.location.href.split('#')[0];
  const font = FONTS.find((f) => f.id === s.font) || FONTS[0];
  const lineup = listing.setMinutes > 0 && s.capacity > 0 && s.rsvps;
  const taken = (n: number) => n <= Math.min(listing.going, s.capacity);
  const slotTime = (n: number) => clock(new Date(start.getTime() + (n - 1) * listing.setMinutes * 60000));

  const close = () => setOpen('');
  const openSettings = (p: Panel = '') => { setPanel(p); setOpen('settings'); };
  const openRsvp = (status: Status, n: number | null = null) => {
    if (closed) return setNotice(s.cancelled ? 'This event was cancelled.' : 'RSVPs are closed.');
    setPick(status);
    setSlot(n ?? me?.slot ?? null);
    setParty(me?.party || 1);
    setAmount(s.cost);
    setOpen('rsvp');
  };

  const copy = async (text = url, done = 'Link copied.') => {
    try {
      await navigator.clipboard.writeText(text);
      setNotice(done);
    } catch {
      setNotice(text);
    }
  };
  const nativeShare = async () => {
    if (!navigator.share) return copy();
    try { await navigator.share({ title: s.title, url }); } catch { /* the person closed the share menu */ }
  };

  const newPost = (who: string, text: string, extra: Partial<Post> = {}): Post => ({ id: Date.now(), who, text, reactions: {}, replies: [], ...extra });
  const editPost = (id: number, patch: (p: Post) => Post) => set({ posts: s.posts.map((p) => (p.id === id ? patch(p) : p)) });
  const addPhoto = (file?: File) => file && shrink(file, (src) => setS((old) => ({ ...old, photos: [...old.photos, src].slice(-6) })));

  const submit = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    const name = String(f.get('name') || '').trim();
    if (!name) return;
    const size = pick === 'going' ? party : 1;
    let status = pick;
    if (status === 'going' && s.capacity && size > s.capacity - listing.going) {
      if (!s.waitlist) { close(); return setNotice('This one is full.'); }
      status = 'wait';
    }
    const paid = status === 'going' && f.get('paid') ? (s.costMode === 'fixed' ? money(s.cost * size) : money(amount)) : '';
    const verb = { going: 'RSVPed Going', maybe: 'RSVPed Maybe', interested: 'is Interested', no: "can't go", wait: 'joined the waitlist' }[status];
    set({
      me: {
        status, name, party: size, plusNames: String(f.get('plus') || ''), slot: status === 'going' ? slot : null,
        answers: Object.fromEntries(s.questions.map((q) => [q.id, String(f.get(`q${q.id}`) || '')])), approved: false, paid,
      },
      posts: [newPost(name, verb), ...s.posts],
    });
    setNotice(status === 'wait' ? "You're on the waitlist." : status === 'going' && s.approval ? 'Sent. Waiting for the host to approve you.' : 'Saved.');
    close();
  };

  const exportGuests = () =>
    download(`${listing.slug}-guests.csv`, 'text/csv', toCsv([
      ['name', 'rsvp', 'spot', 'attendees', 'plus one names', 'marked paid', ...s.questions.map((q) => q.text)],
      ...(me ? [[me.name, LABEL[me.status], String(me.slot ?? ''), String(me.party), me.plusNames, me.paid, ...s.questions.map((q) => me.answers[q.id] || '')]] : []),
    ]));

  const duplicate = () => {
    const next = new Date(start.getTime() + 7 * 86400000).toISOString();
    setS({ ...s, me: null, posts: [], photos: [], cancelled: false, start: next, deadline: '' });
    setNotice('Duplicated: same page, one week later, empty guest list.');
    close();
  };

  const rootStyle = { ...(s.color ? { background: s.color } : {}), ['--title' as string]: font.family };
  const shell = `fz fz-${s.theme}`;

  if (s.password && !unlocked && !host) {
    return (
      <div className={shell} style={rootStyle}>
        <div className="fz-wrap">
          <h1>{s.title}</h1>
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

  const poster = (
    <div className="fz-posterbox">
      {s.poster && <img className="fz-poster" src={s.poster} alt={`Flyer for ${s.title}`} fetchPriority="high" />}
      {editing && (
        <label className="fz-icon fz-pencil" aria-label="Change the flyer">
          <Pencil size={20} />
          <input type="file" accept="image/*" className="sr-only" onChange={(e) => e.target.files?.[0] && shrink(e.target.files[0], (p) => set({ poster: p }))} />
        </label>
      )}
    </div>
  );

  return (
    <div className={shell} style={rootStyle}>
      <Helmet>
        <title>{`${s.title} | Comediq`}</title>
        <meta name="robots" content="noindex, nofollow" />
        {font.google && <link rel="stylesheet" href={`https://fonts.googleapis.com/css2?family=${font.google}&display=swap`} />}
      </Helmet>
      {s.effect !== 'none' && (
        <div className={`fz-effect fz-effect-${s.effect}`} aria-hidden="true">
          {Array.from({ length: 16 }, (_, i) => (
            <i key={i} style={{ left: `${(i * 37) % 100}%`, top: `${(i * 53) % 100}%`, animationDuration: `${7 + (i % 5) * 3}s`, animationDelay: `-${i * 1.7}s` }} />
          ))}
        </div>
      )}

      <nav className="fz-rail" aria-label="Comediq">
        <Link to="/" aria-label="Comediq home"><img src="/comediq_white.png" alt="" width={32} height={32} /></Link>
        <div>
          <Link to="/" aria-label="Home"><Home size={20} /></Link>
          <Link to="/perform" aria-label="Explore mics"><Globe size={20} /></Link>
          <Link to="/add-mic" aria-label="Create a listing"><PlusSquare size={20} /></Link>
          <Link to="/classic/saved" aria-label="Saved mics"><Calendar size={20} /></Link>
        </div>
        <Link to="/profile" aria-label="Profile"><User size={20} /></Link>
      </nav>
      <header className="fz-top">
        <Link className="fz-brand" to="/"><img src="/comediq_white.png" alt="" width={32} height={32} />Comediq</Link>
        {editing ? (
          <button className="fz-pill fz-solid" onClick={() => setEditing(false)}>Done</button>
        ) : (
          <>
            <button className={`fz-pill ${host ? 'is-on' : ''}`} aria-pressed={host} onClick={() => setHost(!host)}><Crown size={16} /><span>Host view</span></button>
            <Link className="fz-pill fz-solid" to="/auth">Login</Link>
          </>
        )}
      </header>

      <main className={editing ? 'fz-wrap' : 'fz-page'}>
        {editing ? (
          <>
            <section className="fz-card">
              <textarea className="fz-titleedit" aria-label="Event title" rows={2} value={s.title} onChange={(e) => set({ title: e.target.value })} />
              <div className="fz-scroll">
                {FONTS.map((f) => (
                  <button key={f.id} className={`fz-btn ${s.font === f.id ? 'is-on' : ''}`} onClick={() => set({ font: f.id })}>{f.label}</button>
                ))}
              </div>
            </section>
            {poster}
            <section className="fz-card">
              <label>Starts<input type="datetime-local" value={toInput(s.start)} onChange={(e) => set({ start: fromInput(e.target.value) || s.start })} /></label>
              <label>Length in minutes<input type="number" min={0} value={s.minutes || ''} onChange={(e) => set({ minutes: Number(e.target.value) || 0 })} /></label>
              <label>Neighborhood or city<input type="text" value={s.area} onChange={(e) => set({ area: e.target.value })} /></label>
              <label>Full address<input type="text" value={s.address} onChange={(e) => set({ address: e.target.value })} /></label>
              <button className="fz-btn" onClick={() => openSettings('hosts')}>Edit hosts</button>
              <button className="fz-btn" onClick={() => openSettings('cost')}>Cost per person</button>
              <label>RSVP deadline<input type="datetime-local" value={s.deadline ? toInput(s.deadline) : ''} onChange={(e) => set({ deadline: e.target.value ? fromInput(e.target.value) : '' })} /></label>
              <label>Music (Spotify link)<input type="text" value={s.music} placeholder="https://open.spotify.com/" onChange={(e) => set({ music: e.target.value })} /></label>
            </section>
            <div className="fz-scroll">
              {SECTION_PRESETS.map((label) => (
                <button key={label} className="fz-btn" onClick={() => set({ sections: [...s.sections, { id: Date.now(), label, text: '' }] })}>+ {label}</button>
              ))}
            </div>
            <label>Description<textarea rows={6} value={s.description} onChange={(e) => set({ description: e.target.value })} /></label>
            {s.sections.map((x) => {
              const edit = (patch: Partial<typeof x>) => set({ sections: s.sections.map((y) => (y.id === x.id ? { ...y, ...patch } : y)) });
              return (
                <section key={x.id} className="fz-card">
                  <label>Section name<input type="text" value={x.label} onChange={(e) => edit({ label: e.target.value })} /></label>
                  <label>Details or link<textarea rows={2} value={x.text} onChange={(e) => edit({ text: e.target.value })} /></label>
                  <button className="fz-btn" onClick={() => set({ sections: s.sections.filter((y) => y.id !== x.id) })}>Remove section</button>
                </section>
              );
            })}
            <button className="fz-btn" onClick={() => set({ sections: [...s.sections, { id: Date.now(), label: 'New section', text: '' }] })}>More to say? + New section</button>
            <section className="fz-card">
              <label>Who can find this event?<select value={s.audience} onChange={(e) => set({ audience: e.target.value as State['audience'] })}>
                <option value="public">Public</option><option value="link">Anyone with the link</option><option value="private">Private, invite only</option>
              </select></label>
              <label>RSVP buttons<select value={s.emoji} onChange={(e) => set({ emoji: e.target.value as State['emoji'] })}>
                <option value="thumbs">👍 Emojis</option><option value="hearts">❤️ Hearts</option><option value="party">🎉 Party</option><option value="plain">✓ Plain</option>
              </select></label>
              <p className="fz-preview">{emoji.going} RSVP{s.allowInterested ? '  |  ☆ Interested' : ''}</p>
            </section>
            <p className="fz-soft">Quick actions for hosts</p>
            <div className="fz-row">
              <button className="fz-btn" onClick={() => openSettings('questions')}>Collect info</button>
              <button className="fz-btn" onClick={() => openSettings('reminders')}>Reminders</button>
            </div>
          </>
        ) : (
          <>
            <div className="fz-head">
              {s.audience === 'public' && <p className="fz-tag"><Globe size={16} />Public Event</p>}
              {s.cancelled && <p className="fz-tag">This event is cancelled</p>}
              <h1>{s.title}</h1>
            </div>

            <div className="fz-side">
              {poster}
              {!me && s.rsvps && !s.cancelled && (
                <div className="fz-rsvp">
                  <button onClick={() => openRsvp('going')}><span>{emoji.going}</span>{left === 0 && s.waitlist ? 'Waitlist' : 'Going'}</button>
                  {s.allowMaybe && <button onClick={() => openRsvp('maybe')}><span>{emoji.maybe}</span>Maybe</button>}
                  <button onClick={() => openRsvp('no')}><span>{emoji.no}</span>Can't go</button>
                </div>
              )}
              <p role="status" className="fz-note">{notice}</p>
            </div>

            <div className="fz-info">
              <div>
                <p className="fz-date">{dayLabel(start)}, {start.toLocaleDateString('en-US', { year: 'numeric', timeZone: 'America/New_York' })}</p>
                <p className="fz-time">{time(start)}</p>
                {s.weekly && <p className="fz-soft">Repeats every {start.toLocaleDateString('en-US', { weekday: 'long', timeZone: 'America/New_York' })}</p>}
                {s.deadline && <p className="fz-soft">RSVP by {dayLabel(new Date(s.deadline))}, {clock(new Date(s.deadline))}</p>}
                <button className="fz-round" aria-label="More" onClick={() => setOpen('more')}><MoreHorizontal size={18} /></button>
              </div>

              <div className="fz-facts">
                <div>
                  <p className="fz-fact"><Crown size={16} />Hosted by {s.hostName}</p>
                  <div className="fz-faces fz-hosts">
                    {s.hostList.map((h, i) => <span key={i} className="fz-face" title={h}><i><Crown size={10} /></i></span>)}
                  </div>
                </div>
                <div className="fz-fact">
                  {showAddress ? <MapPin size={16} /> : <Lock size={16} />}
                  <div>
                    <a href={`https://maps.google.com/?q=${encodeURIComponent(location)}`} target="_blank" rel="noreferrer"><strong>{location}</strong></a>
                    {!showAddress && <button className="fz-link" onClick={() => openRsvp('going')}>RSVP for full location</button>}
                  </div>
                </div>
                {s.showCount && s.capacity > 0 && <p className="fz-fact"><Users size={16} />{left > 0 ? `${left}/${s.capacity} spots left` : s.waitlist ? 'Full. Waitlist is open.' : 'Full'}</p>}
                {s.costMode !== 'off' && <p className="fz-fact">{s.costMode === 'fixed' ? `${money(s.cost)} per person` : `Pay what you can${s.cost ? `, suggested ${money(s.cost)}` : ''}`}</p>}
              </div>

              {listing.links?.map((l) => <Link key={l.href} className="fz-btn fz-wide" to={l.href}>{l.label}</Link>)}
              <p style={{ whiteSpace: 'pre-line' }}>{s.description}</p>
              {s.sections.map((x) => (
                <div key={x.id}>
                  <strong>{x.label}</strong>
                  {webLink(x.text) ? <a className="fz-btn" href={webLink(x.text)} target="_blank" rel="noreferrer">Open link</a> : <p style={{ whiteSpace: 'pre-line' }}>{x.text}</p>}
                </div>
              ))}
              {spotifyEmbed(s.music) ? (
                <iframe title="Music for this event" src={spotifyEmbed(s.music)} width="100%" height="80" loading="lazy" allow="encrypted-media" style={{ border: 0, borderRadius: 12 }} />
              ) : webLink(s.music) && <a className="fz-btn" href={webLink(s.music)} target="_blank" rel="noreferrer"><Music size={18} />Play the music</a>}

              {s.showGuests && (
                <section>
                  <div className="fz-bar">
                    <div>
                      <h2>Guest List</h2>
                      {s.showCount && <p className="fz-soft">{going} {past ? 'Went' : 'Going'}{counts.interested ? ` · ${counts.interested} Interested` : ''}{counts.maybe ? ` · ${counts.maybe} Maybe` : ''}</p>}
                    </div>
                    <button className="fz-pill" onClick={() => (canSee || host ? setOpen('guests') : openRsvp('going'))}>View all</button>
                  </div>
                  {listing.mutuals > 0 && <button className="fz-tag" onClick={() => setOpen('mutuals')}><Users size={16} />{listing.mutuals} Mutuals</button>}
                  <div className="fz-faces">
                    {counted && <span className="fz-face" title={me!.name}>{me!.name.slice(0, 2).toUpperCase()}</span>}
                    {Array.from({ length: Math.min(counted ? 5 : 6, listing.going) }, (_, i) => <span key={i} className="fz-face" />)}
                    {going > 6 && <span className="fz-face fz-more">+{going - 6}</span>}
                  </div>
                </section>
              )}

              {me && (
                <section>
                  <h2>Your RSVP</h2>
                <div className="fz-card fz-mine">
                  <button className="fz-emoji" aria-label="Edit your RSVP" onClick={() => openRsvp(me.status === 'wait' ? 'going' : me.status)}>
                    {me.status === 'interested' ? '☆' : me.status === 'wait' ? '⏳' : emoji[me.status]}<Pencil size={14} />
                  </button>
                  <div>
                    <strong>{LABEL[me.status]}{s.approval && me.status === 'going' && !me.approved ? ' (pending)' : ''}</strong>
                    <p className="fz-soft">{me.paid ? `Marked paid ${me.paid}` : 'Edit your RSVP'}</p>
                  </div>
                  <button className="fz-icon" aria-label="Comment" onClick={() => document.getElementById('fz-comment')?.focus()}><MessageCircle size={20} /></button>
                  <button className="fz-icon" aria-label="Send to a friend" onClick={() => setOpen('share')}><Send size={20} /></button>
                </div>
                <button className="fz-btn fz-wide" onClick={() => { set({ me: null }); setNotice('RSVP removed.'); }}>Remove my RSVP</button>
                </section>
              )}

              {!canSee && !host ? (
                <div className="fz-gate">
                  <div className="fz-blur" aria-hidden="true">
                    {Array.from({ length: 5 }, (_, i) => <p key={i}><span className="fz-face" /><span className="fz-line" /></p>)}
                  </div>
                  <section className="fz-lock">
                    <Lock size={40} />
                    <h2>Restricted Access</h2>
                    <p>RSVP to view event details and activity</p>
                    <button onClick={() => openRsvp('going')}>RSVP</button>
                  </section>
                </div>
              ) : (
                <>
                {s.album && (
                  <section id="album">
                    <div className="fz-bar">
                      <h2>Photo Album</h2>
                      <button className="fz-btn" onClick={() => copy(`${url}#album`, 'Album link copied.')}><LinkIcon size={18} />Share album</button>
                    </div>
                    {(s.guestUploads || host) && (
                      <div className="fz-row">
                        <label className="fz-btn fz-tile"><Camera size={24} />Capture<input type="file" accept="image/*" capture="environment" className="sr-only" onChange={(e) => addPhoto(e.target.files?.[0])} /></label>
                        <label className="fz-btn fz-tile"><ImagePlus size={24} />Upload<input type="file" accept="image/*" className="sr-only" onChange={(e) => addPhoto(e.target.files?.[0])} /></label>
                      </div>
                    )}
                    <div className="fz-grid3">{s.photos.map((src, i) => <img key={i} src={src} alt={`Upload ${i + 1}`} />)}</div>
                  </section>
                )}
                <section className="fz-card">
                  <h2>Activity</h2>
                  <p className="fz-soft">{s.posts.length} updates</p>
                  <form className="fz-row" onSubmit={(e) => { e.preventDefault(); if (draft.trim()) set({ posts: [newPost(me?.name || 'Host', draft.trim()), ...s.posts] }); setDraft(''); }}>
                    <input id="fz-comment" type="text" aria-label="Write a comment" placeholder="Say something" value={draft} onChange={(e) => setDraft(e.target.value)} />
                    <button className="fz-btn fz-primary"><MessageCircle size={18} />Comment</button>
                  </form>
                  {s.posts.map((p) => (
                    <div key={p.id} className="fz-post">
                      <p>
                        <strong>{p.who}</strong> {p.blast && '📣 '}{p.text}
                        {s.showTimes && <span className="fz-soft"> · {p.id > 1e12 ? clock(new Date(p.id)) : '1d'}</span>}
                      </p>
                      {p.replies.map((r, i) => <p key={i} className="fz-soft">↳ {r}</p>)}
                      <div className="fz-reacts">
                        {REACTIONS.map((r) => (
                          <button key={r} className="fz-btn" aria-label={`React ${r}`} onClick={() => editPost(p.id, (x) => ({ ...x, reactions: { ...x.reactions, [r]: x.reactions[r] ? 0 : 1 } }))}>
                            {r}{p.reactions[r] ? ` ${p.reactions[r]}` : ''}
                          </button>
                        ))}
                        <button className="fz-btn" onClick={() => { setReplyTo(replyTo === p.id ? null : p.id); setReply(''); }}>Reply</button>
                      </div>
                      {replyTo === p.id && (
                        <form className="fz-row" onSubmit={(e) => { e.preventDefault(); if (reply.trim()) editPost(p.id, (x) => ({ ...x, replies: [...x.replies, reply.trim()] })); setReplyTo(null); }}>
                          <input type="text" aria-label="Your reply" autoFocus value={reply} onChange={(e) => setReply(e.target.value)} />
                          <button className="fz-btn fz-primary">Send</button>
                        </form>
                      )}
                    </div>
                  ))}
                </section>
                </>
              )}
            </div>

            <footer className="fz-foot">
              <div>
                <Link className="fz-pill" to="/perform">Explore events</Link>
                <Link className="fz-pill fz-solid" to="/add-mic">Create a free event</Link>
              </div>
              <Link to="/support">Help</Link>
              <p className="fz-soft">Preview page: RSVPs stay on this device and the host is not told.</p>
            </footer>
          </>
        )}
      </main>

      <div className="fz-dock">
        {editing ? (
          <nav className="fz-hostbar" aria-label="Edit tools">
            <button onClick={() => setOpen('theme')}><span className={`fz-swatch fz-${s.theme}`} />Theme</button>
            <button onClick={() => setOpen('effect')}><span className="fz-swatch fz-midnight" aria-hidden="true">✦</span>Effect</button>
            <button onClick={() => openSettings()}><Gear size={22} />Settings</button>
          </nav>
        ) : host ? (
          <nav className="fz-hostbar" aria-label="Host tools">
            <button onClick={() => { setEditing(true); window.scrollTo(0, 0); }}><Pencil size={22} />Edit</button>
            <button onClick={() => setOpen('blast')}><Megaphone size={22} />Text Blast</button>
            <button className="fz-center" onClick={() => setOpen('guests')}><strong>{going}</strong>Going</button>
            <button onClick={() => setOpen('invite')}><UserPlus size={22} />Invite</button>
            <button onClick={() => setOpen('more')}><MoreHorizontal size={22} />More</button>
          </nav>
        ) : !me && s.rsvps && !s.cancelled ? (
          <div className="fz-rsvpbar">
            <button onClick={() => openRsvp('going')}>{emoji.going} RSVP</button>
            {s.allowInterested && <button onClick={() => openRsvp('interested')}>☆ Interested</button>}
          </div>
        ) : null}
        <nav className="fz-tabs" aria-label="Comediq">
          <Link to="/" aria-label="Home"><Home size={24} /></Link>
          <Link to="/add-mic" aria-label="Create a listing"><PlusSquare size={24} /></Link>
          <Link to="/perform" aria-label="Explore mics"><Globe size={24} /></Link>
          <Link to="/profile" aria-label="Profile"><User size={24} /></Link>
        </nav>
      </div>

      {open === 'rsvp' && (
        <Sheet title={`RSVP to ${s.title}`} onClose={close}>
          <form onSubmit={submit}>
            <div className="fz-row">
              {(['going', 'maybe', 'interested', 'no'] as Status[])
                .filter((x) => (x !== 'maybe' || s.allowMaybe) && (x !== 'interested' || s.allowInterested))
                .map((x) => <button type="button" key={x} className={`fz-btn ${pick === x ? 'is-on' : ''}`} aria-pressed={pick === x} onClick={() => setPick(x)}>{LABEL[x]}</button>)}
            </div>
            <label>Your name<input type="text" name="name" required maxLength={40} defaultValue={me?.name} /></label>
            <label>Phone number<input type="tel" name="phone" autoComplete="tel" /></label>
            <p className="fz-soft">For event updates. The preview does not keep it.</p>
            {pick === 'going' && s.plusMax > 0 && (
              <label>Attendees<input type="number" min={1} max={s.plusMax + 1} value={party} onChange={(e) => setParty(Math.min(s.plusMax + 1, Math.max(1, Number(e.target.value) || 1)))} /></label>
            )}
            {pick === 'going' && party > 1 && <label>Plus one names<input type="text" name="plus" required={s.plusNamesRequired} defaultValue={me?.plusNames} /></label>}
            {s.questions.filter((q) => q.text).map((q) => <label key={q.id}>{q.text}<input type="text" name={`q${q.id}`} required={q.required && pick !== 'no'} defaultValue={me?.answers[q.id]} /></label>)}
            {pick === 'going' && lineup && (
              <label>Spot (optional)<select value={slot ?? ''} onChange={(e) => setSlot(Number(e.target.value) || null)}>
                <option value="">Any spot</option>
                {Array.from({ length: s.capacity }, (_, i) => i + 1).filter((n) => !taken(n)).map((n) => <option key={n} value={n}>#{n}, about {slotTime(n)}</option>)}
              </select></label>
            )}
            {pick === 'going' && s.costMode !== 'off' && (
              <div className="fz-card">
                {s.costMode === 'fixed' ? <strong>Total {money(s.cost * party)}</strong> : (
                  <label>Your amount (USD)<input type="number" inputMode="decimal" min={0} step={0.01} value={amount || ''} onChange={(e) => setAmount(Number(e.target.value) || 0)} /></label>
                )}
                {payLinks(s, s.costMode === 'fixed' ? s.cost * party : amount).map((p) => <a key={p.name} className="fz-btn" href={p.href} target="_blank" rel="noreferrer">Pay with {p.name}</a>)}
                {payLinks(s, 0).length === 0 ? <p className="fz-soft">The host has not added a payment app yet.</p> : (
                  <label className="fz-check"><input type="checkbox" name="paid" required={s.costMode === 'fixed'} />I sent the payment</label>
                )}
              </div>
            )}
            <button className="fz-btn fz-primary">Continue</button>
            <p className="fz-soft">Preview: the host does not receive this.</p>
          </form>
        </Sheet>
      )}

      {open === 'share' && (
        <Sheet title="Send it to someone" onClose={close}>
          <div className="fz-scroll fz-cards">
            <button className="fz-share" onClick={() => copy()}><img src={s.poster} alt="" /><strong>RSVP to {s.title}</strong><span>comediq.com</span></button>
            <button className="fz-share fz-story" onClick={() => copy()}><strong>{dayLabel(start)}</strong><img src={s.poster} alt="" /><strong>{s.title}</strong><span>RSVP on Comediq</span></button>
            <button className="fz-share fz-textcard" onClick={() => copy(`${s.title}, ${dayLabel(start)} at ${clock(start)}. ${url}`, 'Invite text copied.')}><strong>{s.title}</strong><span>{dayLabel(start)}, {clock(start)}</span><span>{s.area}</span></button>
          </div>
          <p className="fz-note"><LinkIcon size={14} /> Tap a card to copy. Swipe for more.</p>
          <p role="status" className="fz-note">{notice}</p>
          <div className="fz-row fz-sharerow">
            <button onClick={() => copy()}><span><LinkIcon size={22} /></span>Copy Link</button>
            <a href={`sms:?&body=${encodeURIComponent(`${s.title} ${url}`)}`}><span><MessageCircle size={22} /></span>Messages</a>
            <button onClick={async () => { await copy(url, 'Link copied. Paste it in your story or DM.'); window.open('https://www.instagram.com/', '_blank', 'noopener'); }}><span><Instagram size={22} /></span>Instagram</button>
            <button onClick={nativeShare}><span><Share size={22} /></span>More</button>
          </div>
        </Sheet>
      )}

      {open === 'guests' && (
        <Sheet title="Guest List" onClose={close}>
          <div className="fz-scroll">
            {(['going', 'maybe', 'interested', 'no', 'wait'] as Status[]).map((x) => (
              <button key={x} className={`fz-btn ${tab === x ? 'is-on' : ''}`} onClick={() => setTab(x)}>{LABEL[x]} {counts[x]}</button>
            ))}
          </div>
          {me?.status === tab && (
            <div className="fz-post">
              <p><strong>{me.name}</strong>{me.party > 1 ? ` +${me.party - 1} ${me.plusNames}` : ''}{me.slot ? ` · #${me.slot}` : ''}{me.paid ? ` · marked paid ${me.paid}` : ''}</p>
              {host && s.questions.map((q) => me.answers[q.id] && <p key={q.id} className="fz-soft">{q.text}: {me.answers[q.id]}</p>)}
              {host && (
                <div className="fz-row">
                  {s.approval && !me.approved && <button className="fz-btn" onClick={() => set({ me: { ...me, approved: true } })}>Approve</button>}
                  <button className="fz-btn" onClick={() => set({ me: null })}>Remove guest</button>
                </div>
              )}
            </div>
          )}
          {Array.from({ length: counts[tab] - mine(tab) }, (_, i) => <p key={i} className="fz-post">Sample guest {i + 1}</p>)}
          {counts[tab] === 0 && <p className="fz-soft">Nobody here yet.</p>}
          {host && <button className="fz-btn" onClick={exportGuests}>Export guest list</button>}
        </Sheet>
      )}

      {open === 'mutuals' && (
        <Sheet title={`${listing.mutuals} Mutuals`} onClose={close}>
          <p>Mutuals are people you have been to events with before. Real ones need Comediq accounts and RSVP history, so this is a sample number.</p>
        </Sheet>
      )}

      {open === 'blast' && (
        <Sheet title="Text Blast" onClose={close}>
          <label>Send to<select value={audienceTo} onChange={(e) => setAudienceTo(e.target.value)}>
            {['Everyone', 'Going', 'Maybe', 'Interested', 'Waitlist'].map((x) => <option key={x}>{x}</option>)}
          </select></label>
          <label>Message<textarea rows={4} maxLength={480} value={blast} onChange={(e) => setBlast(e.target.value)} /></label>
          <p className="fz-soft">{blast.length}/480. The preview posts to Activity and sends no texts.</p>
          <button className="fz-btn fz-primary" onClick={() => { if (!blast.trim()) return; set({ posts: [newPost('Host', `(to ${audienceTo}) ${blast.trim()}`, { blast: true }), ...s.posts] }); setBlast(''); setNotice('Posted to Activity.'); close(); }}>Send blast</button>
        </Sheet>
      )}

      {open === 'invite' && (
        <Sheet title="Invite" onClose={close}>
          <button className="fz-btn" onClick={() => copy()}>Copy invite link</button>
          <a className="fz-btn" href={`sms:?&body=${encodeURIComponent(`${s.title} ${url}`)}`}>Invite by text</a>
          <a className="fz-btn" href={`mailto:?subject=${encodeURIComponent(s.title)}&body=${encodeURIComponent(url)}`}>Invite by email</a>
          <button className="fz-btn" onClick={nativeShare}>Share another way</button>
          <p role="status" className="fz-note">{notice}</p>
        </Sheet>
      )}

      {open === 'more' && (
        <Sheet title="More" onClose={close}>
          <button className="fz-btn" onClick={() => setOpen('share')}>Share</button>
          <button className="fz-btn" onClick={() => downloadInvite(listing.slug, s, location)}>Add to calendar</button>
          <a className="fz-btn" href={`https://maps.google.com/?q=${encodeURIComponent(location)}`} target="_blank" rel="noreferrer">Directions</a>
          {host ? (
            <>
              <button className="fz-btn" onClick={() => openSettings()}>Event settings</button>
              <button className="fz-btn" onClick={exportGuests}>Export guest list</button>
              <button className="fz-btn" onClick={duplicate}>Duplicate event</button>
              <button className="fz-btn" onClick={() => { set({ cancelled: !s.cancelled }); close(); }}>{s.cancelled ? 'Restore event' : 'Cancel event'}</button>
              <button className="fz-btn" onClick={() => { setS(initial(listing)); setNotice('Preview reset.'); close(); }}>Reset preview</button>
            </>
          ) : (
            <a className="fz-btn" href={`mailto:bookings@comediq.com?subject=${encodeURIComponent(`Report: ${s.title}`)}`}>Report listing</a>
          )}
        </Sheet>
      )}

      {open === 'settings' && (
        <Sheet title="Event Settings" onClose={close}>
          <Settings s={s} set={set} panel={panel} setPanel={setPanel} onShare={() => copy()} />
        </Sheet>
      )}

      {open === 'theme' && (
        <Sheet title="Theme" onClose={close}>
          <div className="fz-slots">
            {THEMES.map(([id, label]) => <button key={id} className={`fz-btn ${s.theme === id && !s.color ? 'is-on' : ''}`} onClick={() => set({ theme: id, color: '' })}><span className={`fz-swatch fz-${id}`} />{label}</button>)}
          </div>
          <label>Custom background color<input type="color" value={s.color || '#4a0f0d'} onChange={(e) => set({ color: e.target.value })} /></label>
        </Sheet>
      )}

      {open === 'effect' && (
        <Sheet title="Effect" onClose={close}>
          <div className="fz-slots">
            {EFFECTS.map(([id, label]) => <button key={id} className={`fz-btn ${s.effect === id ? 'is-on' : ''}`} onClick={() => set({ effect: id })}>{label}</button>)}
          </div>
        </Sheet>
      )}
    </div>
  );
}

export default function Fancy() {
  const { slug } = useParams();
  const listing = slug ? FANCY_LISTINGS.find((l) => l.slug === slug) : FANCY_LISTINGS[0];
  if (!listing) return <p className="p-8 text-center">No fancy listing here yet. <Link to="/perform">See all mics</Link></p>;
  return <FancyPage key={listing.slug} listing={listing} />;
}
