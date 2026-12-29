import { useEffect, useRef, useState } from "react";

type Sticker = { text: string; bg: string; ink: string; x: number; y: number; tilt: number };

/**
 * Values as stickers you can drag around (Kringle's "go on, drag them").
 * Positions are kept as fractions of the free space, so a sticker can never
 * end up outside the board, whatever the screen size. Arrow keys move the
 * focused sticker, so this works without a mouse too.
 */
const StickerBoard = ({ stickers }: { stickers: Sticker[] }) => {
  const boardRef = useRef<HTMLDivElement>(null);
  const els = useRef<(HTMLButtonElement | null)[]>([]);
  const [pos, setPos] = useState(() => stickers.map((s) => ({ x: s.x, y: s.y })));
  const [dragging, setDragging] = useState<number | null>(null);
  const [order, setOrder] = useState(() => stickers.map((_, i) => i));
  const [, force] = useState(0);
  const grab = useRef({ dx: 0, dy: 0 });

  useEffect(() => {
    const ro = new ResizeObserver(() => force((n) => n + 1));
    if (boardRef.current) ro.observe(boardRef.current);
    return () => ro.disconnect();
  }, []);

  const space = (i: number) => {
    const board = boardRef.current;
    const el = els.current[i];
    if (!board || !el) return { w: 0, h: 0 };
    return { w: Math.max(0, board.clientWidth - el.offsetWidth), h: Math.max(0, board.clientHeight - el.offsetHeight) };
  };

  const raise = (i: number) => setOrder((o) => [...o.filter((k) => k !== i), i]);

  const moveTo = (i: number, px: number, py: number) => {
    const { w, h } = space(i);
    setPos((p) => p.map((v, k) => (k === i ? { x: w ? Math.min(1, Math.max(0, px / w)) : 0, y: h ? Math.min(1, Math.max(0, py / h)) : 0 } : v)));
  };

  const onDown = (i: number) => (e: React.PointerEvent<HTMLButtonElement>) => {
    const board = boardRef.current;
    if (!board) return;
    const rect = board.getBoundingClientRect();
    const { w, h } = space(i);
    grab.current = { dx: e.clientX - rect.left - pos[i].x * w, dy: e.clientY - rect.top - pos[i].y * h };
    e.currentTarget.setPointerCapture(e.pointerId);
    setDragging(i);
    raise(i);
  };
  const onMove = (i: number) => (e: React.PointerEvent<HTMLButtonElement>) => {
    if (dragging !== i || !boardRef.current) return;
    const rect = boardRef.current.getBoundingClientRect();
    moveTo(i, e.clientX - rect.left - grab.current.dx, e.clientY - rect.top - grab.current.dy);
  };
  const onKey = (i: number) => (e: React.KeyboardEvent<HTMLButtonElement>) => {
    const step = e.shiftKey ? 48 : 16;
    const d = { ArrowLeft: [-step, 0], ArrowRight: [step, 0], ArrowUp: [0, -step], ArrowDown: [0, step] }[e.key];
    if (!d) return;
    e.preventDefault();
    const { w, h } = space(i);
    raise(i);
    moveTo(i, pos[i].x * w + d[0], pos[i].y * h + d[1]);
  };

  return (
    <div ref={boardRef} className="nq-stickers">
      {stickers.map((s, i) => {
        const { w, h } = space(i);
        return (
          <button
            key={s.text}
            ref={(el) => (els.current[i] = el)}
            type="button"
            className="nq-sticker"
            data-dragging={dragging === i}
            aria-label={`${s.text} Drag it, or use the arrow keys to move it.`}
            style={{
              background: s.bg,
              color: s.ink,
              transform: `translate(${pos[i].x * w}px, ${pos[i].y * h}px) rotate(${s.tilt}deg)`,
              zIndex: order.indexOf(i) + 1,
            }}
            onPointerDown={onDown(i)}
            onPointerMove={onMove(i)}
            onPointerUp={() => setDragging(null)}
            onPointerCancel={() => setDragging(null)}
            onKeyDown={onKey(i)}
          >
            {s.text}
          </button>
        );
      })}
    </div>
  );
};

export default StickerBoard;
