import { useEffect, useRef } from "react";

/**
 * A quiet dot grid in Comediq blue with a slow ripple running through it
 * (Fluence's GridAnimator idea, redrawn on a plain canvas). Decorative,
 * behind one section only. Pauses off screen; a still grid with reduced
 * motion.
 */
const GridRipple = ({ gap = 26, color = "30, 72, 148" }: { gap?: number; color?: string }) => {
  const ref = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = ref.current;
    const ctx = canvas?.getContext("2d");
    if (!canvas || !ctx) return;
    const reduce = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
    let w = 0;
    let h = 0;
    let raf = 0;
    let visible = false;
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const ripples: { x: number; y: number; t: number }[] = [];
    let nextAt = 0;

    const resize = () => {
      const rect = canvas.getBoundingClientRect();
      w = rect.width;
      h = rect.height;
      canvas.width = Math.round(w * dpr);
      canvas.height = Math.round(h * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      draw(performance.now());
    };

    const draw = (now: number) => {
      ctx.clearRect(0, 0, w, h);
      for (let y = gap / 2; y < h; y += gap) {
        for (let x = gap / 2; x < w; x += gap) {
          let boost = 0;
          for (const r of ripples) {
            const age = (now - r.t) / 1000;
            const radius = age * 220;
            const d = Math.hypot(x - r.x, y - r.y);
            const band = Math.abs(d - radius);
            if (band < 40) boost = Math.max(boost, (1 - band / 40) * Math.max(0, 1 - age / 3.2));
          }
          ctx.fillStyle = `rgba(${color}, ${0.13 + boost * 0.45})`;
          ctx.beginPath();
          ctx.arc(x, y, 1.4 + boost * 1.6, 0, Math.PI * 2);
          ctx.fill();
        }
      }
    };

    const loop = (now: number) => {
      raf = 0;
      if (!visible) return;
      if (now > nextAt) {
        ripples.push({ x: Math.random() * w, y: Math.random() * h, t: now });
        nextAt = now + 2600 + Math.random() * 1600;
      }
      while (ripples.length && now - ripples[0].t > 3400) ripples.shift();
      draw(now);
      raf = requestAnimationFrame(loop);
    };

    const ro = new ResizeObserver(resize);
    ro.observe(canvas);
    resize();
    if (reduce) return () => ro.disconnect();

    const io = new IntersectionObserver((entries) => {
      visible = entries.some((e) => e.isIntersecting);
      if (visible && !raf) raf = requestAnimationFrame(loop);
    });
    io.observe(canvas);
    return () => {
      ro.disconnect();
      io.disconnect();
      if (raf) cancelAnimationFrame(raf);
    };
  }, [gap, color]);

  return <canvas ref={ref} className="nq-grid-ripple" aria-hidden="true" />;
};

export default GridRipple;
