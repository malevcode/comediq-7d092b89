import { useMemo, useRef } from "react";
import { Link } from "react-router-dom";
import { shortTime } from "./micData";
import { useAutoScroll } from "./useAutoScroll";
import type { OpenMic } from "@/types/openMic";

/**
 * An endless ticker of real rooms on the list, taken straight from the mic
 * data (Fluence's "integrations" logo strip, with venue names instead of
 * logos). Dec 30, 2026: no mic icons, and you can swipe or scroll it. Pauses on hover. With reduced motion it is a still row you can
 * scroll sideways. Screen readers get one plain sentence instead.
 */
const VenueTicker = ({ mics }: { mics: OpenMic[] }) => {
  // One mic per room (Dec 30, 2026): each chip shows the day and start time in
  // tiny type above the room's name and links to that mic's page.
  const picks = useMemo(() => {
    const seen = new Map<string, OpenMic>();
    mics.forEach((m) => {
      const name = (m.venueName || "").trim();
      if (name && m.slug && !seen.has(name.toLowerCase())) seen.set(name.toLowerCase(), m);
    });
    // Stable, not random: a simple hash order so neighbours vary.
    return Array.from(seen.values())
      .sort((x, y) => {
        const a = x.venueName.trim(), b = y.venueName.trim();
        return (a.length * 7 + a.charCodeAt(0)) % 13 - ((b.length * 7 + b.charCodeAt(0)) % 13) || a.localeCompare(b);
      })
      .slice(0, 24);
  }, [mics]);
  const boxRef = useRef<HTMLDivElement>(null);
  useAutoScroll(boxRef, picks.length);

  if (picks.length < 4) return null;
  const Row = ({ hidden }: { hidden?: boolean }) => (
    <ul className="nq-ticker-row nq-venue-row" aria-hidden={hidden || undefined}>
      {picks.map((m) => (
        <li key={m.uniqueIdentifier}>
          <Link to={`/mic/${m.slug}`} tabIndex={hidden ? -1 : undefined} className="nq-venue-chip">
            <small>{(m.day || "").slice(0, 3)} {m.startTime ? shortTime(m.startTime) : ""}</small>
            <span>{m.venueName.trim()}</span>
          </Link>
        </li>
      ))}
    </ul>
  );
  return (
    <div ref={boxRef} className="nq-ticker nq-ticker-scroll" aria-label="Rooms on Comediq" role="region">
      <div className="nq-ticker-track">
        <Row />
        <Row hidden />
      </div>
    </div>
  );
};

export default VenueTicker;
