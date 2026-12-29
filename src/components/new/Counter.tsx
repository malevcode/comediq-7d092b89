import { useEffect, useRef, useState } from "react";
import { useReducedMotion } from "./motion";

/**
 * Counts up to a real number once, the first time it scrolls into view
 * (Fluence's Counter idea). Screen readers and reduced motion always get
 * the final number straight away. Never used for made-up numbers.
 */
const Counter = ({ value, suffix = "", duration = 1200, className }: { value: number; suffix?: string; duration?: number; className?: string }) => {
  const reduce = useReducedMotion();
  const ref = useRef<HTMLSpanElement>(null);
  const [shown, setShown] = useState(reduce ? value : 0);
  const done = useRef(false);

  useEffect(() => {
    if (reduce || !value) {
      setShown(value);
      return;
    }
    const el = ref.current;
    if (!el || typeof IntersectionObserver === "undefined") {
      setShown(value);
      return;
    }
    if (done.current) {
      setShown(value);
      return;
    }
    let raf = 0;
    const io = new IntersectionObserver(
      (entries) => {
        if (!entries.some((e) => e.isIntersecting)) return;
        io.disconnect();
        done.current = true;
        const start = performance.now();
        const tick = (now: number) => {
          const t = Math.min(1, (now - start) / duration);
          const eased = 1 - Math.pow(1 - t, 3);
          setShown(Math.round(value * eased));
          if (t < 1) raf = requestAnimationFrame(tick);
        };
        raf = requestAnimationFrame(tick);
      },
      { threshold: 0.4 },
    );
    io.observe(el);
    return () => {
      io.disconnect();
      cancelAnimationFrame(raf);
    };
  }, [value, duration, reduce]);

  const final = `${value.toLocaleString("en-US")}${suffix}`;
  return (
    <span ref={ref} className={className}>
      <span className="nq-sr">{final}</span>
      <span aria-hidden="true" className="nq-num">
        {shown.toLocaleString("en-US")}
        {suffix}
      </span>
    </span>
  );
};

export default Counter;
