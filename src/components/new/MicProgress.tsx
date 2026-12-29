import { useEffect, useRef, useState } from "react";
import { MicGlyph } from "./MicGlyph";
import { useReducedMotion } from "./motion";

/**
 * A progress bar that ends in the mic (Fluence's AnimatedProgressIndicator
 * idea: a quick start that eases into the finish). It fills once when it
 * scrolls into view and lights each step as it passes. Reduced motion:
 * shown full straight away.
 */
const MicProgress = ({ steps }: { steps: string[] }) => {
  const reduce = useReducedMotion();
  const ref = useRef<HTMLDivElement>(null);
  const [p, setP] = useState(reduce ? 1 : 0);

  useEffect(() => {
    if (reduce) {
      setP(1);
      return;
    }
    const el = ref.current;
    if (!el || typeof IntersectionObserver === "undefined") {
      setP(1);
      return;
    }
    let raf = 0;
    // Cubic Hermite from 0 to 1, fast start (slope 1.28), gentle finish (0.08).
    const ease = (t: number) => {
      const t2 = t * t;
      const t3 = t2 * t;
      return (-2 * t3 + 3 * t2) + (t3 - 2 * t2 + t) * 1.28 + (t3 - t2) * 0.08;
    };
    const io = new IntersectionObserver(
      (entries) => {
        if (!entries.some((e) => e.isIntersecting)) return;
        io.disconnect();
        const start = performance.now();
        const tick = (now: number) => {
          const t = Math.min(1, (now - start) / 1800);
          setP(Math.min(1, ease(t)));
          if (t < 1) raf = requestAnimationFrame(tick);
        };
        raf = requestAnimationFrame(tick);
      },
      { threshold: 0.5 },
    );
    io.observe(el);
    return () => {
      io.disconnect();
      cancelAnimationFrame(raf);
    };
  }, [reduce]);

  const pct = Math.round(p * 100);
  return (
    <div ref={ref} className="nq-progress" role="img" aria-label={`${steps.length} steps: ${steps.join(", ")}`}>
      <div className="nq-progress-track">
        <div className="nq-progress-fill" style={{ transform: `scaleX(${p})` }} />
        <span className="nq-progress-mic" style={{ left: `${pct}%` }}>
          <MicGlyph size={20} />
        </span>
      </div>
      <ol className="nq-progress-steps" aria-hidden="true">
        {steps.map((s, i) => {
          const at = steps.length === 1 ? 1 : i / (steps.length - 1);
          return (
            <li key={s} data-on={p >= at - 0.001 ? "true" : "false"}>
              <span className="nq-num">{i + 1}</span> {s}
            </li>
          );
        })}
      </ol>
    </div>
  );
};

export default MicProgress;
