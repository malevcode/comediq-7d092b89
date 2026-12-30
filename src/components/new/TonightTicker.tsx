import { useRef } from "react";
import { useAutoScroll } from "./useAutoScroll";
import { Link } from "react-router-dom";
import type { OpenMic } from "@/types/openMic";
import { pickTonight, shortTime } from "./micData";

/**
 * The marquee: an endless strip of tonight's New York mics (start time and
 * venue). Tap one to open it.
 *
 * Dec 30, 2026: it is a real scroll box now, so people can swipe or scroll
 * it themselves. A small loop nudges it along when nobody is touching it,
 * and pauses on hover, focus, touch, and for a few seconds after a swipe.
 * The list is printed twice so the loop can jump back without a seam.
 * With reduced motion it never moves on its own.
 */
const TonightTicker = ({ mics }: { mics: OpenMic[] }) => {
  const picks = pickTonight(mics, 14);
  const boxRef = useRef<HTMLDivElement>(null);

  useAutoScroll(boxRef, picks.length);

  if (picks.length < 4) return null;
  const Row = ({ hidden }: { hidden?: boolean }) => (
    <ul className="nq-ticker-row nq-tonight-row" aria-hidden={hidden || undefined}>
      {picks.map((m) => (
        <li key={m.uniqueIdentifier}>
          <Link to={`/mic/${m.slug}`} tabIndex={hidden ? -1 : undefined} className="nq-tonight-chip">
            <strong>{shortTime(m.startTime)}</strong>
            <span>{m.venueName}</span>
          </Link>
        </li>
      ))}
    </ul>
  );
  return (
    <section id="tonight" className="nq-tonight-ticker" aria-label="Tonight's mics in New York">
      <div ref={boxRef} className="nq-ticker nq-ticker-scroll">
        <div className="nq-ticker-track">
          <Row />
          <Row hidden />
        </div>
      </div>
    </section>
  );
};

export default TonightTicker;
