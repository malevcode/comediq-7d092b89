import { useEffect, useRef } from "react";
import { useReducedMotion } from "./motion";

/**
 * The hero ribbon: a blue band with "comediq" printed along it, twisting in
 * 2D canvas (no WebGL, no library). It drifts on its own, follows a drag with
 * a bit of momentum, bulges toward the mouse, and twists further as you
 * scroll. On first view it unrolls in from the left with a big wave that
 * settles. With reduced motion on, it draws one still frame and only moves
 * while you drag it.
 *
 * Purely decorative, so the canvas is hidden from screen readers; the page
 * says the same thing in text.
 */

const WORD = "comediq";
const FRONT = [30, 72, 148]; // #1E4894
const BACK = [143, 194, 245]; // #8FC2F5
const NAVY = "#0C1D3D";

type Sample = { x: number; y: number; nx: number; ny: number; c: number; s: number; angle: number };

const RibbonHero = () => {
  const boxRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const reduce = useReducedMotion();

  useEffect(() => {
    const box = boxRef.current;
    const canvas = canvasRef.current;
    if (!box || !canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const state = {
      w: 0,
      h: 0,
      dpr: 1,
      phase: 0,
      offset: 0,
      vel: 0,
      hoverX: 0,
      hoverY: 0,
      hover: 0,
      hoverTarget: 0,
      scroll: 0,
      dragging: false,
      lastX: 0,
      lastT: 0,
      visible: true,
      raf: 0,
      prev: 0,
      intro: reduce ? 1 : 0,
    };
    const easeOut = (t: number) => 1 - Math.pow(1 - t, 3);

    const resize = () => {
      const rect = box.getBoundingClientRect();
      state.w = Math.max(1, rect.width);
      state.h = Math.max(1, rect.height);
      state.dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.round(state.w * state.dpr);
      canvas.height = Math.round(state.h * state.dpr);
      draw();
    };

    const sample = (): Sample[] => {
      const { w, h } = state;
      const settle = 1 - easeOut(state.intro);
      const amp = h * 0.16 * (1 + 0.4 * state.scroll + 0.9 * settle);
      const wave = Math.max(w * 0.95, 640);
      const twistLen = wave * 1.3;
      const out: Sample[] = [];
      const step = 6;
      for (let x = -120; x <= w + 120; x += step) {
        let y = h * 0.56 + amp * Math.sin((2 * Math.PI * x) / wave + state.phase);
        if (state.hover > 0.001) {
          const fall = Math.exp(-(((x - state.hoverX) / (w * 0.16)) ** 2));
          y += (state.hoverY - y) * 0.35 * state.hover * fall;
        }
        const theta = (2 * Math.PI * x) / twistLen + state.phase * 0.55 + state.scroll * 2.4 + 0.5;
        out.push({ x, y, nx: 0, ny: 0, c: Math.cos(theta), s: 0, angle: 0 });
      }
      let length = 0;
      for (let i = 0; i < out.length; i += 1) {
        const a = out[Math.max(0, i - 1)];
        const b = out[Math.min(out.length - 1, i + 1)];
        const tx = b.x - a.x;
        const ty = b.y - a.y;
        const len = Math.hypot(tx, ty) || 1;
        out[i].nx = -ty / len;
        out[i].ny = tx / len;
        out[i].angle = Math.atan2(ty, tx);
        if (i > 0) length += Math.hypot(out[i].x - out[i - 1].x, out[i].y - out[i - 1].y);
        out[i].s = length;
      }
      return out;
    };

    const shade = (rgb: number[], k: number) =>
      `rgb(${Math.round(rgb[0] * k)},${Math.round(rgb[1] * k)},${Math.round(rgb[2] * k)})`;

    function draw() {
      const { w, h, dpr } = state;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, w, h);
      const pts = sample();
      // Intro: reveal the band left to right, like a ribbon being pulled out.
      const unroll = easeOut(state.intro);
      ctx.save();
      if (unroll < 1) {
        ctx.beginPath();
        ctx.rect(0, 0, (w + 40) * unroll, h);
        ctx.clip();
      }
      const half = Math.min(Math.max(h * 0.14, 44), 118);

      // Band, drawn as thin quads so each slice can face front or back.
      for (let i = 0; i < pts.length - 1; i += 1) {
        const a = pts[i];
        const b = pts[i + 1];
        const c = (a.c + b.c) / 2;
        const k = 0.62 + 0.38 * Math.abs(c);
        const colour = c >= 0 ? shade(FRONT, k + 0.12) : shade(BACK, k);
        ctx.beginPath();
        ctx.moveTo(a.x + a.nx * half * a.c, a.y + a.ny * half * a.c);
        ctx.lineTo(b.x + b.nx * half * b.c, b.y + b.ny * half * b.c);
        ctx.lineTo(b.x - b.nx * half * b.c, b.y - b.ny * half * b.c);
        ctx.lineTo(a.x - a.nx * half * a.c, a.y - a.ny * half * a.c);
        ctx.closePath();
        ctx.fillStyle = colour;
        ctx.strokeStyle = colour;
        ctx.lineWidth = 1;
        ctx.fill();
        ctx.stroke();
      }

      // Bold navy edges.
      ctx.lineWidth = 2.5;
      ctx.strokeStyle = NAVY;
      for (const sign of [1, -1]) {
        ctx.beginPath();
        pts.forEach((p, i) => {
          const x = p.x + sign * p.nx * half * p.c;
          const y = p.y + sign * p.ny * half * p.c;
          if (i === 0) ctx.moveTo(x, y);
          else ctx.lineTo(x, y);
        });
        ctx.stroke();
      }

      // The word, printed along the band.
      const size = half * 1.28;
      ctx.font = `800 ${size}px "Bricolage Grotesque", "Archivo", sans-serif`;
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      const chars = `${WORD}  `.split("");
      const widths = chars.map((ch) => ctx.measureText(ch).width * 0.96 + size * 0.02);
      const pattern = widths.reduce((sum, v) => sum + v, 0);
      const total = pts[pts.length - 1].s;
      const start = (((state.offset % pattern) + pattern) % pattern) - pattern;
      let j = 0;
      for (let s = start; s < total; j = (j + 1) % chars.length) {
        const width = widths[j];
        const mid = s + width / 2;
        s += width;
        const ch = chars[j];
        if (ch === " " || mid < 0 || mid > total) continue;
        // Find the slice this letter sits on.
        let lo = 0;
        let hi = pts.length - 1;
        while (hi - lo > 1) {
          const m = (lo + hi) >> 1;
          if (pts[m].s < mid) lo = m;
          else hi = m;
        }
        const a = pts[lo];
        const b = pts[hi];
        const f = b.s === a.s ? 0 : (mid - a.s) / (b.s - a.s);
        const x = a.x + (b.x - a.x) * f;
        const y = a.y + (b.y - a.y) * f;
        const c = a.c + (b.c - a.c) * f;
        if (Math.abs(c) < 0.16) continue;
        ctx.save();
        ctx.translate(x, y);
        ctx.rotate(a.angle);
        ctx.scale(1, Math.abs(c));
        ctx.fillStyle = c >= 0 ? "#FFFFFF" : NAVY;
        ctx.fillText(ch, 0, size * 0.04);
        ctx.restore();
      }
      ctx.restore();
    }

    const tick = (now: number) => {
      const dt = Math.min(50, state.prev ? now - state.prev : 16);
      state.prev = now;
      if (state.intro < 1) state.intro = Math.min(1, state.intro + dt / 1400);
      if (!state.dragging) {
        // During the intro the word streams faster, then eases to a steady flow.
        const rush = 1 + 2.5 * (1 - easeOut(state.intro));
        state.phase += (dt * 0.00048 + state.vel * dt * 0.0022) * rush;
        state.offset += (dt * 0.085 + state.vel * dt) * rush;
        state.vel *= Math.exp(-dt / 450);
      }
      state.hover += (state.hoverTarget - state.hover) * Math.min(1, dt / 140);
      draw();
      state.raf = requestAnimationFrame(tick);
    };

    const start = () => {
      if (reduce || state.raf || !state.visible || document.hidden) return;
      state.prev = 0;
      state.raf = requestAnimationFrame(tick);
    };
    const stop = () => {
      if (state.raf) cancelAnimationFrame(state.raf);
      state.raf = 0;
    };

    const onDown = (e: PointerEvent) => {
      state.dragging = true;
      state.lastX = e.clientX;
      state.lastT = performance.now();
      state.vel = 0;
    };
    const onMove = (e: PointerEvent) => {
      const rect = canvas.getBoundingClientRect();
      if (!reduce && e.pointerType === "mouse") {
        state.hoverX = e.clientX - rect.left;
        state.hoverY = e.clientY - rect.top;
        state.hoverTarget = 1;
      }
      if (!state.dragging) return;
      const now = performance.now();
      const dx = e.clientX - state.lastX;
      const dt = Math.max(1, now - state.lastT);
      state.lastX = e.clientX;
      state.lastT = now;
      state.offset += dx;
      state.phase += dx * 0.0022;
      state.vel = reduce ? 0 : Math.max(-3, Math.min(3, dx / dt));
      if (reduce || !state.raf) draw();
    };
    const onUp = () => {
      state.dragging = false;
    };
    const onLeave = () => {
      state.hoverTarget = 0;
    };
    const onScroll = () => {
      if (reduce) return;
      state.scroll = Math.min(1, Math.max(0, window.scrollY / Math.max(1, state.h)));
    };
    const onVisibility = () => (document.hidden ? stop() : start());

    const io = new IntersectionObserver(([entry]) => {
      state.visible = entry.isIntersecting;
      if (state.visible) start();
      else stop();
    });
    io.observe(box);
    const ro = new ResizeObserver(resize);
    ro.observe(box);

    canvas.addEventListener("pointerdown", onDown);
    window.addEventListener("pointermove", onMove, { passive: true });
    window.addEventListener("pointerup", onUp);
    window.addEventListener("pointercancel", onUp);
    canvas.addEventListener("pointerleave", onLeave);
    window.addEventListener("scroll", onScroll, { passive: true });
    document.addEventListener("visibilitychange", onVisibility);

    resize();
    onScroll();
    start();
    // Redraw once the display font arrives, so the word is not drawn in a fallback face.
    document.fonts?.load('800 64px "Bricolage Grotesque"').then(() => draw()).catch(() => undefined);

    return () => {
      stop();
      io.disconnect();
      ro.disconnect();
      canvas.removeEventListener("pointerdown", onDown);
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerup", onUp);
      window.removeEventListener("pointercancel", onUp);
      canvas.removeEventListener("pointerleave", onLeave);
      window.removeEventListener("scroll", onScroll);
      document.removeEventListener("visibilitychange", onVisibility);
    };
  }, [reduce]);

  return (
    <div ref={boxRef} className="nq-ribbon-box">
      <canvas ref={canvasRef} aria-hidden="true" />
    </div>
  );
};

export default RibbonHero;
