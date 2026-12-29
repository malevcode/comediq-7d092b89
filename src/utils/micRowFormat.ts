/**
 * Formatters for the tight mic row (MicRowTight, Option C, 2026-12-29).
 *
 * The row shows the price big ("$5") with the rest of the cost text small
 * under it ("+ 1 drink"), and the set length as "5 min sets". Anything that
 * does not parse falls back to the raw text, so nothing is ever hidden; the
 * full wording is always in the expanded details too.
 */

export interface MicPrice {
  /** The big part: "Free", "$5", "$5.90". Empty when the text did not parse. */
  big: string;
  /** The small part under it: "+ 1 drink", "includes a free drink". */
  note: string;
  /** True when the cost text did not parse and `note` holds all of it. */
  fallback: boolean;
}

const EMPTY_COSTS = new Set(["", "not specified", "n/a", "na", "unknown", "tbd", "?"]);

/** Tidies the leftover after the price: no stray brackets, commas or dashes. */
function cleanNote(rest: string): string {
  return rest
    .replace(/[()]/g, " ")
    .replace(/^[\s,;:/\-|]+/, "")
    .replace(/[\s,;:/\-|]+$/, "")
    .replace(/\s{2,}/g, " ")
    .trim();
}

/**
 * "$5 + 1 drink" -> { big: "$5", note: "+ 1 drink" }
 * "$10 (includes a free drink)" -> { big: "$10", note: "includes a free drink" }
 * "Free" -> { big: "Free", note: "" }
 * "5" -> { big: "$5", note: "" }
 * "" or "Not specified" -> { big: "", note: "Cost not listed", fallback: true }
 * "Buy a drink" -> { big: "", note: "Buy a drink", fallback: true }
 */
export function parseMicPrice(cost?: string | null): MicPrice {
  const text = (cost ?? "").trim();
  if (EMPTY_COSTS.has(text.toLowerCase())) {
    // Unknown is not the same as free, so this says so instead of "Free".
    return { big: "", note: "Cost not listed", fallback: true };
  }
  if (/^free\b/i.test(text)) {
    return { big: "Free", note: cleanNote(text.slice(4)), fallback: false };
  }
  const dollar = text.match(/^\$\s?(\d+(?:\.\d{2})?)/);
  if (dollar) {
    return { big: `$${dollar[1]}`, note: cleanNote(text.slice(dollar[0].length)), fallback: false };
  }
  // A bare number is a dollar amount in this data ("5" means $5).
  const bare = text.match(/^(\d+(?:\.\d{2})?)(?=\s*$|\s*(?:cash|dollars?|bucks|\+|plus|\(|,|\/))/i);
  if (bare) {
    return { big: `$${bare[1]}`, note: cleanNote(text.slice(bare[0].length)), fallback: false };
  }
  return { big: "", note: text, fallback: true };
}

/** "5 minutes" -> "5 min sets", "5" -> "5 min sets", "5-7 min" -> "5-7 min sets". Empty when unknown. */
export function formatSets(stageTime?: string | null): string {
  const raw = (stageTime ?? "").trim();
  if (!raw) return "";
  const n = raw.replace(/\s*\b(minutes?|mins?)\b\.?/gi, "").trim();
  if (/^\d+(\s*(?:-|to)\s*\d+)?$/i.test(n)) return `${n.replace(/\s*to\s*/i, "-").replace(/\s*-\s*/, "-")} min sets`;
  return "";
}

/** Joins the parts that exist with " · ", so there is never a stray separator. */
export function joinBits(...parts: Array<string | null | undefined | false>): string {
  return parts.map((p) => (typeof p === "string" ? p.trim() : "")).filter(Boolean).join(" · ");
}

/** Apple Maps on iPhone and iPad, Google Maps everywhere else. Same rule as the old card. */
export function getMicMapUrl(location: string, venueName: string): string {
  const searchQuery = encodeURIComponent(`${venueName}, ${location}`);
  const isIOS = typeof navigator !== "undefined" && /iPad|iPhone|iPod/.test(navigator.userAgent);
  return isIOS
    ? `https://maps.apple.com/?q=${searchQuery}`
    : `https://www.google.com/maps/search/?api=1&query=${searchQuery}`;
}
