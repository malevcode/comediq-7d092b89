import type { OpenMic } from "@/types/openMic";
import { costLabel } from "./micData";

/**
 * Money on the new site always shows cents: "$5" becomes "$5.00",
 * "$20 a month" becomes "$20.00 a month". "Free" and any other words are
 * left exactly as written. A bare number ("5") is read as dollars.
 */
export function money(text: string): string {
  const t = (text || "").trim();
  if (/^\d{1,4}(\.\d{1,2})?$/.test(t)) return `$${Number(t).toFixed(2)}`;
  return t.replace(/\$\s?(\d{1,4}(?:\.\d{1,2})?)(?![\d.,])/g, (_, n: string) => `$${Number(n).toFixed(2)}`);
}

/** A mic's cost, ready to show: cents on prices, "Cost not listed" when empty. */
export function costText(mic: OpenMic): string {
  const c = costLabel(mic);
  return c === "Not listed" ? "Cost not listed" : money(c);
}

/** Just the leading price of a mic ("$5.00", "Free"), or null when it does not start with one. */
export function leadPrice(mic: OpenMic): { price: string; rest: string } | null {
  const c = costLabel(mic);
  if (c === "Not listed") return null;
  if (/^free\b/i.test(c)) return { price: "Free", rest: c.replace(/^free\b[\s,.:-]*/i, "") };
  const m = c.match(/^\$?\s?(\d{1,4}(?:\.\d{1,2})?)(?![\d.,])\s*(.*)$/);
  if (!m) return null;
  return { price: `$${Number(m[1]).toFixed(2)}`, rest: m[2] };
}
