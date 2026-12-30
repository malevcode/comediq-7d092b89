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

type Person = { kind: 'person'; role: string; name: string; instagram: string; bio: string[] };
type Ad = { kind: 'ad'; sponsor: string; tagline: string; body: string; cta: string; url: string };
type Info = { kind: 'cover' | 'back' };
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
  {
    kind: 'person',
    role: 'Your host',
    name: 'Ari Shield',
    instagram: '',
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
    instagram: 'malevcomedy',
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

function PersonPage({ p }: { p: Person }) {
  return (
    <div className="pb-page-body">
      <p className="pb-kicker">{p.role}</p>
      <h2 className="pb-name">{p.name}</h2>
      {p.bio.map((line) => (
        <p key={line} className="pb-bio">{line}</p>
      ))}
      {p.instagram && (
        <a className="pb-ig" href={`https://instagram.com/${p.instagram}`} target="_blank" rel="noreferrer">
          Follow @{p.instagram} on Instagram
        </a>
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
        description="Meet tonight's comedians: host Ari Shield with Liz Glazer, Eitan Levine, Adam Malev and Dovi Neuburger."
        image="https://comediq.com/events/nye-2026-poster-v2.jpg"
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
    </main>
  );
}
