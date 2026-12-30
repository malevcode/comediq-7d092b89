import { useEffect, useRef } from "react";

/**
 * The chill sky behind the new site (/new), the same family as the mic
 * list's SkyBackdrop (src/components/mic/SkyBackdrop.tsx): light sky at the
 * top of the screen fading to cream at the bottom, with soft clouds that
 * drift slowly and lean a little toward the pointer and with scroll.
 *
 * It sits inside the page "curtain" (.nq-main) as a sticky layer behind
 * every section, so it never shows over the navy footer and never moves any
 * content. Sections on top are see-through cream washes, so the sky tints
 * through without hard seams. Reduced motion: a still sky, no drift, no
 * follow. Reduced transparency: no clouds, solid paper sections.
 */
const NewSky = () => {
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const reduce = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
    // Dec 30, 2026: the sky holds still for speed, so the follow loop is off.
    const holdStill = true;
    if (reduce || holdStill) return;
    let raf = 0;
    let tx = 0;
    let ty = 0;
    let cx = 0;
    let cy = 0;
    let lastS = -1;
    const tick = () => {
      // Ease toward the target so the sky glides instead of snapping.
      cx += (tx - cx) * 0.06;
      cy += (ty - cy) * 0.06;
      el.style.setProperty("--sky-x", cx.toFixed(3));
      el.style.setProperty("--sky-y", cy.toFixed(3));
      const s = Math.min(window.scrollY / 1600, 1);
      if (Math.abs(s - lastS) > 0.0005) {
        el.style.setProperty("--sky-s", s.toFixed(3));
        lastS = s;
      }
      raf = Math.abs(tx - cx) + Math.abs(ty - cy) > 0.001 ? requestAnimationFrame(tick) : 0;
    };
    const kick = () => {
      if (!raf) raf = requestAnimationFrame(tick);
    };
    const onMove = (e: PointerEvent) => {
      if (e.pointerType !== "mouse") return;
      tx = e.clientX / window.innerWidth - 0.5;
      ty = e.clientY / window.innerHeight - 0.5;
      kick();
    };
    window.addEventListener("pointermove", onMove, { passive: true });
    window.addEventListener("scroll", kick, { passive: true });
    kick();
    return () => {
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("scroll", kick);
      cancelAnimationFrame(raf);
    };
  }, []);

  return (
    <div ref={ref} className="nq-sky" aria-hidden="true">
      <div className="nq-sky-cloud nq-sky-cloud-a" />
      <div className="nq-sky-cloud nq-sky-cloud-b" />
      <div className="nq-sky-cloud nq-sky-cloud-c" />
    </div>
  );
};

export default NewSky;
