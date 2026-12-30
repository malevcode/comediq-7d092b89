import { useEffect, type RefObject } from "react";

/**
 * Makes a side-scrolling strip drift on its own while still letting people
 * swipe or scroll it (Dec 30, 2026). The strip's content must be printed
 * twice so the loop can jump back without a seam. Pauses on hover, focus,
 * touch, and for a few seconds after a swipe or wheel scroll. Never moves
 * with reduced motion.
 */
export function useAutoScroll(ref: RefObject<HTMLElement>, key: unknown) {
  useEffect(() => {
    const box = ref.current;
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
  }, [ref, key]);
}
