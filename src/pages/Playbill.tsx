import { useCallback, useEffect, useRef, useState } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';

import SEO from '@/components/SEO';
import { useLightPage } from '@/hooks/useLightPage';
import './playbill.css';

/**
 * comediq.com/playbill: the NYE show's digital playbill (Dec 30, 2026).
 *
 * Pages turn like a printed playbill: swipe (or tap the arrows, or use the
 * arrow keys) and the page folds over from the spine. With reduced motion
 * the pages simply swap.
 *
 * The comedians are listed without their running order (alphabetical by
 * last name after the host), so nobody can tell who goes up when.
 * The ad sits between the first comedian page and the second, as sold.
 *
 * Bios are written from public sources (club, festival and press bios),
 * checked Dec 30, 2026. Edit PAGES below to change anything.
 */

type Person = { kind: 'person'; role: string; name: string; instagram: string; bio: string[]; site?: { label: string; url: string }; video?: { label: string; url: string } };
type Ad = { kind: 'ad'; sponsor: string; tagline: string; body: string; cta: string; url: string; image?: string };
type Info = { kind: 'cover' | 'tonight' | 'links' | 'back' };
type Page = Person | Ad | Info;

/** Fill this in when the kosher business sends its details. Empty sponsor shows the "ad space" page. */
const AD: Ad = {
  kind: 'ad',
  sponsor: '',
  tagline: '',
  body: '',
  cta: '',
  url: '',
};

const PAGES: Page[] = [
  { kind: 'cover' },
  { kind: 'tonight' },
  {
    kind: 'person',
    role: 'Your host',
    name: 'Ari Shield',
    instagram: '',
    site: { label: 'Listen to The Ari Shield Show', url: 'https://www.buzzsprout.com/1895698/episodes' },
    bio: [
      'Ari Shield is a New York stand-up comedian and your host for the night.',
      'He hosts The Ari Shield Show, a podcast where he sits down with comedians from around the city.',
      'He also produces comedy shows in New York.',
    ],
  },
  {
    kind: 'person',
    role: 'Comedian',
    name: 'Liz Glazer',
    instagram: 'lizglazer',
    site: { label: 'dearlizglazer.com', url: 'https://www.dearlizglazer.com' },
    bio: [
      'Liz Glazer is an award-winning stand-up comedian, actor and writer.',
      'Before comedy she was an attorney and a tenured law professor at Hofstra Law, and she walked away from tenure to do stand-up.',
      'She has performed stand-up on The Tonight Show, and her sets on Don’t Tell Comedy and Nate Bargatze’s The Showcase have millions of views.',
      'Her special, “Do You Know Who I’m Not?”, is streaming free on YouTube.',
    ],
  },
  AD,
  {
    kind: 'person',
    role: 'Comedian · Just added',
    name: 'Ami Kozak',
    instagram: 'amikozak_official',
    site: { label: 'amikozak.com', url: 'https://www.amikozak.com/comedy' },
    video: { label: '▶ Watch his stand-up on YouTube', url: 'https://youtu.be/3ksapsgZDUA' },
    bio: [
      'Ami Kozak is a stand-up comedian who headlines clubs, theaters and festivals.',
      'His videos have millions of views, and he hosts the podcast Ami’s House.',
    ],
  },
  {
    kind: 'person',
    role: 'Comedian',
    name: 'Eitan Levine',
    instagram: 'eitanthegoalie',
    bio: [
      'Eitan Levine is a New York writer and comedian who calls himself a human theme park.',
      'His work has been featured on Jimmy Kimmel Live, Late Night with Stephen Colbert, The Daily Show and The Kelly Clarkson Show.',
      'In 2022 he went viral with his “Jewish or Antisemitic” man-on-the-street videos.',
      'He also set a record for throwing ceremonial first pitches at pro baseball games, and has written for The New York Times and New York Magazine.',
    ],
  },
  {
    kind: 'person',
    role: 'Comedian',
    name: 'Adam Malev',
    instagram: 'adammalev',
    site: { label: 'adammalev.com', url: 'https://adammalev.com' },
    bio: [
      'Adam Malev is a working New York comedian who gets on two to three stages a night, four to five nights a week.',
      'He left financial services consulting at EY to do comedy full time.',
      'In June 2024 he started Comediq as a Google Sheet of open mics, and it is now where comedians find mics and audiences find shows.',
    ],
  },
  {
    kind: 'person',
    role: 'Comedian',
    name: 'Dovi Neuburger',
    instagram: 'dovineuburger',
    bio: [
      'Dovi Neuburger is a New York stand-up comedian and a rising star in the Jewish comedy world.',
      'He grew up the son of Rabbi Yaakov Neuburger and finds his material in Orthodox Jewish life, from the inside.',
      'He left law school for comedy and now headlines rooms like City Winery NYC and Punch Line Philly.',
      'He is also a producer, and co-produced tonight’s show.',
    ],
  },
  { kind: 'links' },
  { kind: 'back' },
];

function Cover() {
  return (
    <div className="pb-page-body pb-cover">
      <p className="pb-kicker">New Year’s Eve · Thursday, Dec 31, 2026</p>
      <h1 className="pb-title">Neuburger, Malev, &amp; Friends</h1>
      <p className="pb-sub">NYE Comedy Show</p>
      <p className="pb-meta">The Grisly Pear Midtown<br />243 W 54th St, New York<br />Doors 6:30 PM · Show 7:00 PM</p>
      <p className="pb-note">Tonight’s comedians, in no particular order. Swipe to turn the page.</p>
    </div>
  );
}

/** Photos live in public/events/nye/first-last.jpg. A missing file just hides. */
function Photo({ name }: { name: string }) {
  return (
    <img
      className="pb-photo"
      src={`/events/nye/${name.toLowerCase().replace(/ /g, '-')}.jpg`}
      alt={name}
      onError={(e) => { e.currentTarget.style.display = 'none'; }}
    />
  );
}

const SCHEDULE = [
  ['6:30 PM', 'Doors open'],
  ['6:45 PM', 'Please be seated by now'],
  ['7:00 PM', 'Showtime'],
  ['8:30 PM', 'Show ends, then meet & greet for those tickets'],
];

function Tonight() {
  return (
    <div className="pb-page-body">
      <p className="pb-kicker">The night</p>
      <h2 className="pb-name">Tonight</h2>
      {SCHEDULE.map(([time, what]) => (
        <p key={time} className="pb-row"><strong>{time}</strong><span>{what}</span></p>
      ))}
      <p className="pb-bio">21+ only. 2 drink/item minimum per guest.</p>
    </div>
  );
}

const LINKS = [
  ['Tickets', '/nye'],
  ['More comedy shows', '/laugh'],
  ['Dovi on Instagram', 'https://instagram.com/dovineuburger'],
  ['Adam on Instagram', 'https://instagram.com/adammalev'],
  ['Producers and venue: door list', '/admin/tickets'],
];

function Links() {
  return (
    <div className="pb-page-body">
      <p className="pb-kicker">Keep going</p>
      <h2 className="pb-name">Links</h2>
      {LINKS.map(([label, url]) => (
        <a key={url} className="pb-link" href={url}>{label}</a>
      ))}
    </div>
  );
}

function PersonPage({ p }: { p: Person }) {
  return (
    <div className="pb-page-body">
      <Photo name={p.name} />
      <p className="pb-kicker">{p.role}</p>
      <h2 className="pb-name">{p.name}</h2>
      {p.bio.map((line) => (
        <p key={line} className="pb-bio">{line}</p>
      ))}
      {p.video && (
        <a className="pb-ig" href={p.video.url} target="_blank" rel="noreferrer">{p.video.label}</a>
      )}
      {p.instagram && (
        <a className="pb-ig" href={`https://instagram.com/${p.instagram}`} target="_blank" rel="noreferrer">
          Follow @{p.instagram} on Instagram
        </a>
      )}
      {p.site && (
        <a className="pb-ig" href={p.site.url} target="_blank" rel="noreferrer">{p.site.label}</a>
      )}
    </div>
  );
}

function AdPage({ ad }: { ad: Ad }) {
  if (!ad.sponsor) {
    return (
      <div className="pb-page-body pb-ad">
        <p className="pb-kicker">A word from our sponsor</p>
        <h2 className="pb-name">Ad space</h2>
        <p className="pb-bio">This page is reserved for tonight’s sponsor, a local kosher business.</p>
      </div>
    );
  }
  return (
    <div className="pb-page-body pb-ad">
      <p className="pb-kicker">A word from our sponsor</p>
      {ad.image && <img className="pb-ad-img" src={ad.image} alt={ad.sponsor} />}
      <h2 className="pb-name">{ad.sponsor}</h2>
      {ad.tagline && <p className="pb-sub">{ad.tagline}</p>}
      {ad.body && <p className="pb-bio">{ad.body}</p>}
      {ad.url && ad.cta && (
        <a className="pb-ad-cta" href={ad.url} target="_blank" rel="noreferrer">{ad.cta}</a>
      )}
    </div>
  );
}

function Back() {
  return (
    <div className="pb-page-body">
      <p className="pb-kicker">Thank you</p>
      <h2 className="pb-name">Happy New Year</h2>
      <p className="pb-bio">Thanks for spending the last night of 2026 with us. Lineup subject to change.</p>
      <p className="pb-bio">Find more comedy shows and open mics all year on Comediq.</p>
      <a className="pb-ig" href="/laugh">Find a comedy show</a>
    </div>
  );
}

function renderPage(p: Page) {
  if (p.kind === 'ad') return <AdPage ad={p} />;
  if (p.kind === 'person') return <PersonPage p={p} />;
  if (p.kind === 'tonight') return <Tonight />;
  if (p.kind === 'links') return <Links />;
  return p.kind === 'cover' ? <Cover /> : <Back />;
}

const TURN_MS = 650;

export default function Playbill() {
  useLightPage();
  const [index, setIndex] = useState(0);
  // A turn in progress: the page that is folding over and which way.
  const [turn, setTurn] = useState<{ from: number; to: number; dir: 'next' | 'prev' } | null>(null);
  const reduce = typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
  const start = useRef<{ x: number; y: number } | null>(null);

  const go = useCallback(
    (dir: 'next' | 'prev') => {
      if (turn) return;
      const to = dir === 'next' ? index + 1 : index - 1;
      if (to < 0 || to >= PAGES.length) return;
      if (reduce) {
        setIndex(to);
        return;
      }
      setTurn({ from: index, to, dir });
      window.setTimeout(() => {
        setIndex(to);
        setTurn(null);
      }, TURN_MS);
    },
    [index, turn, reduce],
  );

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'ArrowRight') go('next');
      if (e.key === 'ArrowLeft') go('prev');
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [go]);

  const onPointerDown = (e: React.PointerEvent) => {
    start.current = { x: e.clientX, y: e.clientY };
  };
  const onPointerUp = (e: React.PointerEvent) => {
    const s = start.current;
    start.current = null;
    if (!s) return;
    const dx = e.clientX - s.x;
    const dy = e.clientY - s.y;
    if (Math.abs(dx) > 40 && Math.abs(dx) > Math.abs(dy)) go(dx < 0 ? 'next' : 'prev');
  };

  // Underneath: the page being revealed. On top: the page that folds.
  const under = turn ? (turn.dir === 'next' ? turn.to : turn.from) : index;
  const top = turn ? (turn.dir === 'next' ? turn.from : turn.to) : null;

  return (
    <main className="pb-root">
      <SEO
        title="Playbill: Neuburger, Malev, & Friends NYE Comedy Show | Comediq"
        description="Meet tonight's comedians: host Ari Shield with Liz Glazer, Ami Kozak, Eitan Levine, Adam Malev and Dovi Neuburger."
        image="https://comediq.com/events/nye-2026-poster-v3.jpg"
      />
      <header className="pb-band">
        <span>Run Of Show</span>
      </header>

      <div
        className="pb-book"
        onPointerDown={onPointerDown}
        onPointerUp={onPointerUp}
        aria-roledescription="playbill"
        aria-label={`Page ${index + 1} of ${PAGES.length}`}
      >
        <section className="pb-page" aria-live="polite">{renderPage(PAGES[under])}</section>
        {top !== null && turn && (
          <section className={`pb-page pb-turning pb-turn-${turn.dir}`} aria-hidden="true">
            {renderPage(PAGES[top])}
          </section>
        )}
      </div>

      <nav className="pb-controls" aria-label="Turn pages">
        <button type="button" className="pb-arrow" onClick={() => go('prev')} disabled={index === 0 || Boolean(turn)} aria-label="Previous page">
          <ChevronLeft size={22} aria-hidden="true" />
        </button>
        <span className="pb-count">{index + 1} / {PAGES.length}</span>
        <button type="button" className="pb-arrow" onClick={() => go('next')} disabled={index === PAGES.length - 1 || Boolean(turn)} aria-label="Next page">
          <ChevronRight size={22} aria-hidden="true" />
        </button>
      </nav>

      <nav className="pb-jumps" aria-label="Jump to">
        {[['Tonight', 'tonight'], ['Comedians', 'person'], ['Links', 'links']].map(([label, kind]) => (
          <button key={kind} type="button" className="pb-jump" disabled={Boolean(turn)} onClick={() => setIndex(PAGES.findIndex((p) => p.kind === kind))}>
            {label}
          </button>
        ))}
      </nav>
    </main>
  );
}
