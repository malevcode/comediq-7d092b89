/**
 * Formatters for the tight mic row (MicRowTight, Option C, 2026-12-29).
 *
 * The row shows the price big ("$5") with the rest of the cost text small
 * under it ("+ 1 drink"), and the set length as "5 min sets". Anything that
 * does not parse falls back to the raw text, so nothing is ever hidden; the
 * full wording is always in the expanded details too.
 *
 * Money rule (2026-12-29): every dollar amount shows cents. "$5" -> "$5.00",
 * "$5.9" -> "$5.90". "Free" stays "Free", unknown stays "Cost not listed".
 * Use formatMoney for one amount and formatCostText for a whole cost line.
 */

/** "5" or "5.9" or "$5" -> "$5.00" / "$5.90". Returns "" for anything that is not a number. */
export function formatMoney(amount: string | number): string {
  const n = typeof amount === "number" ? amount : Number(String(amount).replace(/[$,\s]/g, ""));
  if (!Number.isFinite(n)) return "";
  return `$${n.toFixed(2)}`;
}

/** Every "$5" or "$5.9" inside a line of text becomes "$5.00" / "$5.90". */
export function withCents(text: string): string {
  return text.replace(/\$\s?(\d+(?:,\d{3})*)(?:\.(\d{1,2}))?(?!\d)/g, (_m, whole: string, cents?: string) =>
    formatMoney(`${whole.replace(/,/g, "")}.${cents ?? "0"}`),
  );
}

/**
 * A whole cost line for display: "$5 + 1 drink" -> "$5.00 + 1 drink",
 * "5" -> "$5.00", "" -> "Cost not listed", "Free" -> "Free".
 */
export function formatCostText(cost?: string | null): string {
  const p = parseMicPrice(cost);
  if (p.fallback) return withCents(p.note);
  return p.note ? `${p.big} ${p.note}` : p.big;
}

export interface MicPrice {
  /** The big part: "Free", "$5.00", "$5.90". Empty when the text did not parse. */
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
 * "$5 + 1 drink" -> { big: "$5.00", note: "+ 1 drink" }
 * "$10 (includes a free drink)" -> { big: "$10.00", note: "includes a free drink" }
 * "Free" -> { big: "Free", note: "" }
 * "5" -> { big: "$5.00", note: "" }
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
    return { big: "Free", note: withCents(cleanNote(text.slice(4))), fallback: false };
  }
  const dollar = text.match(/^\$\s?(\d+(?:\.\d{1,2})?)(?!\d)/);
  if (dollar) {
    return { big: formatMoney(dollar[1]), note: withCents(cleanNote(text.slice(dollar[0].length))), fallback: false };
  }
  // A bare number is a dollar amount in this data ("5" means $5).
  const bare = text.match(/^(\d+(?:\.\d{1,2})?)(?=\s*$|\s*(?:cash|dollars?|bucks|\+|plus|\(|,|\/))/i);
  if (bare) {
    return { big: formatMoney(bare[1]), note: withCents(cleanNote(text.slice(bare[0].length))), fallback: false };
  }
  return { big: "", note: withCents(text), fallback: true };
}

/** "5 minutes" -> "5 min sets", "5" -> "5 min sets", "5-7 min" -> "5-7 min sets". Empty when unknown. */
export function formatSets(stageTime?: string | null): string {
  const raw = (stageTime ?? "").trim();
  if (!raw) return "";
  const n = raw.replace(/\s*\b(minutes?|mins?)\b\.?/gi, "").trim();
  if (/^\d+(\s*(?:-|to)\s*\d+)?$/i.test(n)) return `${n.replace(/\s*to\s*/i, "-").replace(/\s*-\s*/, "-")} min sets`;
  return "";
}

/** Dec 30, 2026: stage time on its own, without "sets": "5 minutes" -> "5 min", "3-5" -> "3-5 min". */
export function formatStage(stageTime?: string | null): string {
  return formatSets(stageTime).replace(/ sets$/, "");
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

/* ---------- Card info line (mobile card pass, 2026-12-29) ----------
 * "TUE · 4:00 to 5:30 PM · 5 min sets". Price sits big on the right.
 */

/** "Tuesday" -> "TUE". Empty when unknown. */
export function formatDayShort(day?: string | null): string {
  return (day ?? "").trim().slice(0, 3).toUpperCase();
}

/** "4 pm", "4:00 PM", "16:00" -> minutes after midnight. Null when it does not parse. */
export function parseClock(time?: string | null): number | null {
  const m = (time ?? "").trim().toLowerCase().match(/^(\d{1,2})(?::(\d{2}))?\s*(am|pm|a\.m\.|p\.m\.)?/);
  if (!m) return null;
  let h = Number(m[1]);
  const min = Number(m[2] ?? 0);
  if (h > 23 || min > 59) return null;
  const mer = m[3]?.replace(/\./g, "");
  if (mer === "pm" && h < 12) h += 12;
  else if (mer === "am" && h === 12) h = 0;
  return h * 60 + min;
}

function clockParts(total: number): { hm: string; mer: "AM" | "PM" } {
  const t = ((total % 1440) + 1440) % 1440;
  const h24 = Math.floor(t / 60);
  const min = t % 60;
  const h12 = h24 % 12 === 0 ? 12 : h24 % 12;
  return { hm: `${h12}:${String(min).padStart(2, "0")}`, mer: h24 < 12 ? "AM" : "PM" };
}

/**
 * "4:00 PM" + "5:30 PM" -> "4:00 to 5:30 PM"; across noon -> "11:30 AM to 1:00 PM".
 * No end time: a mic runs 90 minutes (house rule), so the end is start + 90.
 * Falls back to the start text alone when the start does not parse.
 */
export function formatTimeSpan(start?: string | null, end?: string | null): string {
  const s = parseClock(start);
  if (s === null) return (start ?? "").trim();
  const parsedEnd = parseClock(end);
  const e = parsedEnd ?? s + 90;
  const a = clockParts(s);
  const b = clockParts(e);
  return a.mer === b.mer ? `${a.hm} to ${b.hm} ${b.mer}` : `${a.hm} ${a.mer} to ${b.hm} ${b.mer}`;
}
