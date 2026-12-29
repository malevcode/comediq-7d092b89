import { useState } from "react";
import { Link } from "react-router-dom";
import { ArrowRight } from "lucide-react";
import SEO from "@/components/SEO";
import NewLayout from "@/components/new/NewLayout";
import StickerBoard from "@/components/new/StickerBoard";
import Starburst from "@/components/new/Starburst";
import Blend, { C } from "@/components/new/Blend";
import { useFinePointer } from "@/components/new/motion";
import { INSTAGRAM_MALEV, useNewSiteMics } from "@/components/new/micData";
import { MIC_OF_THE_MONTH_WINNER } from "@/config/micOfTheMonth";
import { SectionLabel } from "@/components/new/MicGlyph";
import Counter from "@/components/new/Counter";

const PHOTOS = [
  { src: "/landing/proof-2.jpg", alt: "A comedian mid-set in front of neon letters" },
  { src: "/landing/watch.jpg", alt: "An audience laughing at a candlelit comedy show" },
  { src: "/landing/proof-4.jpg", alt: "A comedian with a microphone in front of poster art" },
  { src: "/landing/proof-1.jpg", alt: "Friends laughing on a couch at a show" },
  { src: "/landing/proof-3.jpg", alt: "A comedian on stage with a drink in the foreground" },
];

const STACKED = [
  "translate(-50%, -50%) rotate(-8deg)",
  "translate(-46%, -52%) rotate(5deg)",
  "translate(-54%, -48%) rotate(-2deg)",
  "translate(-50%, -50%) rotate(9deg)",
  "translate(-50%, -50%) rotate(-4deg)",
];
const SPREAD = [
  "translate(-190%, -46%) rotate(-10deg)",
  "translate(-120%, -56%) rotate(-4deg)",
  "translate(-50%, -50%) rotate(1deg)",
  "translate(20%, -56%) rotate(5deg)",
  "translate(90%, -46%) rotate(10deg)",
];

/** Stack of photos that fans out on hover (Kringle's studio snapshots). */
const PhotoDeck = () => {
  const fine = useFinePointer();
  const [spread, setSpread] = useState(false);
  return (
    <div
      className="nq-photo-deck"
      onPointerEnter={(e) => e.pointerType === "mouse" && setSpread(true)}
      onPointerLeave={(e) => e.pointerType === "mouse" && setSpread(false)}
    >
      {PHOTOS.map((p, i) => (
        <figure key={p.src} style={{ transform: spread ? SPREAD[i] : STACKED[i], zIndex: i + 1 }}>
          <img src={p.src} alt={p.alt} loading={i > 1 ? "lazy" : undefined} />
        </figure>
      ))}
      {!fine ? (
        <button type="button" className="nq-btn nq-btn-2 nq-photo-spread" aria-pressed={spread} onClick={() => setSpread((s) => !s)}>
          {spread ? "Stack them" : "Spread them out"}
        </button>
      ) : (
        <p className="nq-small nq-muted nq-photo-spread">Hover to spread</p>
      )}
    </div>
  );
};

const VALUES = [
  { text: "Everyone gets a spot.", bg: "#8FC2F5", ink: "#0C1D3D", x: 0.06, y: 0.08, tilt: -4 },
  { text: "By comics, for comics.", bg: "#FFFFFF", ink: "#0C1D3D", x: 0.82, y: 0.14, tilt: 3 },
  { text: "Free to browse.", bg: "#1E4894", ink: "#FFFFFF", x: 0.3, y: 0.46, tilt: -2 },
  { text: "Every room counts.", bg: "#F4EDE1", ink: "#0C1D3D", x: 0.9, y: 0.62, tilt: 5 },
  { text: "Show up, then show up again.", bg: "#FFFFFF", ink: "#1E4894", x: 0.12, y: 0.92, tilt: -3 },
];

const NewAbout = () => {
  const { stats, isLoading } = useNewSiteMics();
  return (
    <NewLayout>
      <SEO
        title="About Comediq | Built by a Working NYC Comic"
        description="Comediq started in June 2024 as a Google Sheet kept by Adam Malev, a working NYC comedian. Now 15,000+ visitors a month use it to find open mics and shows."
        noindex
      />
      <section className="nq-paper" style={{ padding: "clamp(120px, 12.5vw, 160px) var(--nq-pad-x) clamp(32px, 4.7vw, 60px)" }}>
        <div className="nq-wrap" style={{ padding: 0, display: "grid", gap: 28 }}>
          <SectionLabel>About Comediq</SectionLabel>
          <h1 className="nq-dxl" style={{ maxWidth: 1100 }}>Built by a comic who is out every night.</h1>
          <p className="nq-bl" style={{ maxWidth: 700 }} data-reveal>
            Comediq started in June 2024 as a Google Sheet of where to get up in New York. Adam Malev, a working NYC comedian, kept it. It grew into the place comics find mics and audiences find shows, with 15,000+ visitors a month.
          </p>
          <div style={{ display: "flex", flexWrap: "wrap", gap: 16, alignItems: "center" }}>
            <Link to="/new/work" className="nq-btn">
              See the mics
            </Link>
            <a href="#founder" className="nq-link">
              Meet the founder
            </a>
          </div>
          <PhotoDeck />
        </div>
      </section>

      <section className="nq-paper" aria-label="A comedy room" style={{ padding: "clamp(24px, 3vw, 40px) var(--nq-pad-x) clamp(72px, 9.4vw, 120px)" }}>
        <figure className="nq-wrap" data-reveal="card" style={{ padding: 0, margin: "0 auto", display: "grid", gap: 12 }}>
          <div style={{ borderRadius: 24, overflow: "hidden", border: "2px solid var(--nq-ink)", aspectRatio: "16 / 8" }}>
            <img src="/landing/hero.jpg" alt="A comedy crowd facing an empty stage and microphone" loading="lazy" style={{ width: "100%", height: "100%", objectFit: "cover" }} />
          </div>
          <figcaption style={{ display: "flex", flexWrap: "wrap", gap: "4px 16px", justifyContent: "space-between" }}>
            <span className="nq-label">Where every listing leads</span>
            <span className="nq-small nq-muted">An empty stage, a mic, and a room waiting for the next name.</span>
          </figcaption>
        </figure>
      </section>

      <section className="nq-paper" aria-labelledby="nq-numbers" style={{ padding: "clamp(24px, 3vw, 40px) var(--nq-pad-x) clamp(72px, 9.4vw, 120px)" }}>
        <div className="nq-wrap" style={{ padding: 0, display: "grid", gap: 40 }}>
          <div style={{ display: "grid", gap: 14 }}>
            <SectionLabel>By the numbers</SectionLabel>
            <h2 id="nq-numbers" className="nq-dl" data-reveal="head">Comediq, by numbers.</h2>
          </div>
          <div className="nq-bento" data-stagger>
            <div data-reveal="card" className="nq-span2 nq-rows2 nq-glass-blue">
              <p className="nq-ts">the year it started, as a Google Sheet</p>
              <p className="nq-dxl nq-display nq-num">2024</p>
              <ul style={{ listStyle: "none", margin: 0, padding: 0, display: "grid", gap: 8 }}>
                <li className="nq-small">June 2024 · one Google Sheet</li>
                <li className="nq-small">Now · four scenes, 15,000+ visitors a month</li>
              </ul>
            </div>
            <div data-reveal="card" className="nq-span2 nq-glass">
              <p className="nq-dxl nq-display nq-num" style={{ color: "var(--nq-blue)" }}><Counter value={15000} suffix="+" /></p>
              <p className="nq-b">visitors a month</p>
            </div>
            <div data-reveal="card" className="nq-glass">
              <p className="nq-dl nq-display nq-num">{isLoading ? "…" : <Counter value={stats.mics} />}</p>
              <p className="nq-b">mics on the list right now</p>
            </div>
            <div data-reveal="card" className="nq-glass">
              <p className="nq-dl nq-display nq-num">{isLoading ? "…" : <Counter value={stats.venues} />}</p>
              <p className="nq-b">different rooms</p>
            </div>
            <div data-reveal="card" className="nq-glass-sky">
              <p className="nq-dl nq-display">4 to 5</p>
              <p className="nq-b">nights a week the founder is on stage</p>
            </div>
            <div data-reveal="card" className="nq-span2 nq-glass">
              <p className="nq-dl nq-display">NYC, Hudson Valley, LA, Austin</p>
              <p className="nq-b">the scenes Comediq covers</p>
            </div>
            {MIC_OF_THE_MONTH_WINNER ? (
              <div data-reveal="card" className="nq-glass">
                <p className="nq-dl nq-display nq-num">{MIC_OF_THE_MONTH_WINNER.votes}</p>
                <p className="nq-b">votes for {MIC_OF_THE_MONTH_WINNER.month}'s Mic of the Month</p>
              </div>
            ) : null}
          </div>
        </div>
      </section>

      <Blend from={C.paper} to={C.ink} />
      <section className="nq-inkbg nq-on-dark" aria-labelledby="nq-values" style={{ padding: "clamp(32px, 4vw, 56px) var(--nq-pad-x) clamp(40px, 5vw, 64px)" }}>
        <div className="nq-wrap" style={{ padding: 0, display: "grid", gap: 32 }}>
          <div className="nq-head">
            <div style={{ display: "grid", gap: 14 }}>
              <SectionLabel tone="dark">Values</SectionLabel>
              <h2 id="nq-values" className="nq-dl" data-reveal="head">What we believe.</h2>
            </div>
            <p className="nq-bl" style={{ color: "rgba(255,255,255,0.86)" }}>Go on, drag them around.</p>
          </div>
          <StickerBoard stickers={VALUES} />
        </div>
      </section>

      <Blend from={C.ink} to={C.paper} />
      <section id="founder" className="nq-paper" aria-labelledby="nq-founder" style={{ padding: "clamp(32px, 4vw, 56px) var(--nq-pad-x) clamp(72px, 9.4vw, 120px)" }}>
        <div className="nq-wrap" style={{ padding: 0, display: "grid", gap: 40 }}>
          <div className="nq-head">
            <div style={{ display: "grid", gap: 14 }}>
              <SectionLabel>Who builds it</SectionLabel>
              <h2 id="nq-founder" className="nq-dl" data-reveal="head">The founder.</h2>
            </div>
            <p className="nq-bl">One comic builds Comediq. The hosts and comics who send fixes keep it honest.</p>
          </div>
          <div className="nq-founder" data-reveal="card">
            <Starburst fill="#1E4894" ink="#FFFFFF" spikes={22} size="clamp(2.5rem, 6vw, 4rem)" style={{ width: "min(100%, 320px)" }}>
              AM
            </Starburst>
            <div style={{ display: "grid", gap: 12 }}>
              <h3 className="nq-dm">Adam Malev</h3>
              <p className="nq-bl">Founder, and a working NYC stand-up comedian.</p>
              <p className="nq-b nq-muted" style={{ maxWidth: 560 }}>
                On stage 4 to 5 nights a week. Started Comediq as a Google Sheet in June 2024.
              </p>
              <a href={INSTAGRAM_MALEV} target="_blank" rel="noopener noreferrer" className="nq-link" style={{ justifySelf: "start" }}>
                Instagram @malevcomedy <ArrowRight size={18} aria-hidden="true" />
              </a>
            </div>
          </div>
        </div>
      </section>
    </NewLayout>
  );
};

export default NewAbout;
