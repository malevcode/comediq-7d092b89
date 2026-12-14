import { v3colors } from '@/theme/v3';
import type { Venue } from '@/utils/venues';

/**
 * Bubbles drawn once into images, so the map can render hundreds of them as a
 * symbol layer instead of hundreds of DOM markers.
 *
 * The important property is that a bubble is the SAME SIZE ON SCREEN at every
 * zoom: the layer sets a flat icon-size, and these images are drawn at the
 * device pixel ratio so they stay sharp without being scaled by the map.
 *
 * The look matches the markers this replaces: the venue's own round logo where
 * there is one, the Q for a Comediq-run room, otherwise two letters on a
 * Comediq blue. Everything is blue, white or cream.
 */

/**
 * Screen diameters, in CSS pixels, per the marker spec: 36px circles, 42px for
 * a Comediq-run room. The same size on screen at every zoom.
 *
 * Note: 36px is under a 44px tap target, so the layer's hit area is widened to
 * HITBOX_PX rather than left at the art's size.
 *
 * FEATURED_PX is kept for the older path and is no longer what sizes a
 * featured bubble: featured is the sky ring, drawn at the venue's own radius.
 */
export const BUBBLE_PX = 36;
export const COMEDIQ_PX = 42;
export const FEATURED_PX = 56;

/** What a bubble answers clicks and taps over, whatever the art measures. */
export const HITBOX_PX = 44;

const RING = 2;
const FEATURED_RING = 3;

/** Blues the initials bubbles cycle through. No green anywhere. */
const PALETTE: Array<[string, string]> = [
  [v3colors.royal, v3colors.cream],
  [v3colors.deep, v3colors.cream],
  ['#2F66C4', v3colors.cream],
  [v3colors.sky, v3colors.ink],
];

export function venueHash(key: string): number {
  let hash = 0;
  for (let i = 0; i < key.length; i += 1) hash = (hash * 31 + key.charCodeAt(i)) >>> 0;
  return hash;
}

/** What a venue's bubble should look like. The id doubles as the image name. */
export interface BubbleSpec {
  id: string;
  size: number;
  featured: boolean;
  /** A remote logo, if the venue has one. */
  logoUrl: string | null;
  /** Drawn when there is no logo. */
  initials: string;
  /** Comediq-run rooms use the Q instead of initials. */
  useQ: boolean;
  /** Shows are rounded squares rather than circles. */
  square: boolean;
}

export function bubbleSpecFor(venue: Venue, featured: boolean): BubbleSpec {
  const logoUrl = venue.iconUrl || venue.bannerUrl || null;
  const useQ = !logoUrl && venue.tier === 'comediq';
  const square = Boolean(venue.isShow);
  // Two sizes only: a Comediq-run room is the bigger circle, everything else
  // the smaller one. Featured is the ring, not a bigger bubble.
  const size = venue.tier === 'comediq' ? COMEDIQ_PX : BUBBLE_PX;

  // The id has to change whenever the drawing would, or the map reuses a
  // stale image.
  const id = [
    'bub',
    size,
    featured ? 'f' : 'n',
    square ? 's' : 'c',
    logoUrl ? `l${venueHash(logoUrl)}` : useQ ? 'q' : `i${venue.initials}${venueHash(venue.key) % PALETTE.length}`,
  ].join('-');

  return { id, size, featured, logoUrl, initials: venue.initials, useQ, square };
}

function roundedPath(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function loadImage(url: string): Promise<HTMLImageElement | null> {
  return new Promise((resolve) => {
    const img = new Image();
    // Needed to read the pixels back out of the canvas. A host's logo served
    // without CORS simply falls back to initials rather than breaking the map.
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = url;
  });
}

/**
 * Draws one bubble and hands back pixels Mapbox can use.
 *
 * `pixelRatio` is passed to addImage so the map treats the bitmap as
 * `size` CSS pixels however dense the screen is.
 */
export async function drawBubble(
  spec: BubbleSpec,
  ratio: number,
): Promise<{ width: number; height: number; data: Uint8Array } | null> {
  const pad = 4; // room for the shadow
  const box = spec.size + pad * 2;
  const canvas = document.createElement('canvas');
  canvas.width = Math.round(box * ratio);
  canvas.height = Math.round(box * ratio);

  const ctx = canvas.getContext('2d');
  if (!ctx) return null;
  ctx.scale(ratio, ratio);

  const cx = box / 2;
  const cy = box / 2;
  const r = spec.size / 2;
  const ring = spec.featured ? FEATURED_RING : RING;

  // The soft drop shadow sits under everything else.
  ctx.save();
  ctx.shadowColor = 'rgba(8,20,43,0.35)';
  ctx.shadowBlur = 6;
  ctx.shadowOffsetY = 2;
  ctx.fillStyle = v3colors.white;
  if (spec.square) {
    roundedPath(ctx, cx - r, cy - r, spec.size, spec.size, spec.size * 0.28);
  } else {
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
  }
  ctx.fill();
  ctx.restore();

  // The fill, clipped to the bubble's shape.
  ctx.save();
  if (spec.square) {
    roundedPath(ctx, cx - r + ring, cy - r + ring, spec.size - ring * 2, spec.size - ring * 2, spec.size * 0.24);
  } else {
    ctx.beginPath();
    ctx.arc(cx, cy, r - ring, 0, Math.PI * 2);
  }
  ctx.clip();

  let drewLogo = false;
  if (spec.logoUrl) {
    const img = await loadImage(spec.logoUrl);
    if (img) {
      // Cover, so a rectangular flier fills the circle without squashing.
      const side = Math.min(img.width, img.height) || 1;
      ctx.drawImage(
        img,
        (img.width - side) / 2,
        (img.height - side) / 2,
        side,
        side,
        cx - r + ring,
        cy - r + ring,
        spec.size - ring * 2,
        spec.size - ring * 2,
      );
      drewLogo = true;
    }
  }

  if (!drewLogo && spec.useQ) {
    ctx.fillStyle = v3colors.white;
    ctx.fillRect(cx - r, cy - r, spec.size, spec.size);
    const q = await loadImage('/brand/comediq-q-logo.png');
    if (q) {
      const inset = spec.size * 0.52;
      ctx.drawImage(q, cx - inset / 2, cy - inset / 2, inset, inset);
    }
  } else if (!drewLogo) {
    const [bg, fg] = PALETTE[venueHash(spec.id) % PALETTE.length];
    ctx.fillStyle = bg;
    ctx.fillRect(cx - r, cy - r, spec.size, spec.size);
    ctx.fillStyle = fg;
    ctx.font = `800 ${Math.round(spec.size * 0.38)}px Archivo, system-ui, sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(spec.initials.slice(0, 2), cx, cy + 1);
  }
  ctx.restore();

  // The ring last, so it sits over the fill.
  ctx.lineWidth = ring;
  ctx.strokeStyle = spec.featured ? v3colors.sky : v3colors.white;
  if (spec.square) {
    roundedPath(ctx, cx - r + ring / 2, cy - r + ring / 2, spec.size - ring, spec.size - ring, spec.size * 0.26);
  } else {
    ctx.beginPath();
    ctx.arc(cx, cy, r - ring / 2, 0, Math.PI * 2);
  }
  ctx.stroke();

  const pixels = ctx.getImageData(0, 0, canvas.width, canvas.height);
  return {
    width: canvas.width,
    height: canvas.height,
    data: new Uint8Array(pixels.data.buffer.slice(0)),
  };
}
