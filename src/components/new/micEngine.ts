/**
 * Draws the hero microphone on a plain 2D canvas (no WebGL, no library).
 *
 * How it works: the mic hangs on an invisible string of points. A slow wave
 * rolls through the string all the time, and each point is also on a spring,
 * so when you drag the mic it bends, then wobbles back. Every frame we draw
 * the cable, handle, head and the word along that string.
 *
 * With `reduce` on there is no loop: one still frame, and it only bends
 * while you drag it.
 */

const WORD = "Comediq";
const ROYAL = "#1E4894";
const DEEP = "#173A7A";
const NAVY = "#0C1D3D";
const SKY = "#8FC2F5";
const WHITE = "#FFFFFF";

/** Points on the string, and how it behaves. */
const N = 49;
const TENSION = 7000;
const SPRING = 60;
const DAMPING = 3.4;
const STEP = 1 / 240;

type Spot = { x: number; y: number; a: number };

export function mountMic(box: HTMLElement, canvas: HTMLCanvasElement, reduce: boolean): () => void {
  const ctx = canvas.getContext("2d");
  if (!ctx) return () => undefined;

  let w = 1;
  let h = 1;
  let dpr = 1;
  // The canvas is taller than its box by this much above and below, so a hard pull is not cut off.
  let bleed = 0;
  // Where the mic rests. Lower on phones, to stay clear of the 15k+ badge.
  let rest = 0.5;
  let phase = 0.6;
  let roll = 0;
  let scroll = 0;
  let visible = true;
  let raf = 0;
  let prev = 0;
  let carry = 0;

  // Up and down bend of each point, and the sideways slide of the whole mic.
  const bend = new Float32Array(N);
  const speed = new Float32Array(N);
  let slide = 0;
  let slideSpeed = 0;
  let entered = reduce;

  let drag: { id: number; x: number; y: number; node: number; from: number; slide: number } | null = null;
  let pullX = 0;
  let pullY = 0;
  let hover: { node: number; y: number } | null = null;

  // Sizes, worked out from the box so the whole mic always fits.
  let half = 30; // half the handle's thickness
  let R = 50; // head radius
  let total = 360; // tip of the head to the end of the handle
  let tip = 15; // x of the tip
  let size = 40; // letter size
  let letters: { ch: string; mid: number }[] = [];

  const setFont = (px: number) => {
    ctx.font = `800 ${px}px "Archivo", sans-serif`;
    // The wordmark is slightly wide; browsers without this just use the normal width.
    if ("fontStretch" in ctx) (ctx as unknown as { fontStretch: string }).fontStretch = "semi-expanded";
  };

  const measure = () => {
    setFont(100);
    const em = ctx.measureText(WORD).width / 100;
    // Everything is a multiple of `half`: head and collar 4, word 1.42em, room for the switch 3.
    const units = 4 + 1.42 * em + 3;
    half = Math.min((w - 34) / units, h * 0.215, 64);
    R = half * 1.75;
    size = half * 1.42;
    total = half * units;
    tip = (w - total) / 2;
    setFont(size);
    letters = WORD.split("").map((ch, i) => {
      const end = ctx.measureText(WORD.slice(0, i + 1)).width;
      return { ch, mid: end - ctx.measureText(ch).width / 2 };
    });
  };

  const bendAt = (x: number) => {
    const f = Math.min(N - 1.001, Math.max(0, (x / w) * (N - 1)));
    const i = Math.floor(f);
    const t = f - i;
    // Catmull-Rom curve: a smooth line through the points, no ripples.
    const p0 = bend[Math.max(0, i - 1)];
    const p1 = bend[i];
    const p2 = bend[i + 1];
    const p3 = bend[Math.min(N - 1, i + 2)];
    return p1 + 0.5 * t * (p2 - p0 + t * (2 * p0 - 5 * p1 + 4 * p2 - p3 + t * (3 * (p1 - p2) + p3 - p0)));
  };

  function draw() {
    ctx.setTransform(dpr, 0, 0, dpr, 0, bleed * dpr);
    ctx.clearRect(0, -bleed, w, h + 2 * bleed);
    ctx.lineJoin = "round";
    ctx.lineCap = "round";
    const line = Math.max(2.5, half * 0.075);

    // 1. The string, left to right, with the distance travelled along it.
    const amp = Math.min(h * 0.085, half * 0.85) * (1 + 0.5 * scroll);
    const x0 = tip + slide;
    const xs: number[] = [];
    const ys: number[] = [];
    const ss: number[] = [];
    let len = 0;
    for (let x = x0; x <= Math.max(w, x0 + total) + 60; x += 4) {
      const y = h * rest + amp * Math.sin((2 * Math.PI * (x - x0)) / (total * 0.92) - phase) + bendAt(x);
      const n = xs.length;
      if (n) len += Math.hypot(x - xs[n - 1], y - ys[n - 1]);
      xs.push(x);
      ys.push(y);
      ss.push(len);
    }
    const last = xs.length - 1;
    const at = (s: number): Spot => {
      let lo = 0;
      let hi = last;
      while (hi - lo > 1) {
        const m = (lo + hi) >> 1;
        if (ss[m] < s) lo = m;
        else hi = m;
      }
      const f = (s - ss[lo]) / (ss[hi] - ss[lo] || 1);
      const p = Math.max(0, lo - 2);
      const q = Math.min(last, hi + 2);
      return {
        x: xs[lo] + (xs[hi] - xs[lo]) * f,
        y: ys[lo] + (ys[hi] - ys[lo]) * f,
        a: Math.atan2(ys[q] - ys[p], xs[q] - xs[p]),
      };
    };

    /** A strip along the string from s0 to s1; `up` and `down` are its edges. */
    const strip = (s0: number, s1: number, up: (s: number) => number, down: (s: number) => number) => {
      const steps = Math.max(2, Math.ceil((s1 - s0) / 5));
      const lower: number[][] = [];
      ctx.beginPath();
      for (let i = 0; i <= steps; i += 1) {
        const s = s0 + ((s1 - s0) * i) / steps;
        const p = at(s);
        const nx = -Math.sin(p.a);
        const ny = Math.cos(p.a);
        ctx.lineTo(p.x + nx * up(s), p.y + ny * up(s));
        lower.push([p.x + nx * down(s), p.y + ny * down(s)]);
      }
      for (let i = lower.length - 1; i >= 0; i -= 1) ctx.lineTo(lower[i][0], lower[i][1]);
      ctx.closePath();
    };

    const neck = R * 2.08;
    // The handle gets a little thinner toward the cable, with a rounded end.
    const thick = (s: number) => {
      const t = Math.min(1, Math.max(0, (s - neck) / (total - neck)));
      const fromEnd = Math.min(1, Math.max(0, (total - s) / (half * 0.4)));
      return half * (1 - 0.2 * t) * (0.62 + 0.38 * Math.sqrt(1 - (1 - fromEnd) ** 2));
    };

    // 2. Cable, off the right edge.
    ctx.beginPath();
    for (let i = 0; i <= last; i += 1) if (ss[i] >= total - 4) ctx.lineTo(xs[i], ys[i]);
    ctx.strokeStyle = NAVY;
    ctx.lineWidth = half * 0.26;
    ctx.stroke();
    strip(total - 2, total + half * 0.55, () => -half * 0.27, () => half * 0.27);
    ctx.fillStyle = NAVY;
    ctx.fill();

    // 3. Handle: royal blue, a light streak on top, a darker belly.
    strip(neck, total, (s) => -thick(s), thick);
    ctx.fillStyle = ROYAL;
    ctx.fill();
    strip(neck, total, (s) => thick(s) * 0.62, thick);
    ctx.fillStyle = DEEP;
    ctx.fill();
    strip(neck + half * 0.3, total - half * 0.5, (s) => -thick(s) * 0.86, (s) => -thick(s) * 0.74);
    ctx.fillStyle = "rgba(143,194,245,0.55)";
    ctx.fill();
    strip(neck, total, (s) => -thick(s), thick);
    ctx.strokeStyle = NAVY;
    ctx.lineWidth = line;
    ctx.stroke();

    // 4. On and off switch, the oval from the Q logo.
    const sw = at(total - half * 1.15);
    ctx.save();
    ctx.translate(sw.x, sw.y);
    ctx.rotate(sw.a);
    ctx.beginPath();
    ctx.ellipse(0, 0, half * 0.44, half * 0.21, 0, 0, 2 * Math.PI);
    ctx.fillStyle = WHITE;
    ctx.fill();
    ctx.restore();

    // 5. The word, one letter at a time so it bends with the handle.
    setFont(size);
    ctx.textAlign = "center";
    ctx.textBaseline = "alphabetic";
    ctx.fillStyle = WHITE;
    const wordStart = neck + half * 0.72;
    for (const { ch, mid } of letters) {
      const p = at(wordStart + mid);
      ctx.save();
      ctx.translate(p.x, p.y);
      ctx.rotate(p.a);
      ctx.fillText(ch, 0, size * 0.32);
      ctx.restore();
    }

    // 6. Collar between the head and the handle.
    strip(R * 1.7, neck + half * 0.12, () => -half * 1.14, () => half * 1.14);
    ctx.fillStyle = WHITE;
    ctx.fill();
    ctx.strokeStyle = NAVY;
    ctx.lineWidth = line;
    ctx.stroke();

    // 7. Head: a sky blue ball with a mesh that rolls when you slide the mic.
    const head = at(R);
    ctx.save();
    ctx.translate(head.x, head.y);
    ctx.rotate(head.a);
    ctx.beginPath();
    ctx.arc(0, 0, R, 0, 2 * Math.PI);
    const glow = ctx.createRadialGradient(-R * 0.35, -R * 0.45, R * 0.1, 0, 0, R * 1.05);
    glow.addColorStop(0, "#E4F1FE");
    glow.addColorStop(0.5, SKY);
    glow.addColorStop(1, "#5E97DA");
    ctx.fillStyle = glow;
    ctx.fill();
    ctx.save();
    ctx.clip();
    ctx.strokeStyle = "rgba(12,29,61,0.5)";
    ctx.lineWidth = Math.max(1.2, half * 0.04);
    const spin = ((roll % 1) + 1) % 1;
    for (let i = -6; i <= 6; i += 1) {
      // Lines around the ball, squeezed toward its edge like a real grille.
      const lat = Math.sin(((i + spin) / 6) * (Math.PI / 2)) * R;
      const lon = Math.sin((i / 6) * (Math.PI / 2)) * R;
      if (Math.abs(i + spin) < 6) {
        ctx.beginPath();
        ctx.ellipse(0, 0, R, Math.abs(lat), 0, lat > 0 ? 0 : Math.PI, lat > 0 ? Math.PI : 2 * Math.PI);
        ctx.stroke();
      }
      ctx.beginPath();
      ctx.moveTo(lon, -R);
      ctx.lineTo(lon, R);
      ctx.stroke();
    }
    // The band around the middle of the grille.
    ctx.fillStyle = ROYAL;
    ctx.fillRect(R * 0.06, -R, R * 0.26, 2 * R);
    ctx.strokeStyle = NAVY;
    ctx.lineWidth = line * 0.8;
    ctx.strokeRect(R * 0.06, -R - 4, R * 0.26, 2 * R + 8);
    ctx.restore();
    ctx.beginPath();
    ctx.arc(0, 0, R, 0, 2 * Math.PI);
    ctx.strokeStyle = NAVY;
    ctx.lineWidth = line;
    ctx.stroke();
    ctx.restore();
  }

  /** Moves the springs forward by one tiny step. */
  const step = () => {
    for (let i = 0; i < N; i += 1) {
      const left = bend[Math.max(0, i - 1)];
      const right = bend[Math.min(N - 1, i + 1)];
      let force = TENSION * (left + right - 2 * bend[i]) - SPRING * bend[i] - DAMPING * speed[i];
      if (drag) {
        const g = Math.exp(-(((i - drag.node) / 7) ** 2));
        force += (pullY - bend[i]) * 1600 * g - speed[i] * 60 * g;
      } else if (hover) {
        const g = Math.exp(-(((i - hover.node) / 6) ** 2));
        force += hover.y * 26 * g;
      }
      speed[i] += force * STEP;
    }
    for (let i = 0; i < N; i += 1) bend[i] += speed[i] * STEP;
    const before = slide;
    const goal = drag ? pullX : 0;
    slideSpeed += ((goal - slide) * (drag ? 700 : 70) - slideSpeed * (drag ? 46 : entered ? 7 : 11)) * STEP;
    slide += slideSpeed * STEP;
    roll += (slide - before) / (R * 0.5);
  };

  const tick = (now: number) => {
    const dt = Math.min(0.05, prev ? (now - prev) / 1000 : 0.016);
    prev = now;
    phase += dt * 1.5;
    carry += dt;
    while (carry >= STEP) {
      step();
      carry -= STEP;
    }
    if (Math.abs(slide) < 2) entered = true;
    draw();
    raf = requestAnimationFrame(tick);
  };
  const start = () => {
    if (reduce || raf || !visible || document.hidden) return;
    prev = 0;
    raf = requestAnimationFrame(tick);
  };
  const stop = () => {
    if (raf) cancelAnimationFrame(raf);
    raf = 0;
  };

  const spot = (e: PointerEvent) => {
    // Works even if the canvas is shown scaled up or down.
    const r = canvas.getBoundingClientRect();
    return { x: ((e.clientX - r.left) / (r.width || 1)) * w, y: ((e.clientY - r.top) / (r.height || 1)) * (h + 2 * bleed) - bleed };
  };
  const nodeAt = (x: number) => Math.round(Math.min(1, Math.max(0, x / w)) * (N - 1));
  /** The further you pull, the more it resists. */
  const rubber = (d: number, max: number) => max * Math.tanh(d / max);

  const onDown = (e: PointerEvent) => {
    if (drag || e.button !== 0) return;
    const p = spot(e);
    const node = nodeAt(p.x);
    drag = { id: e.pointerId, x: p.x, y: p.y, node, from: bend[node], slide };
    pullX = slide;
    pullY = bend[node];
    hover = null;
  };
  const onMove = (e: PointerEvent) => {
    const p = spot(e);
    if (drag && e.pointerId === drag.id) {
      pullY = rubber(drag.from + p.y - drag.y, h * 0.34);
      pullX = rubber(drag.slide + p.x - drag.x, w * 0.3);
      if (reduce) {
        for (let i = 0; i < N; i += 1) bend[i] = pullY * Math.exp(-(((i - drag.node) / 11) ** 2));
        slide = pullX;
        draw();
      }
    } else if (!drag && !reduce && e.pointerType === "mouse" && e.target === canvas) {
      hover = { node: nodeAt(p.x), y: Math.max(-90, Math.min(90, p.y - h * rest)) };
    }
  };
  const onUp = (e: PointerEvent) => {
    if (!drag || e.pointerId !== drag.id) return;
    const p = spot(e);
    const tapped = Math.hypot(p.x - drag.x, p.y - drag.y) < 5 && e.type === "pointerup";
    // A tap thumps the mic, and the bump runs down the handle.
    if (tapped && !reduce) {
      for (let i = 0; i < N; i += 1) speed[i] -= 620 * Math.exp(-(((i - drag.node) / 4) ** 2));
    }
    drag = null;
    if (reduce) {
      bend.fill(0);
      slide = 0;
      draw();
    }
  };
  const onLeave = () => {
    hover = null;
  };
  const onScroll = () => {
    if (!reduce) scroll = Math.min(1, Math.max(0, window.scrollY / Math.max(1, h)));
  };
  const onVisibility = () => (document.hidden ? stop() : start());

  const resize = () => {
    w = Math.max(1, box.clientWidth);
    h = Math.max(1, box.clientHeight);
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.round(w * dpr);
    bleed = Math.max(0, (canvas.clientHeight - h) / 2);
    rest = w < 720 ? 0.68 : w < 1000 ? 0.58 : 0.54;
    canvas.height = Math.round((h + 2 * bleed) * dpr);
    measure();
    draw();
  };

  const io = new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting;
    if (visible) start();
    else stop();
  });
  const ro = new ResizeObserver(resize);

  canvas.addEventListener("pointerdown", onDown);
  canvas.addEventListener("pointerleave", onLeave);
  window.addEventListener("pointermove", onMove, { passive: true });
  window.addEventListener("pointerup", onUp);
  window.addEventListener("pointercancel", onUp);
  window.addEventListener("scroll", onScroll, { passive: true });
  document.addEventListener("visibilitychange", onVisibility);

  // On first view the mic is tossed in from the right by its cable.
  if (!reduce) {
    slide = box.clientWidth;
    for (let i = 0; i < N; i += 1) speed[i] = -260 * Math.sin((i / N) * Math.PI * 2);
  }
  resize();
  onScroll();
  io.observe(box);
  ro.observe(box);
  // Measure again once the wordmark font arrives.
  document.fonts
    ?.load('800 64px "Archivo"')
    .then(() => {
      measure();
      draw();
    })
    .catch(() => undefined);

  return () => {
    stop();
    io.disconnect();
    ro.disconnect();
    canvas.removeEventListener("pointerdown", onDown);
    canvas.removeEventListener("pointerleave", onLeave);
    window.removeEventListener("pointermove", onMove);
    window.removeEventListener("pointerup", onUp);
    window.removeEventListener("pointercancel", onUp);
    window.removeEventListener("scroll", onScroll);
    document.removeEventListener("visibilitychange", onVisibility);
  };
}
