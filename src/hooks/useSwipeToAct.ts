import { useEffect, useRef } from "react";

/**
 * Swipe a mic card sideways to act (2026-12-29): right = Confirm, left = Report.
 *
 * - Touch and pen only. Mouse and keyboard people use the buttons.
 * - Vertical scroll always wins: the card only locks to horizontal after a
 *   clear sideways move (12px, and twice as far sideways as up or down).
 *   The card has `touch-action: pan-y`, so the browser keeps scrolling.
 * - Past the threshold (30% of the card, at most 96px) the revealed action is
 *   "armed"; letting go then calls the action, which opens the normal
 *   confirmation dialog. Dragging back under the threshold cancels.
 * - No vibration. Reduced motion: the card does not follow the finger, the
 *   swipe still works.
 *
 * Moves are written straight to the DOM (no React render per frame).
 */
export interface SwipeRefs {
  card: React.RefObject<HTMLElement>;
  left: React.RefObject<HTMLElement>; // revealed when swiping right (Confirm)
  right: React.RefObject<HTMLElement>; // revealed when swiping left (Report)
}

export function useSwipeToAct(
  refs: SwipeRefs,
  { onSwipeRight, onSwipeLeft, enabled = true }: { onSwipeRight: () => void; onSwipeLeft: () => void; enabled?: boolean },
) {
  const handlers = useRef({ onSwipeRight, onSwipeLeft });
  handlers.current = { onSwipeRight, onSwipeLeft };

  useEffect(() => {
    const card = refs.card.current;
    if (!card || !enabled) return;
    const reduce = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches ?? false;

    let id: number | null = null;
    let x0 = 0;
    let y0 = 0;
    let dx = 0;
    let lock: "none" | "h" | "v" = "none";
    let suppressClick = false;
    let suppressUntil = 0;

    const threshold = () => Math.min(96, card.offsetWidth * 0.3);

    const paint = (x: number, animate: boolean) => {
      const left = refs.left.current;
      const right = refs.right.current;
      const t = threshold();
      const shown = reduce ? 0 : x;
      card.style.transition = animate && !reduce ? "transform 220ms cubic-bezier(0.23, 1, 0.32, 1)" : "none";
      card.style.transform = shown ? `translate3d(${shown}px, 0, 0)` : "";
      if (left) {
        left.style.width = `${Math.max(0, reduce ? (x > 0 ? t : 0) : x)}px`;
        left.dataset.armed = x >= t ? "true" : "false";
        left.style.transition = card.style.transition.replace("transform", "width");
      }
      if (right) {
        right.style.width = `${Math.max(0, reduce ? (x < 0 ? t : 0) : -x)}px`;
        right.dataset.armed = -x >= t ? "true" : "false";
        right.style.transition = card.style.transition.replace("transform", "width");
      }
      card.dataset.swiping = x !== 0 ? "true" : "false";
    };

    const reset = () => {
      id = null;
      lock = "none";
      dx = 0;
      paint(0, true);
    };

    const onDown = (e: PointerEvent) => {
      if (e.pointerType === "mouse" || id !== null || !e.isPrimary) return;
      // Text fields and the details panel keep their own gestures.
      if ((e.target as HTMLElement).closest("input, textarea, select, [data-no-swipe]")) return;
      id = e.pointerId;
      x0 = e.clientX;
      y0 = e.clientY;
      dx = 0;
      lock = "none";
      suppressClick = false;
    };

    const onMove = (e: PointerEvent) => {
      if (e.pointerId !== id) return;
      const mx = e.clientX - x0;
      const my = e.clientY - y0;
      if (lock === "none") {
        if (Math.abs(my) > 10 && Math.abs(my) >= Math.abs(mx)) {
          lock = "v";
          id = null;
          return;
        }
        if (Math.abs(mx) > 12 && Math.abs(mx) > Math.abs(my) * 2) {
          lock = "h";
          suppressClick = true;
          try {
            card.setPointerCapture(e.pointerId);
          } catch {
            // Capture is a nicety; moves still arrive on the card.
          }
        } else {
          return;
        }
      }
      if (lock !== "h") return;
      // A little resistance past the threshold so it feels anchored.
      const t = threshold();
      const over = Math.abs(mx) - t;
      dx = over > 0 ? Math.sign(mx) * (t + over * 0.35) : mx;
      paint(dx, false);
    };

    const onUp = (e: PointerEvent) => {
      if (e.pointerId !== id) return;
      const t = threshold();
      const fire = lock === "h" ? (dx >= t ? "right" : dx <= -t ? "left" : null) : null;
      if (suppressClick) suppressUntil = performance.now() + 450;
      suppressClick = false;
      reset();
      if (fire === "right") handlers.current.onSwipeRight();
      if (fire === "left") handlers.current.onSwipeLeft();
    };

    const onCancel = (e: PointerEvent) => {
      if (e.pointerId === id) reset();
    };

    // After a sideways drag, the finger lifting over a button must not press it.
    const onClick = (e: MouseEvent) => {
      if (performance.now() > suppressUntil) return;
      suppressUntil = 0;
      e.preventDefault();
      e.stopPropagation();
    };

    card.addEventListener("pointerdown", onDown);
    card.addEventListener("pointermove", onMove);
    card.addEventListener("pointerup", onUp);
    card.addEventListener("pointercancel", onCancel);
    card.addEventListener("lostpointercapture", onCancel);
    card.addEventListener("click", onClick, true);
    return () => {
      card.removeEventListener("pointerdown", onDown);
      card.removeEventListener("pointermove", onMove);
      card.removeEventListener("pointerup", onUp);
      card.removeEventListener("pointercancel", onCancel);
      card.removeEventListener("lostpointercapture", onCancel);
      card.removeEventListener("click", onClick, true);
      card.style.transform = "";
    };
  }, [refs.card, refs.left, refs.right, enabled]);
}
