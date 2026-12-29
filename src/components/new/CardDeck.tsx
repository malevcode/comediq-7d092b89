import { useRef, useState, type ReactNode } from "react";
import { useReducedMotion } from "./motion";

export type DeckCard = {
  key: string;
  bg: string;
  ink: string;
  /** What a screen reader hears for this card. */
  label: string;
  content: ReactNode;
};

const TILTS = [-3, 4, -6, 2, -2];

/**
 * A pile of cards you can flick away. Drag the top card far or fast enough
 * and it goes to the bottom of the pile; let go early and it springs back.
 * "Next card" does the same thing for keyboards and anyone who would rather
 * tap. Links inside a card still work, unless the tap turned into a drag.
 */
const CardDeck = ({ cards }: { cards: DeckCard[] }) => {
  const reduce = useReducedMotion();
  const [order, setOrder] = useState(() => cards.map((_, i) => i));
  const [drag, setDrag] = useState<{ x: number; y: number } | null>(null);
  const [leaving, setLeaving] = useState<{ x: number; y: number } | null>(null);
  const start = useRef({ x: 0, y: 0, t: 0, lastX: 0, lastT: 0, moved: false });

  const next = (dir = 1) => {
    if (cards.length < 2 || leaving) return;
    if (reduce) {
      setOrder((o) => [...o.slice(1), o[0]]);
      return;
    }
    setLeaving({ x: dir * 520, y: 40 });
    window.setTimeout(() => {
      setOrder((o) => [...o.slice(1), o[0]]);
      setLeaving(null);
      setDrag(null);
    }, 240);
  };

  const onDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (cards.length < 2 || leaving) return;
    if ((e.target as HTMLElement).closest("a,button") && e.pointerType !== "mouse") return;
    const now = performance.now();
    start.current = { x: e.clientX, y: e.clientY, t: now, lastX: e.clientX, lastT: now, moved: false };
    e.currentTarget.setPointerCapture(e.pointerId);
    setDrag({ x: 0, y: 0 });
  };
  const onMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!drag) return;
    const dx = e.clientX - start.current.x;
    const dy = e.clientY - start.current.y;
    if (Math.hypot(dx, dy) > 6) start.current.moved = true;
    start.current.lastX = e.clientX;
    start.current.lastT = performance.now();
    setDrag({ x: dx, y: dy * 0.4 });
  };
  const onUp = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!drag) return;
    const dt = Math.max(1, performance.now() - start.current.t);
    const velocity = Math.abs(drag.x) / dt;
    if (Math.abs(drag.x) > 110 || (velocity > 0.6 && Math.abs(drag.x) > 30)) {
      next(drag.x > 0 ? 1 : -1);
    } else {
      setDrag(null);
    }
    try {
      e.currentTarget.releasePointerCapture(e.pointerId);
    } catch {
      /* already released */
    }
  };

  return (
    <div style={{ display: "grid", gap: 20, justifyItems: "center" }}>
      <div className="nq-deck">
        {order
          .map((cardIndex, depth) => ({ card: cards[cardIndex], depth }))
          .reverse()
          .map(({ card, depth }) => {
            const isTop = depth === 0;
            let transform = `translate(0px, ${depth * 10}px) rotate(${TILTS[depth % TILTS.length]}deg) scale(${1 - depth * 0.04})`;
            if (isTop && leaving) transform = `translate(${leaving.x}px, ${leaving.y}px) rotate(${leaving.x > 0 ? 18 : -18}deg)`;
            else if (isTop && drag) transform = `translate(${drag.x}px, ${drag.y}px) rotate(${drag.x * 0.06}deg)`;
            else if (isTop) transform = "translate(0px, 0px) rotate(-1.5deg)";
            return (
              <div
                key={card.key}
                className="nq-deck-card"
                data-top={isTop}
                data-dragging={isTop && !!drag && !leaving}
                aria-hidden={!isTop}
                aria-label={isTop ? card.label : undefined}
                role={isTop ? "group" : undefined}
                {...((!isTop ? { inert: "" } : {}) as Record<string, string>)}
                style={{ background: card.bg, color: card.ink, transform, opacity: isTop && leaving ? 0 : 1, zIndex: 10 - depth }}
                onPointerDown={isTop ? onDown : undefined}
                onPointerMove={isTop ? onMove : undefined}
                onPointerUp={isTop ? onUp : undefined}
                onPointerCancel={isTop ? () => setDrag(null) : undefined}
                onClickCapture={(e) => {
                  if (start.current.moved) {
                    e.preventDefault();
                    e.stopPropagation();
                    start.current.moved = false;
                  }
                }}
              >
                {card.content}
              </div>
            );
          })}
      </div>
      {cards.length > 1 ? (
        <button type="button" className="nq-btn nq-btn-ghost" onClick={() => next(1)} aria-label={`Next card, ${order[0] + 1} of ${cards.length} showing`}>
          Next card
        </button>
      ) : null}
    </div>
  );
};

export default CardDeck;
