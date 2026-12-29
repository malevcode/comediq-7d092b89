import { useEffect, useRef, useState, type ReactNode } from "react";
import { useReducedMotion } from "./motion";

type Props = {
  /** The statement. Words wrapped in *stars* are lit in blue. */
  text: string;
  children?: ReactNode;
  id?: string;
};

/**
 * A big statement that lights up one word at a time as it scrolls through
 * the screen. Polish pass: words also come into focus (Fluence's
 * StickyBlurReveal idea); words at rest stay in the muted ink, which still
 * reads at over 4.5:1, and only carry a light 3px blur. Screen readers get the sentence once, as plain text. With
 * reduced motion every word is lit from the start.
 */
const Manifesto = ({ text, children, id }: Props) => {
  const ref = useRef<HTMLElement>(null);
  const reduce = useReducedMotion();
  const words = text.split(/\s+/).filter(Boolean);
  const [lit, setLit] = useState(reduce ? words.length : 0);

  useEffect(() => {
    if (reduce) {
      setLit(words.length);
      return;
    }
    let raf = 0;
    const update = () => {
      raf = 0;
      const el = ref.current;
      if (!el) return;
      const rect = el.getBoundingClientRect();
      const vh = window.innerHeight || 800;
      const progress = (vh * 0.85 - rect.top) / Math.max(1, rect.height * 0.55);
      setLit(Math.max(0, Math.min(words.length, Math.ceil(progress * words.length))));
    };
    const onScroll = () => {
      if (!raf) raf = requestAnimationFrame(update);
    };
    update();
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll);
    return () => {
      if (raf) cancelAnimationFrame(raf);
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onScroll);
    };
  }, [reduce, words.length]);

  const plain = text.replace(/\*/g, "");

  return (
    <section
      ref={ref}
      id={id}
      className="nq-paper"
      aria-label="What Comediq believes"
      style={{ padding: "clamp(96px, 14vw, 180px) var(--nq-pad-x) clamp(88px, 12.5vw, 160px)" }}
    >
      <div className="nq-wrap" style={{ padding: 0, display: "grid", gap: "clamp(40px, 5.6vw, 72px)" }}>
        <h2 className="nq-dl">
          <span className="nq-sr">{plain}</span>
          <span className="nq-manifesto-words" aria-hidden="true">
            {words.map((word, i) => {
              const accent = word.startsWith("*");
              return (
                <span key={i} className={`nq-word${accent ? " nq-word-accent" : ""}`} data-lit={i < lit}>
                  {word.replace(/\*/g, "")}
                </span>
              );
            })}
          </span>
        </h2>
        {children}
      </div>
    </section>
  );
};

export default Manifesto;
