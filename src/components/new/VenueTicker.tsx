import { useMemo, useRef } from "react";
import { useAutoScroll } from "./useAutoScroll";
import type { OpenMic } from "@/types/openMic";

/**
 * An endless ticker of real rooms on the list, taken straight from the mic
 * data (Fluence's "integrations" logo strip, with venue names instead of
 * logos). Dec 30, 2026: no mic icons, and you can swipe or scroll it. Pauses on hover. With reduced motion it is a still row you can
 * scroll sideways. Screen readers get one plain sentence instead.
 */
const VenueTicker = ({ mics }: { mics: OpenMic[] }) => {
  const venues = useMemo(() => {
    const seen = new Map<string, string>();
    mics.forEach((m) => {
      const name = (m.venueName || "").trim();
      if (name && !seen.has(name.toLowerCase())) seen.set(name.toLowerCase(), name);
    });
    // Stable, not random: alphabetical by a simple hash so neighbours vary.
    return Array.from(seen.values())
      .sort((a, b) => (a.length * 7 + a.charCodeAt(0)) % 13 - ((b.length * 7 + b.charCodeAt(0)) % 13) || a.localeCompare(b))
      .slice(0, 24);
  }, [mics]);
  const boxRef = useRef<HTMLDivElement>(null);
  useAutoScroll(boxRef, venues.length);

  if (venues.length < 4) return null;
  const Row = ({ hidden }: { hidden?: boolean }) => (
    <ul className="nq-ticker-row" aria-hidden={hidden || undefined}>
      {venues.map((v) => (
        <li key={v}>
          {v}
        </li>
      ))}
    </ul>
  );
  return (
    <div ref={boxRef} className="nq-ticker nq-ticker-scroll" tabIndex={0} role="region" aria-label="Rooms on Comediq">
      <p className="nq-sr">Some of the rooms on Comediq: {venues.slice(0, 12).join(", ")}.</p>
      <div className="nq-ticker-track" aria-hidden="true">
        <Row />
        <Row hidden />
      </div>
    </div>
  );
};

export default VenueTicker;
