import { Link } from "react-router-dom";
import { ArrowDown, ArrowRight, Hand } from "lucide-react";
import SEO from "@/components/SEO";
import NewLayout from "@/components/new/NewLayout";
import RibbonHero from "@/components/new/RibbonHero";
import Manifesto from "@/components/new/Manifesto";
import WaysIn from "@/components/new/WaysIn";
import KindWords from "@/components/new/KindWords";
import Starburst from "@/components/new/Starburst";
import TonightChooser from "@/components/new/TonightChooser";
import Blend, { C } from "@/components/new/Blend";
import {
  cleanName,
  costLabel,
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
    <h1 id="nq-hero-title" className="nq-sr">
      Comediq: find a comedy open mic or show tonight
    </h1>
    {/* 2026-12-29: the question comes first, with Perform and Laugh as the two main actions. */}
    <TonightChooser />
    <div className="nq-ribbon-wrap">
      <RibbonHero />
      <Starburst className="nq-burst-badge" fill="#8FC2F5" ink="#0C1D3D" size="clamp(0.85rem, 1.2vw, 1.05rem)">
        <span className="nq-num" style={{ display: "block", fontSize: "1.6em" }}>15k+</span>
        visitors a month
      </Starburst>
    </div>
    <div className="nq-hero-foot">
      <div style={{ display: "grid", gap: 20, maxWidth: 620 }}>
        <p className="nq-bl">
          Open mics and comedy shows in NYC, the Hudson Valley, LA and Austin. Built by a working comic, checked by the hosts and comics who use it.
        </p>
        <div style={{ display: "flex", flexWrap: "wrap", gap: 16, alignItems: "center" }}>
          {/* The "Find a mic tonight" button moved up: Perform in the chooser
              is the main action now, one main button per screen. */}
          <a href="#tonight" className="nq-link">
            See tonight's picks
          </a>
        </div>
      </div>
      <p className="nq-label nq-muted" style={{ display: "flex", gap: 8, alignItems: "center" }}>
        <Hand size={16} aria-hidden="true" /> Drag to pull the ribbon
      </p>
      <p className="nq-label nq-muted" style={{ display: "flex", gap: 8, alignItems: "center" }}>
        <ArrowDown size={16} aria-hidden="true" /> Scroll to explore
      </p>
    </div>
  </section>
);

const Tonight = () => {
  const { mics, isLoading } = useNewSiteMics();
  const picks = pickTonight(mics, 4);
  const dayName = nyNow().toLocaleDateString("en-US", { weekday: "long" });
  return (
    <section id="tonight" className="nq-paper" aria-labelledby="nq-tonight" style={{ padding: pad(40, 180) }}>
      <div className="nq-wrap" style={{ padding: 0, display: "grid", gap: "clamp(40px, 5vw, 64px)" }}>
        <div className="nq-head">
          <h2 id="nq-tonight" className="nq-dxl" data-reveal="head">Tonight.</h2>
          <div style={{ display: "grid", gap: 12, justifyItems: "start" }} data-reveal>
            <p className="nq-b">The next New York mics on the list, starting this {dayName}. Tap one for the room, the cost and how to sign up.</p>
            <Link to="/new/work" className="nq-link nq-label">
              All mics <ArrowRight size={16} aria-hidden="true" />
            </Link>
          </div>
        </div>
        <div className="nq-stack">
          {isLoading
            ? [0, 1].map((i) => <div key={i} className="nq-skeleton" aria-hidden="true" />)
            : picks.map((mic, i) => {
                const colour = micColour(mic);
                const tonight = isTonight(mic);
                return (
                  <Link
                    key={mic.uniqueIdentifier}
                    to={`/new/work/${mic.slug}`}
                    className="nq-stack-card"
                    data-vt="mic"
                    style={{ background: colour.bg, color: colour.ink, top: `calc(96px + ${i * 22}px)` }}
                  >
                    <div className="nq-row">
                      <p className="nq-label nq-num">
                        {tonight ? "Tonight" : mic.day} at {shortTime(mic.startTime)}
                      </p>
                      <p className="nq-ts nq-num">0{i + 1}</p>
                    </div>
                    <h3 className="nq-dl" data-vt-title>{cleanName(mic.openMic)}</h3>
                    <div className="nq-stack-foot">
                      <p className="nq-b" style={{ maxWidth: 560 }}>
                        {whereLabel(mic)}. {costLabel(mic) === "Not listed" ? "Cost not listed" : costLabel(mic)}
                        {stageLabel(mic) ? `, ${stageLabel(mic)} sets` : ""}.
                      </p>
                      <p className="nq-small">{mic.borough || sceneOf(mic)}</p>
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
      <Manifesto text="Every comic you *love* started with five shaky minutes at an open mic. Go get *yours.*">
        <div style={{ display: "grid", gap: 20, maxWidth: 680, justifySelf: "end" }} data-reveal>
          <p className="nq-bl">
            Comediq started in June 2024 as a Google Sheet kept by Adam Malev, a working NYC comedian who gets up 4 to 5 nights a week. Now it is where comics find mics, sign up and track their sets, and where audiences find shows, with 15,000+ visitors a month.
          </p>
          <Link to="/new/about" className="nq-link nq-ts" style={{ justifySelf: "start" }}>
            Meet the founder <ArrowRight size={22} aria-hidden="true" />
          </Link>
        </div>
      </Manifesto>
      <Tonight />
      <section className="nq-paper" aria-labelledby="nq-ways" style={{ padding: pad(60, 180) }}>
        <div className="nq-wrap" style={{ padding: 0, display: "grid", gap: "clamp(36px, 4.4vw, 56px)" }}>
          <div className="nq-head">
            <h2 id="nq-ways" className="nq-dxl" data-reveal="head">Four ways in.</h2>
            <p className="nq-b" data-reveal>Get up, go watch, run a room, or let us hand you the tickets. Same list, same people, one place.</p>
          </div>
          <WaysIn />
        </div>
      </section>
      <Blend from={C.paper} to={C.paper2} />
      <section className="nq-paper-2" aria-labelledby="nq-kind" style={{ padding: pad(80, 120) }}>
        <div className="nq-wrap nq-deck-grid" style={{ padding: 0 }}>
          <div style={{ display: "grid", gap: 20 }}>
            <h2 id="nq-kind" className="nq-dl" data-reveal="head">Votes, counted loudly.</h2>
            <p className="nq-bl" data-reveal>
              Every month the comics pick their favorite mic, and the winner gets the front page. Flick a card off the pile to see the next.
            </p>
          </div>
          <KindWords mics={mics} />
        </div>
      </section>
    </NewLayout>
  );
};

export default NewHome;
