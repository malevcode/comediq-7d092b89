/**
 * The colored stripe down the left of every mic card. One place, so the card,
 * the detail modal, and anything added later cannot drift apart.
 *
 * Palette only (2026-12-29): royal #1E4894, deep #173A7A, navy #0C1D3D,
 * cream #F4EDE1, sky #8FC2F5, white, and mixes of those. No brown, orange,
 * purple or green. Comediq partner mics use sky #8FC2F5 (set by the card).
 *
 * Two sets: one for light surfaces (white cards) and one for dark surfaces
 * (blue cards), so the strip always shows.
 */
const BOROUGH_OUTLINES: Record<string, string> = {
  Manhattan: "#1E4894", // royal
  Brooklyn: "#0C1D3D", // navy
  Queens: "#5B8BD0", // royal and sky, half and half
  Bronx: "#173A7A", // deep
  "Staten Island": "#8A97B1", // navy tint
};
const DEFAULT_OUTLINE = "#B6C2D6";

const BOROUGH_OUTLINES_ON_DARK: Record<string, string> = {
  Manhattan: "#8FC2F5", // sky
  Brooklyn: "#F4EDE1", // cream
  Queens: "#C7E1FA", // light sky
  Bronx: "#FFFFFF",
  "Staten Island": "#A9B8D3",
};
const DEFAULT_OUTLINE_ON_DARK = "#7F97C4";

export const getBoroughOutline = (borough?: string | null): string =>
  BOROUGH_OUTLINES[(borough || "").trim()] || DEFAULT_OUTLINE;

/** Same idea for dark (blue) cards. */
export const getBoroughOutlineOnDark = (borough?: string | null): string =>
  BOROUGH_OUTLINES_ON_DARK[(borough || "").trim()] || DEFAULT_OUTLINE_ON_DARK;
