import { useEffect, useRef } from "react";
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

  useEffect(() => {
    const box = boxRef.current;
    if (!box) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    let raf = 0;
    let pausedUntil = 0;
    let held = false;
    let pos = box.scrollLeft;
    const tick = (now: number) => {
      const half = box.scrollWidth / 2;
      if (!held && now > pausedUntil && half > box.clientWidth) {
        pos += 0.5;
        if (pos >= half) pos -= half;
        box.scrollLeft = pos;
      } else {
        pos = box.scrollLeft;
        if (half > 0 && pos >= half) { pos -= half; box.scrollLeft = pos; }
      }
      raf = requestAnimationFrame(tick);
    };
    const hold = () => { held = true; };
    const release = () => { held = false; pausedUntil = performance.now() + 2500; };
    const nudge = () => { pausedUntil = performance.now() + 2500; };
    box.addEventListener("pointerenter", hold);
    box.addEventListener("pointerleave", release);
    box.addEventListener("touchstart", hold, { passive: true });
    box.addEventListener("touchend", release);
    box.addEventListener("wheel", nudge, { passive: true });
    box.addEventListener("focusin", hold);
    box.addEventListener("focusout", release);
    raf = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(raf);
      box.removeEventListener("pointerenter", hold);
      box.removeEventListener("pointerleave", release);
      box.removeEventListener("touchstart", hold);
      box.removeEventListener("touchend", release);
      box.removeEventListener("wheel", nudge);
      box.removeEventListener("focusin", hold);
      box.removeEventListener("focusout", release);
    };
  }, [picks.length]);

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
