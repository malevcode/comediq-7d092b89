import { useEffect, useRef } from "react";

/**
 * The hero picture: an original comedy-club stage drawn in Comediq blues.
 * A brick back wall with a curtain edge, a spotlight cone, a stool and a
 * mic on a stand in the pool of light. The spotlight breathes slowly and
 * dust drifts through the beam, nudged away by the pointer (Fluence's
 * StarParticleField idea, redrawn on a plain canvas, sky and cream specks).
 * Decorative. Reduced motion: one still frame, no breathing, no drift.
 */

type Speck = { x: number; y: number; vx: number; vy: number; r: number; a: number; tw: number; cream: boolean };

const useDust = (canvasRef: React.RefObject<HTMLCanvasElement>) => {
  useEffect(() => {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext("2d");
    if (!canvas || !ctx) return;
    const reduce = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    let w = 0;
    let h = 0;
    let raf = 0;
    let visible = false;
    const pointer = { x: -9999, y: -9999 };
    let specks: Speck[] = [];

    // Specks live mostly inside the beam: a cone from the lamp at top centre.
    const inBeam = (x: number, y: number) => {
      const top = h * 0.02;
      const t = (y - top) / (h * 0.84);
      if (t < 0 || t > 1) return false;
      const half = w * (0.05 + t * 0.26);
      return Math.abs(x - w / 2) < half;
    };
    const spawn = (anywhere = false): Speck => {
      let x = 0;
      let y = 0;
      for (let i = 0; i < 12; i += 1) {
        x = Math.random() * w;
        y = anywhere ? Math.random() * h : h * (0.5 + Math.random() * 0.4);
        if (inBeam(x, y) || Math.random() < 0.12) break;
      }
      return {
        x,
        y,
        vx: (Math.random() - 0.5) * 0.08,
        vy: -(0.06 + Math.random() * 0.16),
        r: 0.6 + Math.random() * 1.5,
        a: 0.35 + Math.random() * 0.5,
        tw: Math.random() * Math.PI * 2,
        cream: Math.random() < 0.6,
      };
    };

    const resize = () => {
      const rect = canvas.getBoundingClientRect();
      w = rect.width;
      h = rect.height;
      canvas.width = Math.round(w * dpr);
      canvas.height = Math.round(h * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      const count = Math.round(Math.min(90, Math.max(36, (w * h) / 5200)));
      specks = Array.from({ length: count }, () => spawn(true));
      draw(0);
    };

    const draw = (time: number) => {
      ctx.clearRect(0, 0, w, h);
      for (const s of specks) {
        const lit = inBeam(s.x, s.y) ? 1 : 0.35;
        const twinkle = 0.75 + 0.25 * Math.sin(s.tw + time / 900);
        ctx.fillStyle = s.cream ? `rgba(244, 237, 225, ${s.a * lit * twinkle})` : `rgba(143, 194, 245, ${s.a * lit * twinkle})`;
        ctx.beginPath();
        ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2);
        ctx.fill();
      }
    };

    const step = (time: number) => {
      raf = 0;
      if (!visible) return;
      for (let i = 0; i < specks.length; i += 1) {
        const s = specks[i];
        const dx = s.x - pointer.x;
        const dy = s.y - pointer.y;
        const d2 = dx * dx + dy * dy;
        if (d2 < 90 * 90 && d2 > 0.01) {
          const d = Math.sqrt(d2);
          const push = (1 - d / 90) * 0.6;
          s.vx += (dx / d) * push;
          s.vy += (dy / d) * push;
        }
        s.vx *= 0.94;
        s.vy = s.vy * 0.94 + -0.012;
        s.x += s.vx;
        s.y += s.vy;
        if (s.y < -4 || s.x < -4 || s.x > w + 4) specks[i] = spawn();
      }
      draw(time);
      raf = requestAnimationFrame(step);
    };

    const onMove = (e: PointerEvent) => {
      const rect = canvas.getBoundingClientRect();
      pointer.x = e.clientX - rect.left;
      pointer.y = e.clientY - rect.top;
    };
    const onLeave = () => {
      pointer.x = -9999;
      pointer.y = -9999;
    };

    const ro = new ResizeObserver(resize);
    ro.observe(canvas);
    resize();
    if (reduce) return () => ro.disconnect();

    const io = new IntersectionObserver((entries) => {
      visible = entries.some((e) => e.isIntersecting);
      if (visible && !raf) raf = requestAnimationFrame(step);
    });
    io.observe(canvas);
    const host = canvas.parentElement;
    host?.addEventListener("pointermove", onMove, { passive: true });
    host?.addEventListener("pointerleave", onLeave);
    return () => {
      ro.disconnect();
      io.disconnect();
      host?.removeEventListener("pointermove", onMove);
      host?.removeEventListener("pointerleave", onLeave);
      if (raf) cancelAnimationFrame(raf);
    };
  }, [canvasRef]);
};

const BRICK_ROWS = 11;
const Bricks = () => {
  const rows = [];
  for (let r = 0; r < BRICK_ROWS; r += 1) {
    const y = 20 + r * 34;
    const offset = r % 2 ? -36 : 0;
    for (let c = 0; c < 10; c += 1) {
      const x = offset + c * 72;
      rows.push(<rect key={`${r}-${c}`} x={x + 3} y={y + 3} width={66} height={28} rx={4} />);
    }
  }
  return <g className="nq-stage-bricks">{rows}</g>;
};

const StageScene = () => {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  useDust(canvasRef);
  return (
    <div className="nq-stage" aria-hidden="true">
      <svg viewBox="0 0 640 560" preserveAspectRatio="xMidYMid slice" className="nq-stage-svg">
        <defs>
          <linearGradient id="nq-wall" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="#0C1D3D" />
            <stop offset="1" stopColor="#173A7A" />
          </linearGradient>
          <radialGradient id="nq-wallglow" cx="0.5" cy="0.55" r="0.5">
            <stop offset="0" stopColor="#8FC2F5" stopOpacity="0.45" />
            <stop offset="1" stopColor="#8FC2F5" stopOpacity="0" />
          </radialGradient>
          <linearGradient id="nq-beam" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="#F4EDE1" stopOpacity="0.55" />
            <stop offset="0.7" stopColor="#F4EDE1" stopOpacity="0.16" />
            <stop offset="1" stopColor="#F4EDE1" stopOpacity="0.04" />
          </linearGradient>
          <radialGradient id="nq-pool" cx="0.5" cy="0.5" r="0.5">
            <stop offset="0" stopColor="#F4EDE1" stopOpacity="0.7" />
            <stop offset="0.6" stopColor="#F4EDE1" stopOpacity="0.22" />
            <stop offset="1" stopColor="#F4EDE1" stopOpacity="0" />
          </radialGradient>
          <linearGradient id="nq-curtain" x1="0" y1="0" x2="1" y2="0">
            <stop offset="0" stopColor="#0C1D3D" />
            <stop offset="0.5" stopColor="#1E4894" />
            <stop offset="1" stopColor="#0C1D3D" />
          </linearGradient>
          <linearGradient id="nq-floor" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="#173A7A" />
            <stop offset="1" stopColor="#0C1D3D" />
          </linearGradient>
          <linearGradient id="nq-chrome" x1="0" y1="0" x2="1" y2="0">
            <stop offset="0" stopColor="#8FC2F5" />
            <stop offset="0.45" stopColor="#F4EDE1" />
            <stop offset="1" stopColor="#1E4894" />
          </linearGradient>
        </defs>

        {/* Back wall */}
        <rect width="640" height="430" fill="url(#nq-wall)" />
        <Bricks />
        <rect width="640" height="430" fill="url(#nq-wallglow)" className="nq-stage-wallglow" />

        {/* Curtain edges */}
        {[0, 1].map((side) => (
          <g key={side} transform={side ? "translate(640 0) scale(-1 1)" : undefined}>
            <path d="M0 0H92C86 120 98 260 80 430H0Z" fill="url(#nq-curtain)" opacity="0.95" />
            <path d="M24 0C20 140 30 300 18 430M52 0C48 150 60 290 46 430" stroke="#0C1D3D" strokeWidth="3" opacity="0.5" fill="none" />
          </g>
        ))}
        <path d="M0 0H640V26C560 44 480 34 400 44C340 52 300 52 240 44C160 34 80 44 0 26Z" fill="url(#nq-curtain)" />

        {/* Stage floor */}
        <path d="M0 410H640V560H0Z" fill="url(#nq-floor)" />
        <path d="M0 410H640" stroke="#8FC2F5" strokeOpacity="0.5" strokeWidth="2" />
        {[0, 1, 2, 3, 4, 5].map((i) => (
          <path key={i} d={`M${-40 + i * 150} 560L${120 + i * 80} 410`} stroke="#0C1D3D" strokeOpacity="0.45" strokeWidth="2" />
        ))}

        {/* Spotlight */}
        <g className="nq-stage-light">
          <path d="M296 0H344L470 470H170Z" fill="url(#nq-beam)" />
          <ellipse cx="320" cy="470" rx="190" ry="46" fill="url(#nq-pool)" />
        </g>

        {/* Stool */}
        <g className="nq-stage-stool" stroke="#0C1D3D" strokeLinecap="round">
          <path d="M424 384L408 478M470 384L486 478M447 388V482" strokeWidth="7" stroke="#173A7A" />
          <path d="M414 440H480" strokeWidth="5" stroke="#173A7A" />
          <ellipse cx="447" cy="380" rx="36" ry="10" fill="#1E4894" stroke="#8FC2F5" strokeOpacity="0.6" strokeWidth="2" />
        </g>

        {/* Mic stand and mic */}
        <g className="nq-stage-mic">
          <ellipse cx="320" cy="482" rx="44" ry="9" fill="#0C1D3D" />
          <path d="M282 480L320 466L358 480" stroke="#173A7A" strokeWidth="6" strokeLinecap="round" fill="none" />
          <rect x="316" y="250" width="8" height="220" rx="4" fill="url(#nq-chrome)" />
          <rect x="313" y="330" width="14" height="14" rx="3" fill="#173A7A" />
          <path d="M320 254L320 236" stroke="#173A7A" strokeWidth="6" strokeLinecap="round" />
          <g transform="rotate(-14 320 214)">
            <rect x="306" y="168" width="28" height="64" rx="14" fill="#0C1D3D" stroke="url(#nq-chrome)" strokeWidth="3" />
            <path d="M309 184H331M309 194H331M309 204H331" stroke="#8FC2F5" strokeOpacity="0.7" strokeWidth="2" />
            <rect x="312" y="230" width="16" height="10" rx="3" fill="#173A7A" />
          </g>
          <ellipse cx="320" cy="482" rx="60" ry="10" fill="#0C1D3D" opacity="0.35" />
        </g>
      </svg>
      <canvas ref={canvasRef} className="nq-stage-dust" />
    </div>
  );
};

export default StageScene;
