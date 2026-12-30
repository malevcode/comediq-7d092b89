import { Link } from "react-router-dom";
import { ArrowDown, ArrowRight, CalendarClock, Hand, NotebookPen, Ticket } from "lucide-react";
import SEO from "@/components/SEO";
import NewLayout from "@/components/new/NewLayout";
import MicHero from "@/components/new/MicHero";
import Manifesto from "@/components/new/Manifesto";
import WaysIn from "@/components/new/WaysIn";
import KindWords from "@/components/new/KindWords";
import Starburst from "@/components/new/Starburst";
import LogoBadge from "@/components/new/LogoBadge";
import TonightChooser from "@/components/new/TonightChooser";
import Blend, { C } from "@/components/new/Blend";
import StageScene from "@/components/new/StageScene";
import GridRipple from "@/components/new/GridRipple";
import Counter from "@/components/new/Counter";
import VenueTicker from "@/components/new/VenueTicker";
import MicProgress from "@/components/new/MicProgress";
import FaqList from "@/components/new/FaqList";
import PhotoReel from "@/components/new/PhotoReel";
import TonightTicker from "@/components/new/TonightTicker";
import { useMicCountsV2 } from "@/components/new/useMicCounts";
import { MIC_LIST_CITIES } from "@/hooks/useMicListCity";
import { MicGlyph, SectionLabel } from "@/components/new/MicGlyph";
import { costText, leadPrice, money } from "@/components/new/money";
import {
  cleanName,
  isTonight,
  micColour,
  nyNow,
  pickTonight,
  sceneOf,
  shortTime,
  stageLabel,
  useNewSiteMics,
  whereLabel,
} from "@/components/new/micData";

const pad = (top: number, bottom: number) =>
  `clamp(${Math.round(top * 0.5)}px, ${(top / 12.8).toFixed(2)}vw, ${top}px) var(--nq-pad-x) clamp(${Math.round(bottom * 0.5)}px, ${(bottom / 12.8).toFixed(2)}vw, ${bottom}px)`;

const Hero = () => (
  <section className="nq-hero nq-paper" aria-labelledby="nq-hero-title">
    <div className="nq-hero-grid">
      <div className="nq-hero-copy">
        <h1 id="nq-hero-title" className="nq-sr">
          Comediq: find a comedy open mic or show tonight
        </h1>
        {/* 2026-12-29: the question comes first, with Perform and Laugh as the two main actions. */}
        <TonightChooser />
        {/* On phones each part is its own line; on computers it flows as one line. No periods (Adam, Dec 30, 2026). */}
        <p className="nq-bl nq-hero-note">
          <span>Built for NYC by a working comedian</span>{" "}
          <span>
            <a href="https://instagram.com/malevcomedy" target="_blank" rel="noopener noreferrer">Adam Malev (@malevcomedy)</a>
          </span>{" "}
          <span>and expanding to other comedy cities</span>
          <span className="nq-hero-dot" aria-hidden="true"> · </span>
          <span>
            DM Questions to <a href="https://instagram.com/comediqapp" target="_blank" rel="noopener noreferrer">@comediqapp</a>
          </span>{" "}
          <span>
            or email <a href="mailto:bookings@comediq.com">bookings@comediq.com</a>
          </span>
        </p>
      </div>
      {/* The stage picture (StageScene) is hidden, not deleted (Dec 30, 2026). Put it back here to show it again. */}
    </div>
    <div className="nq-ribbon-wrap">
      {/* RibbonHero.tsx is kept, unused; the wavy mic took its place (Dec 30, 2026). */}
      <MicHero />
      {/* The starburst badge is kept in Starburst.tsx; this is the Q-logo version (Dec 30, 2026). */}
      <LogoBadge />
    </div>
    <div className="nq-hero-foot">
      <a href="#tonight" className="nq-link">
        See tonight's picks
      </a>
      <p className="nq-label nq-muted" style={{ display: "flex", gap: 8, alignItems: "center" }}>
        <Hand size={16} aria-hidden="true" /> Drag the mic
      </p>
      <p className="nq-label nq-muted" style={{ display: "flex", gap: 8, alignItems: "center" }}>
        <ArrowDown size={16} aria-hidden="true" /> Scroll to explore
      </p>
    </div>
  </section>
);

/* "The problem", Fluence style: three true things that make finding stage time hard. */
const PROBLEMS = [
  {
    icon: CalendarClock,
    title: "Which mic is on tonight?",
    body: "Rooms change nights, skip weeks and move start times. Comediq keeps one list by day, checked by the hosts and comics who use it.",
  },
  {
    icon: Ticket,
    title: "What does it cost to get up?",
    body: "Cover, drink minimums and sign-up rules are scattered across posts. Each mic here shows the price, the set length and how to sign up.",
  },
  {
    icon: NotebookPen,
    title: "Where did that set go?",
    body: "Sets blur together after a few nights out. The set tracker keeps a log of where you went up and what you did.",
  },
];

const Problems = () => (
  <section className="nq-paper" aria-labelledby="nq-problem" style={{ padding: pad(40, 140) }}>
    <div className="nq-wrap" style={{ padding: 0, display: "grid", gap: "clamp(32px, 4vw, 48px)" }}>
      <div style={{ display: "grid", gap: 14 }}>
        <SectionLabel>The problem</SectionLabel>
        <h2 id="nq-problem" className="nq-dl" data-reveal="head">Getting up should be the hard part.</h2>
      </div>
      <div className="nq-problems" data-stagger>
        {PROBLEMS.map(({ icon: Icon, title, body }) => (
          <article key={title} className="nq-problem nq-glass" data-reveal="card">
            <span className="nq-problem-icon">
              <Icon size={22} aria-hidden="true" />
            </span>
            <h3 className="nq-ts">{title}</h3>
            <p className="nq-b nq-muted">{body}</p>
          </article>
        ))}
      </div>
    </div>
  </section>
);

const HOW = [
  { title: "Pick", body: "Choose a night, a neighborhood or a price. Free and beginner friendly rooms are a tap away." },
  { title: "Check", body: "See the cost, the set length and how the room takes names before you leave home." },
  { title: "Get up", body: "Show up, get on the list, do your time. Then log the set and pick the next one." },
];

const HowItWorks = () => (
  <section className="nq-paper nq-how" aria-labelledby="nq-how" style={{ padding: pad(80, 120) }}>
    <GridRipple />
    <div className="nq-wrap" style={{ padding: 0, display: "grid", gap: "clamp(32px, 4vw, 48px)", position: "relative" }}>
      <div className="nq-head">
        <div style={{ display: "grid", gap: 14 }}>
          <SectionLabel>How it works</SectionLabel>
          <h2 id="nq-how" className="nq-dl" data-reveal="head">Tonight's set in three steps.</h2>
        </div>
        <Link to="/perform" className="nq-btn" style={{ justifySelf: "start" }}>
          Find a mic tonight <ArrowRight size={18} aria-hidden="true" />
        </Link>
      </div>
      <MicProgress steps={HOW.map((h) => h.title)} />
      <ol className="nq-how-steps" data-stagger>
        {HOW.map((h, i) => (
          <li key={h.title} className="nq-glass" data-reveal="card">
            <span className="nq-step-mark">
              <MicGlyph size={18} /> <span className="nq-num">Step {i + 1}</span>
            </span>
            <h3 className="nq-dm">{h.title}</h3>
            <p className="nq-b nq-muted">{h.body}</p>
          </li>
        ))}
      </ol>
    </div>
  </section>
);

const Numbers = () => {
  const { mics } = useNewSiteMics();
  const { data: counts, isLoading } = useMicCountsV2();
  // Live from Supabase; visitors a month is the only typed-in number.
  const live = (n: number | undefined) =>
    isLoading || n === undefined ? <span className="nq-counter nq-num">…</span> : <Counter value={n} className="nq-counter" />;
  return (
    <section className="nq-paper" aria-labelledby="nq-numbers-home" style={{ padding: pad(60, 100) }}>
      <div className="nq-wrap" style={{ padding: 0, display: "grid", gap: "clamp(28px, 4vw, 44px)" }}>
        <div style={{ display: "grid", gap: 14 }}>
          <SectionLabel>By the numbers</SectionLabel>
          <h2 id="nq-numbers-home" className="nq-dl" data-reveal="head">Counted, not guessed.</h2>
        </div>
        {/* Dec 30, 2026: visitors is the biggest number on the page (the only
            typed-in number); the other four are small live rectangles in a 2 by 2 block. */}
        <div className="nq-numbers" data-stagger>
          <dl className="nq-glass nq-numbers-wide" data-reveal="card">
            <dt className="nq-b nq-muted">monthly visitors</dt>
            <dd><Counter value={15000} className="nq-counter nq-counter-hero" /></dd>
          </dl>
          <div className="nq-numbers-grid">
            <dl className="nq-glass nq-numbers-sq" data-reveal="card">
              <dt className="nq-b nq-muted">
                <span className="nq-numbers-label">cities</span>
                {counts?.city_names?.length ? <span className="nq-numbers-sub">{counts.city_names.join(", ")}</span> : null}
              </dt>
              <dd>{live(counts?.active_cities)}</dd>
            </dl>
            <dl className="nq-glass nq-numbers-sq" data-reveal="card">
              <dt className="nq-b nq-muted"><span className="nq-numbers-label">mics actively listed</span></dt>
              <dd>{live(counts?.active_mics)}</dd>
            </dl>
            <dl className="nq-glass nq-numbers-sq" data-reveal="card">
              <dt className="nq-b nq-muted"><span className="nq-numbers-label">rooms with mics running</span></dt>
              <dd>{live(counts?.active_rooms)}</dd>
            </dl>
            <dl className="nq-glass nq-numbers-sq nq-numbers-link" data-reveal="card">
              <dt className="nq-b nq-muted"><Link to="/historical-mics" className="nq-numbers-label">inactive or cancelled mics <ArrowRight size={14} aria-hidden="true" /></Link></dt>
              <dd>{live(counts?.inactive_mics)}</dd>
            </dl>
          </div>
        </div>
      </div>
      <div style={{ marginTop: "clamp(36px, 5vw, 56px)" }}>
        <VenueTicker mics={mics} />
      </div>
    </section>
  );
};

const Tonight = () => {
  const { mics, isLoading } = useNewSiteMics();
  const picks = pickTonight(mics, 4);
  const dayName = nyNow().toLocaleDateString("en-US", { weekday: "long" });
  return (
    <section id="tonight" className="nq-paper" aria-labelledby="nq-tonight" style={{ padding: pad(40, 180) }}>
      <div className="nq-wrap" style={{ padding: 0, display: "grid", gap: "clamp(40px, 5vw, 64px)" }}>
        <div className="nq-head">
          <div style={{ display: "grid", gap: 14 }}>
            <SectionLabel>Tonight in New York</SectionLabel>
            <h2 id="nq-tonight" className="nq-dxl" data-reveal="head">Tonight.</h2>
          </div>
          <div style={{ display: "grid", gap: 12, justifyItems: "start" }} data-reveal>
            <p className="nq-b">The next New York mics on the list, starting this {dayName}. Tap one for the room, the cost and how to sign up.</p>
            <Link to="/new/work" className="nq-btn nq-btn-2">
              See all mics <ArrowRight size={16} aria-hidden="true" />
            </Link>
          </div>
        </div>
        <div className="nq-stack">
          {isLoading
            ? [0, 1].map((i) => (
                <div key={i} className="nq-skeleton" aria-hidden="true">
                  <MicGlyph size={40} className="nq-skeleton-mic" />
                </div>
              ))
            : picks.map((mic, i) => {
                const colour = micColour(mic);
                const tonight = isTonight(mic);
                const lead = leadPrice(mic);
                const accent = colour.bg === "#FFFFFF" || colour.bg === "#8FC2F5" ? "#8FC2F5" : "#1E4894";
                const stage = stageLabel(mic);
                return (
                  <Link
                    key={mic.uniqueIdentifier}
                    to={`/new/work/${mic.slug}`}
                    className="nq-stack-card nq-glass"
                    data-vt="mic"
                    style={{ top: `calc(96px + ${i * 22}px)`, "--nq-accent": accent } as React.CSSProperties}
                  >
                    {/* Key numbers first: when it starts and what it costs. */}
                    <div className="nq-keyrow">
                      <div style={{ display: "grid", gap: 4 }}>
                        <p className="nq-keyday">{tonight ? "Tonight" : mic.day}</p>
                        <p className="nq-keytime">{shortTime(mic.startTime)}</p>
                      </div>
                      <div className="nq-keyprice">
                        {lead ? (
                          <>
                            <b>{lead.price}</b>
                            {lead.rest ? <span>{money(lead.rest)}</span> : <span>to get up</span>}
                          </>
                        ) : (
                          <span>{costText(mic)}</span>
                        )}
                      </div>
                    </div>
                    <h3 className="nq-dl" data-vt-title>{cleanName(mic.openMic)}</h3>
                    <div className="nq-stack-foot">
                      <p className="nq-b" style={{ maxWidth: 560 }}>
                        {whereLabel(mic)}
                        {stage ? ` · ${stage} sets` : ""}
                        <span className="nq-muted">{` · ${mic.borough || sceneOf(mic)}`}</span>
                      </p>
                      <span className="nq-cardcta">
                        See the mic <ArrowRight size={16} aria-hidden="true" />
                      </span>
                    </div>
                  </Link>
                );
              })}
        </div>
      </div>
    </section>
  );
};

const NewHome = () => {
  const { mics } = useNewSiteMics();
  return (
    <NewLayout>
      <SEO
        title="Comediq: Comedy Open Mics and Shows Tonight"
        description="Find a comedy open mic or show tonight in NYC, the Hudson Valley, LA and Austin. 15,000+ visitors a month. Built by a working NYC comedian."
        noindex
      />
      <Hero />
      <TonightTicker mics={mics} />
      <Manifesto text="Every comedian you *LOVE* started with 5 shaky minutes at an *Open* *Mic*">
        <div style={{ display: "grid", gap: 20, maxWidth: 680, justifySelf: "end" }} data-reveal>
          <p className="nq-bl">
            Comediq started in June 2024 as a Google Sheet made and maintained by{" "}
            <a href="https://instagram.com/malevcomedy" target="_blank" rel="noopener noreferrer" style={{ color: "var(--nq-blue)", fontWeight: 700, textDecoration: "underline", textUnderlineOffset: 4 }}>Adam Malev (@malevcomedy)</a>, a working NYC
            comedian who gets on 2 to 3 stages a night, 4 to 5 nights a week. Now it is where comedians find mics, sign up for mics, track their sets, and
            where audiences find shows.
          </p>
        </div>
      </Manifesto>
      <PhotoReel />
      {/* Problems, Tonight and HowItWorks are kept above, unused (Dec 30, 2026 plan). */}
      <Numbers />
      <section className="nq-paper" aria-labelledby="nq-ways" style={{ padding: pad(60, 180) }}>
        <div className="nq-wrap" style={{ padding: 0, display: "grid", gap: "clamp(36px, 4.4vw, 56px)" }}>
          <div className="nq-head">
            <div style={{ display: "grid", gap: 14 }}>
              <SectionLabel>What Comediq does</SectionLabel>
              <h2 id="nq-ways" className="nq-dxl" data-reveal="head">Four ways in.</h2>
            </div>
            <p className="nq-b" data-reveal>Get up, go watch, run a room, or let us hand you the tickets. Same list, same people, one place.</p>
          </div>
          <WaysIn />
        </div>
      </section>
      <Blend from={C.paper} to={C.paper2} />
      <section className="nq-paper-2" aria-labelledby="nq-kind" style={{ padding: pad(80, 120) }}>
        <div className="nq-wrap nq-deck-grid" style={{ padding: 0 }}>
          <div style={{ display: "grid", gap: 20 }}>
            <SectionLabel>Mic of the Month</SectionLabel>
            <h2 id="nq-kind" className="nq-dl" data-reveal="head">Votes, counted loudly.</h2>
            <p className="nq-bl" data-reveal>
              Every month the comics pick their favorite mic, and the winner gets the front page. Flick a card off the pile to see the next.
            </p>
          </div>
          <KindWords mics={mics} />
        </div>
      </section>
      <Blend from={C.paper2} to={C.paper} />
      <section className="nq-paper" aria-labelledby="nq-faq-home" style={{ padding: pad(40, 140) }}>
        <div className="nq-wrap nq-head" style={{ padding: 0, alignItems: "end" }}>
          <div style={{ display: "grid", gap: 14 }}>
            <SectionLabel>Questions</SectionLabel>
            <h2 id="nq-faq-home" className="nq-dl" data-reveal="head">Asked at the bar, answered here.</h2>
          </div>
          <Link to="/new/services" className="nq-btn nq-btn-2" style={{ justifySelf: "start" }}>
            All questions and prices <ArrowRight size={16} aria-hidden="true" />
          </Link>
        </div>
        <div className="nq-wrap" style={{ padding: 0, marginTop: 32 }}>
          <FaqList limit={4} />
        </div>
      </section>
    </NewLayout>
  );
};

export default NewHome;
