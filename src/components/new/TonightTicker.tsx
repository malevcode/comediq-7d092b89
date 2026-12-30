import { Link } from "react-router-dom";
import type { OpenMic } from "@/types/openMic";
import { pickTonight, shortTime } from "./micData";
import { MicGlyph } from "./MicGlyph";

/**
 * The marquee: an endless strip of tonight's New York mics (start time and
 * venue). Tap one to open it. Pauses on hover and on keyboard focus. With
 * reduced motion it sits still and scrolls sideways.
 */
const TonightTicker = ({ mics }: { mics: OpenMic[] }) => {
  const picks = pickTonight(mics, 14);
  if (picks.length < 4) return null;
  const Row = ({ hidden }: { hidden?: boolean }) => (
    <ul className="nq-ticker-row nq-tonight-row" aria-hidden={hidden || undefined}>
      {picks.map((m) => (
        <li key={m.uniqueIdentifier}>
          <Link to={`/mic/${m.slug}`} tabIndex={hidden ? -1 : undefined} className="nq-tonight-chip">
            <MicGlyph size={18} />
            <strong>{shortTime(m.startTime)}</strong>
            <span>{m.venueName}</span>
          </Link>
        </li>
      ))}
    </ul>
  );
  return (
    <section id="tonight" className="nq-tonight-ticker" aria-label="Tonight's mics in New York">
      <div className="nq-ticker nq-ticker-live">
        <div className="nq-ticker-track">
          <Row />
          <Row hidden />
        </div>
      </div>
    </section>
  );
};

export default TonightTicker;
