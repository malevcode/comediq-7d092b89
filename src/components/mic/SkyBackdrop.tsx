import { useEffect, useRef } from "react";

/**
 * A calm, translucent sky behind the mic list.
 * Soft cloud layers drift slowly and lean a little toward the pointer and
 * with scroll, so the page feels alive without moving any content.
 * Fixed and behind everything (z-index -1 inside .mq.mq-surface), so it
 * never shifts layout. Reduced motion: still sky, no drift, no follow.
 */
const SkyBackdrop = () => {
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const reduce = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
    // Dec 30, 2026: the sky holds still for speed, so the follow loop is off.
    const holdStill = true;
    if (reduce || holdStill) return;
    let raf = 0;
    let tx = 0, ty = 0, cx = 0, cy = 0;
    const tick = () => {
      // Ease toward the target so the sky glides instead of snapping.
      cx += (tx - cx) * 0.06;
      cy += (ty - cy) * 0.06;
      el.style.setProperty("--sky-x", cx.toFixed(3));
      el.style.setProperty("--sky-y", cy.toFixed(3));
      el.style.setProperty("--sky-s", Math.min(window.scrollY / 1200, 1).toFixed(3));
      raf = Math.abs(tx - cx) + Math.abs(ty - cy) > 0.001 ? requestAnimationFrame(tick) : 0;
    };
    const kick = () => { if (!raf) raf = requestAnimationFrame(tick); };
    const onMove = (e: PointerEvent) => {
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
    <div ref={ref} className="mq-sky" aria-hidden="true">
      <div className="mq-sky-cloud mq-sky-cloud-a" />
      <div className="mq-sky-cloud mq-sky-cloud-b" />
      <div className="mq-sky-cloud mq-sky-cloud-c" />
    </div>
  );
};

export default SkyBackdrop;
