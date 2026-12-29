import { useEffect, useMemo, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { ArrowRight } from "lucide-react";
import SEO from "@/components/SEO";
import NewLayout from "@/components/new/NewLayout";
import Blend, { C } from "@/components/new/Blend";
import { useFinePointer, useReducedMotion } from "@/components/new/motion";
import { MIC_OF_THE_MONTH_WINNER } from "@/config/micOfTheMonth";
import type { OpenMic } from "@/types/openMic";
import { costText, leadPrice } from "@/components/new/money";
import { SectionLabel } from "@/components/new/MicGlyph";
import {
  DAYS,
  byStart,
  cleanName,
  micColour,
  nyNow,
  sceneOf,
  shortTime,
  stageLabel,
  useNewSiteMics,
  verifiedDate,
  whereLabel,
} from "@/components/new/micData";

const PAGE = 30;
const SCENES = ["All scenes", "New York", "Hudson Valley", "Los Angeles", "Austin"];

/** The card that follows the mouse over the list (Kringle's hover peek). */
const Peek = ({ mic, show }: { mic: OpenMic | null; show: boolean }) => {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    let x = 0;
    let y = 0;
    let tx = 0;
    let ty = 0;
    let raf = 0;
    const loop = () => {
      x += (tx - x) * 0.22;
      y += (ty - y) * 0.22;
      el.style.transform = `translate(${x}px, ${y}px)`;
      raf = Math.abs(tx - x) + Math.abs(ty - y) > 0.5 ? requestAnimationFrame(loop) : 0;
    };
    const onMove = (e: PointerEvent) => {
      const w = 260;
      tx = Math.min(window.innerWidth - w - 16, e.clientX + 24);
      ty = Math.min(window.innerHeight - 220, e.clientY + 16);
      if (!raf) raf = requestAnimationFrame(loop);
    };
    window.addEventListener("pointermove", onMove, { passive: true });
    return () => {
      window.removeEventListener("pointermove", onMove);
      if (raf) cancelAnimationFrame(raf);
    };
  }, []);
  const colour = mic ? micColour(mic) : { bg: "#1E4894", ink: "#fff" };
  return (
    <div ref={ref} className="nq-peek" data-show={show && !!mic} aria-hidden="true" style={{ background: colour.bg, color: colour.ink }}>
      {mic ? (
        <div style={{ display: "grid", gap: 10 }}>
          <p className="nq-dm nq-display nq-num">{shortTime(mic.startTime)}</p>
          <p className="nq-label">{mic.day}s</p>
          <p className="nq-label nq-num">{costText(mic)}{stageLabel(mic) ? ` · ${stageLabel(mic)} sets` : ""}</p>
          <p className="nq-small">{mic.venueType || "Venue"}{mic.neighborhood ? ` in ${mic.neighborhood}` : ""}</p>
        </div>
      ) : null}
    </div>
  );
};

const NewWork = () => {
  const { mics, stats, isLoading } = useNewSiteMics();
  const fine = useFinePointer();
  const reduce = useReducedMotion();
  const today = DAYS[nyNow().getDay()];
  const [day, setDay] = useState<string>(today);
  const [scene, setScene] = useState("All scenes");
  const [limit, setLimit] = useState(PAGE);
  const [hovered, setHovered] = useState<OpenMic | null>(null);

  const list = useMemo(
    () =>
      mics
        .filter((m) => day === "Every day" || m.day === day)
        .filter((m) => scene === "All scenes" || sceneOf(m) === scene)
        .sort((a, b) => byStart(a, b) || cleanName(a.openMic).localeCompare(cleanName(b.openMic))),
    [mics, day, scene],
  );

  useEffect(() => setLimit(PAGE), [day, scene]);

  const wall = useMemo(() => {
    const winner = mics.find((m) => m.uniqueIdentifier === MIC_OF_THE_MONTH_WINNER?.micId);
    const recent = [...mics]
      .filter((m) => m !== winner && m.status === "verified" && (m.lastVerifiedAt || m.lastConfirmedAt))
      .sort((a, b) => new Date(b.lastVerifiedAt || b.lastConfirmedAt || 0).getTime() - new Date(a.lastVerifiedAt || a.lastConfirmedAt || 0).getTime())
      .slice(0, winner ? 2 : 3);
    return winner ? [winner, ...recent] : recent;
  }, [mics]);

  const showPeek = fine && !reduce;

  return (
    <NewLayout>
      <SEO
        title="All Comedy Open Mics | Comediq"
        description="Every comedy open mic on Comediq, by day and scene. Hover a name for a quick peek, or click in for the room, the cost and how to sign up."
        noindex
      />
      <section className="nq-paper" style={{ padding: "clamp(120px, 14vw, 180px) var(--nq-pad-x) clamp(40px, 5.6vw, 72px)" }}>
        <div className="nq-wrap" style={{ padding: 0, display: "grid", gap: 24 }}>
          <SectionLabel>Every room on the list</SectionLabel>
          <h1 className="nq-dxl">
            Mics<sup className="nq-ts nq-num" style={{ verticalAlign: "super", marginLeft: 6 }}>({isLoading ? "…" : stats.mics})</sup>
          </h1>
          <p className="nq-bl" style={{ maxWidth: 640 }} data-reveal>
            Every room on Comediq. {showPeek ? "Hover a name for a quick peek, or click in for the whole story." : "Tap a name for the room, the cost and how to sign up."}
          </p>
        </div>
      </section>

      <section className="nq-paper" aria-label="Mic list" style={{ padding: "0 var(--nq-pad-x) clamp(72px, 9.4vw, 120px)" }}>
        <div className="nq-wrap" style={{ padding: 0, display: "grid", gap: 24 }}>
          <div className="nq-filters" role="group" aria-label="Pick a day">
            {[...DAYS.slice(1), DAYS[0], "Every day"].map((d) => (
              <button
                key={d}
                type="button"
                className="nq-btn2"
                aria-pressed={day === d}
                onClick={() => setDay(d)}
              >
                {d === today ? `${d} (today)` : d}
              </button>
            ))}
            <label className="nq-sr" htmlFor="nq-scene">Scene</label>
            <select id="nq-scene" className="nq-select" value={scene} onChange={(e) => setScene(e.target.value)}>
              {SCENES.map((s) => (
                <option key={s}>{s}</option>
              ))}
            </select>
          </div>
          <p className="nq-label nq-muted" aria-live="polite">
            {isLoading ? "Loading the list" : `${list.length} ${list.length === 1 ? "mic" : "mics"}`}
          </p>
          <ul className="nq-index" data-stagger style={{ listStyle: "none", margin: 0, padding: 0 }} onPointerLeave={() => setHovered(null)}>
            {list.slice(0, limit).map((mic) => (
              <li key={mic.uniqueIdentifier} data-reveal="fade">
                <Link
                  to={`/new/work/${mic.slug}`}
                  className="nq-index-row"
                  data-vt="mic"
                  onPointerEnter={() => showPeek && setHovered(mic)}
                  onFocus={() => setHovered(null)}
                >
                  <span className="nq-label nq-num">{shortTime(mic.startTime)}</span>
                  <span className="nq-index-name" data-vt-title>{cleanName(mic.openMic)}</span>
                  <span className="nq-index-meta nq-b nq-muted">
                    {whereLabel(mic)}
                    {" · "}
                    <span className="nq-index-cost">{leadPrice(mic)?.price ?? costText(mic)}</span>
                  </span>
                  <span className="nq-index-scene nq-small nq-muted">{sceneOf(mic)}</span>
                </Link>
              </li>
            ))}
          </ul>
          {!isLoading && list.length === 0 ? <p className="nq-bl">No mics on the list for that day and scene yet.</p> : null}
          {list.length > limit ? (
            <button type="button" className="nq-btn nq-btn-2" style={{ justifySelf: "start" }} onClick={() => setLimit((l) => l + PAGE)}>
              Show {Math.min(PAGE, list.length - limit)} more
            </button>
          ) : null}
        </div>
      </section>

      {wall.length ? (
        <>
        <Blend from={C.paper} to={C.paper2} />
        <section className="nq-paper-2" aria-labelledby="nq-wall" style={{ padding: "clamp(40px, 5vw, 64px) var(--nq-pad-x) clamp(88px, 12.5vw, 160px)" }}>
          <div className="nq-wrap" style={{ padding: 0, display: "grid", gap: "clamp(32px, 4.4vw, 56px)" }}>
            <div style={{ display: "grid", gap: 14 }}>
              <SectionLabel>Recently checked</SectionLabel>
              <h2 id="nq-wall" className="nq-dl" data-reveal="head">Up close.</h2>
            </div>
            <div className="nq-wall" data-stagger>
              {wall.map((mic, i) => {
                const colour = micColour(mic);
                const isWinner = mic.uniqueIdentifier === MIC_OF_THE_MONTH_WINNER?.micId;
                return (
                  <Link key={mic.uniqueIdentifier} to={`/new/work/${mic.slug}`} className="nq-wall-card nq-glass" data-reveal="card" data-vt="mic" style={{ "--nq-accent": colour.bg === "#FFFFFF" ? "#8FC2F5" : colour.bg } as React.CSSProperties}>
                    <p className="nq-label">
                      {isWinner ? `${MIC_OF_THE_MONTH_WINNER?.month} Mic of the Month` : `Checked ${verifiedDate(mic)}`}
                    </p>
                    <div style={{ display: "grid", gap: 10 }}>
                      <h3 className="nq-dm" data-vt-title>{cleanName(mic.openMic)}</h3>
                      <p className="nq-b">
                        <strong className="nq-num">{mic.day}s at {shortTime(mic.startTime)}</strong>, {whereLabel(mic)}. {costText(mic)}.
                      </p>
                    </div>
                    <span className="nq-cardcta">
                      See the mic <ArrowRight size={16} aria-hidden="true" />
                    </span>
                  </Link>
                );
              })}
            </div>
          </div>
        </section>
        </>
      ) : null}
      {showPeek ? <Peek mic={hovered} show={!!hovered} /> : null}
    </NewLayout>
  );
};

export default NewWork;
