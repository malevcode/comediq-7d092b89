import { v3colors } from "@/theme/v3";

/**
 * One look for every dropdown on the v3 pages.
 *
 * The native arrow sits hard against the right edge of the box, and on some
 * widths it drew on top of the border or past it. The fix is the usual one:
 * turn the native arrow off with `appearance: none`, paint our own chevron as
 * a background image inset from the edge, and leave enough right padding that
 * the longest option ("Running now and past", "Most mics run") can never slide
 * under it.
 *
 *   ARROW_INSET  how far the chevron sits in from the right edge
 *   pr-10        40px of text padding, which clears the 16px chevron plus its
 *                12px inset with room to spare
 *
 * Blue and white only: the chevron is drawn in the muted ink the rest of the
 * field uses, never a colour of its own.
 */

const ARROW_INSET = 12;
const ARROW_SIZE = 16;

/** A chevron, as a data URI so it needs no network and no icon component. */
function chevron(color: string): string {
  const svg =
    `<svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 16 16" fill="none">` +
    `<path d="M4 6l4 4 4-4" stroke="${color}" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"/>` +
    `</svg>`;
  return `url("data:image/svg+xml,${encodeURIComponent(svg)}")`;
}

/**
 * Pair with SELECT_CLASS. Pass the page's field style (background, border,
 * colour) and this adds the arrow on top of it.
 */
export function selectStyle(base: React.CSSProperties = {}): React.CSSProperties {
  return {
    background: v3colors.white,
    border: `1.5px solid ${v3colors.border}`,
    color: v3colors.ink,
    ...base,
    // After the spread, so a caller's `background` shorthand cannot wipe the
    // arrow out.
    backgroundImage: chevron(v3colors.muted),
    backgroundRepeat: "no-repeat",
    backgroundPosition: `right ${ARROW_INSET}px center`,
    backgroundSize: `${ARROW_SIZE}px ${ARROW_SIZE}px`,
    appearance: "none",
    WebkitAppearance: "none",
    MozAppearance: "none",
  };
}

/**
 * Height, shape and padding. `pr-10` is the whole point: 40px of right padding
 * clears the 16px chevron and its 12px inset, so the longest option cannot run
 * under the arrow on a narrow phone.
 *
 * Deliberately no width: a filter row wants a fixed one and a form wants
 * w-full, and a width here would fight whichever the caller adds.
 */
export const SELECT_CLASS =
  "h-11 max-w-full cursor-pointer truncate rounded-xl pl-3 pr-10 text-sm outline-none";

/** The same, at the body size the admin tables use. */
export const SELECT_CLASS_COMPACT =
  "h-11 max-w-full cursor-pointer truncate rounded-xl pl-3 pr-10 text-base outline-none";
