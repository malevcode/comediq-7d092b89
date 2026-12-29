import { useMemo } from "react";
import { Link, useParams } from "react-router-dom";
import { ArrowLeft, ArrowRight } from "lucide-react";
import SEO from "@/components/SEO";
import NewLayout from "@/components/new/NewLayout";
import { NotFoundBody } from "@/pages/new/NewNotFound";
import Blend, { C } from "@/components/new/Blend";
import { MIC_OF_THE_MONTH_WINNER } from "@/config/micOfTheMonth";
import { leadPrice, money } from "@/components/new/money";
import { SectionLabel } from "@/components/new/MicGlyph";
import {
  DAYS,
  byStart,
  cleanName,
  costLabel,
  linkIn,
  micColour,
  sceneOf,
  shortTime,
  signupLabel,
  stageLabel,
  useNewSiteMics,
  verifiedDate,
  whereLabel,
} from "@/components/new/micData";

const FREQUENCY: Record<string, string> = {
  weekly: "Every week",
  bi_weekly: "Every other week",
  "1st_of_month": "First of the month",
  "3rd_of_month": "Third of the month",
  "4th_of_month": "Fourth of the month",
  last_of_month: "Last of the month",
  one_off: "One night only",
  custom: "Custom schedule",
};

/** One mic, styled like a Kringle case study: poster, story, numbers, next up. */
const NewMic = () => {
  const { slug } = useParams();
  const { mics, isLoading } = useNewSiteMics();
  const mic = mics.find((m) => m.slug === slug);

  const next = useMemo(() => {
    if (!mic) return null;
    const ordered = [...mics].sort((a, b) => DAYS.indexOf(a.day) - DAYS.indexOf(b.day) || byStart(a, b));
    const i = ordered.indexOf(mic);
    const sameScene = ordered.slice(i + 1).concat(ordered.slice(0, i)).find((m) => sceneOf(m) === sceneOf(mic));
    return sameScene ?? null;
  }, [mic, mics]);

  if (isLoading) {
    return (
      <NewLayout>
        <div style={{ minHeight: "80vh", padding: "160px var(--nq-pad-x)" }}>
          <p className="nq-bl" aria-live="polite">Loading the mic</p>
        </div>
      </NewLayout>
    );
  }

  if (!mic) {
    return (
      <NewLayout>
        <SEO title="Mic not found | Comediq" description="That mic is not on the list anymore." noindex />
        <NotFoundBody />
      </NewLayout>
    );
  }

  const colour = micColour(mic);
  const name = cleanName(mic.openMic);
  const signup = signupLabel(mic);
  const signupLink = mic.signupUrl || linkIn(signup);
  const stage = stageLabel(mic);
  const isWinner = mic.uniqueIdentifier === MIC_OF_THE_MONTH_WINNER?.micId;
  const checked = verifiedDate(mic);

  const meta = [
    { k: "Venue", v: mic.venueName || "Not listed" },
    { k: "When", v: `${mic.day}s, ${shortTime(mic.startTime)}${mic.latestEndTime ? ` to ${shortTime(mic.latestEndTime)}` : ""}` },
    { k: "Where", v: [mic.neighborhood, mic.borough || sceneOf(mic)].filter(Boolean).join(", ") || sceneOf(mic) },
    { k: "Host", v: mic.hosts || mic.instagramHandle || "Not listed" },
  ];

  const stats = [
    { v: shortTime(mic.startTime), label: "start time" },
    { v: stage || "Ask", label: "on stage" },
    { v: costLabel(mic) === "Not listed" ? "Ask" : money(costLabel(mic)), label: "to get up" },
  ];

  return (
    <NewLayout>
      <SEO
        title={`${name} at ${mic.venueName} | Comediq`}
        description={`${name}: ${mic.day}s at ${shortTime(mic.startTime)}, ${whereLabel(mic)}. Cost, stage time and how to sign up.`}
        noindex
      />
      <section
        className={colour.ink === "#FFFFFF" ? "nq-on-dark" : undefined}
        style={{ background: colour.bg, color: colour.ink, padding: "clamp(120px, 11.7vw, 150px) var(--nq-pad-x) clamp(40px, 5vw, 64px)", viewTransitionName: "nq-mic-card" } as React.CSSProperties}
      >
        <div className="nq-wrap" style={{ padding: 0, display: "grid", gap: "clamp(28px, 4vw, 48px)" }}>
          <Link to="/new/work" className="nq-link nq-label" style={{ justifySelf: "start" }}>
            <ArrowLeft size={16} aria-hidden="true" /> All mics
          </Link>
          <SectionLabel tone={colour.ink === "#FFFFFF" ? "dark" : "light"}>{sceneOf(mic)} open mic</SectionLabel>
          {isWinner ? <p className="nq-label">{MIC_OF_THE_MONTH_WINNER?.month} Mic of the Month, {MIC_OF_THE_MONTH_WINNER?.votes} votes</p> : null}
          <h1 className="nq-dxl" style={{ overflowWrap: "anywhere", viewTransitionName: "nq-mic-title" } as React.CSSProperties}>{name}</h1>
          {/* Key numbers first: when it starts and what it costs. */}
          <div className="nq-mic-keys">
            <p><span className="nq-small">Starts</span><b className="nq-num">{shortTime(mic.startTime)}</b></p>
            <p><span className="nq-small">To get up</span><b className="nq-num">{leadPrice(mic)?.price ?? (costLabel(mic) === "Not listed" ? "Ask" : money(costLabel(mic)))}</b></p>
            {stage ? <p><span className="nq-small">On stage</span><b className="nq-num">{stage}</b></p> : null}
          </div>
          <p className="nq-ts" style={{ maxWidth: 980 }}>
            {FREQUENCY[mic.frequency] ?? "Every week"} on {mic.day} at {shortTime(mic.startTime)}, {whereLabel(mic)}.
          </p>
          <dl className="nq-meta-grid" style={{ margin: 0 }} data-reveal="fade">
            {meta.map((item) => (
              <div key={item.k}>
                <dt className="nq-small">{item.k}</dt>
                <dd className="nq-label">{item.v}</dd>
              </div>
            ))}
          </dl>
        </div>
      </section>

      <Blend from={colour.bg} to={C.paper} />
      <section className="nq-paper" style={{ padding: "clamp(48px, 8vw, 120px) var(--nq-pad-x) clamp(72px, 9.4vw, 120px)" }}>
        <div className="nq-wrap nq-story" style={{ padding: 0 }} data-stagger>
          <div data-reveal>
            <h2 className="nq-ts">The room</h2>
            <p className="nq-dm nq-display">
              {mic.venueType && mic.venueType !== "Other" ? `A ${mic.venueType.toLowerCase()}` : "A room"}
              {mic.location ? ` at ${mic.location}` : ""}.
            </p>
          </div>
          <div data-reveal>
            <h2 className="nq-ts">How to get up</h2>
            <div style={{ display: "grid", gap: 16 }}>
              <p className="nq-dm nq-display" style={{ overflowWrap: "anywhere" }}>{signup}</p>
              {mic.otherRules ? <p className="nq-bl nq-muted">{mic.otherRules}</p> : null}
              {signupLink ? (
                <a href={signupLink} target="_blank" rel="noopener noreferrer" className="nq-link" style={{ justifySelf: "start" }}>
                  Open the sign-up link <ArrowRight size={18} aria-hidden="true" />
                </a>
              ) : null}
            </div>
          </div>
        </div>
      </section>

      <Blend from={C.paper} to={colour.bg} />
      <section
        className={colour.ink === "#FFFFFF" ? "nq-on-dark" : undefined}
        style={{ background: colour.bg, color: colour.ink, padding: "clamp(40px, 6vw, 80px) var(--nq-pad-x) clamp(72px, 9.4vw, 120px)" }}
      >
        <div className="nq-wrap" style={{ padding: 0, display: "grid", gap: "clamp(40px, 5vw, 64px)" }}>
          <p className="nq-dl nq-display" style={{ maxWidth: 1000 }} data-reveal="head">
            {checked ? `Last checked ${checked}.` : "Details from the Comediq list."} Spotted something wrong? Tell us and we fix it.
          </p>
          <div className="nq-stats" data-stagger>
            {stats.map((s) => (
              <div key={s.label} data-reveal="card">
                <p className="nq-dl nq-display nq-num" style={{ overflowWrap: "anywhere" }}>{s.v}</p>
                <p className="nq-b">{s.label}</p>
              </div>
            ))}
          </div>
          <div style={{ display: "flex", flexWrap: "wrap", gap: 16, alignItems: "center" }}>
            <Link to={`/mic/${mic.slug}`} className="nq-btn">
              Full mic page and sign-up
            </Link>
            <Link to="/new/contact" className="nq-btn nq-btn-2">
              Report a change
            </Link>
          </div>
        </div>
      </section>

      {next ? (
        <>
        <Blend from={colour.bg} to={C.paper} />
        <section className="nq-paper" style={{ padding: "clamp(32px, 4vw, 56px) var(--nq-pad-x) clamp(88px, 11vw, 140px)" }}>
          <div className="nq-wrap" style={{ padding: 0, display: "grid", gap: 16 }} data-reveal>
            <p className="nq-label nq-muted">Next up</p>
            <Link to={`/new/work/${next.slug}`} className="nq-dxl nq-display" style={{ overflowWrap: "anywhere" }}>
              {cleanName(next.openMic)} <ArrowRight size={48} aria-hidden="true" style={{ display: "inline", verticalAlign: "middle" }} />
            </Link>
            <p className="nq-b nq-muted">{next.day}s at {shortTime(next.startTime)}, {whereLabel(next)}</p>
          </div>
        </section>
        </>
      ) : null}
    </NewLayout>
  );
};

export default NewMic;
