/**
 * Small, read-only helpers for the new site (/new). Every number and name the
 * new pages show comes from the same mic list the live site uses
 * (useOpenMics: public/mics.json plus the last 30 days from Supabase). Nothing
 * here writes anywhere.
 */
import { useMemo } from "react";
import { useOpenMics } from "@/hooks/useOpenMics";
import { micRunsOnDate } from "@/utils/micOccurrences";
import type { OpenMic } from "@/types/openMic";

export const DAYS = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];

/** The real contact address the rest of the site already uses. */
export const CONTACT_EMAIL = "bookings@comediq.com";
export const INSTAGRAM_APP = "https://instagram.com/comediqapp";
/** Comediq on the App Store (App Store Connect app id 6815501519, from comediq-app/eas.json). */
export const APP_STORE_URL = "https://apps.apple.com/us/app/id6815501519";
export const INSTAGRAM_MALEV = "https://instagram.com/malevcomedy";

/** Brand colour pairs a mic page can take. Blue family only, never green. */
const MIC_COLOURS = [
  { bg: "#1E4894", ink: "#FFFFFF", soft: "#8FC2F5" },
  { bg: "#173A7A", ink: "#FFFFFF", soft: "#8FC2F5" },
  { bg: "#0C1D3D", ink: "#FFFFFF", soft: "#8FC2F5" },
  { bg: "#8FC2F5", ink: "#0C1D3D", soft: "#1E4894" },
  { bg: "#FFFFFF", ink: "#0C1D3D", soft: "#1E4894" },
];

export type MicColour = (typeof MIC_COLOURS)[number];

export function micColour(mic: Pick<OpenMic, "uniqueIdentifier" | "slug">): MicColour {
  const key = mic.slug || mic.uniqueIdentifier || "";
  let hash = 0;
  for (let i = 0; i < key.length; i += 1) hash = (hash * 31 + key.charCodeAt(i)) >>> 0;
  return MIC_COLOURS[hash % MIC_COLOURS.length];
}

/** Today's date as New York sees it, so "tonight" means tonight in NYC. */
export function nyNow(): Date {
  return new Date(new Date().toLocaleString("en-US", { timeZone: "America/New_York" }));
}

export function startMinutes(time: string): number {
  const match = (time || "").trim().match(/^(\d{1,2})(?::(\d{2}))?\s*(am|pm)?/i);
  if (!match) return Number.MAX_SAFE_INTEGER;
  let hour = Number(match[1]);
  const period = match[3]?.toLowerCase();
  if (period === "pm" && hour < 12) hour += 12;
  if (period === "am" && hour === 12) hour = 0;
  return hour * 60 + Number(match[2] ?? 0);
}

/** "4:00 PM" becomes "4 PM", "4:30 PM" stays. */
export function shortTime(time: string): string {
  const match = (time || "").trim().match(/^(\d{1,2})(?::(\d{2}))?\s*(am|pm)?/i);
  if (!match) return time || "";
  const minutes = match[2] && match[2] !== "00" ? `:${match[2]}` : "";
  return `${match[1]}${minutes}${match[3] ? ` ${match[3].toUpperCase()}` : ""}`;
}

/** Drops schedule labels like "*SKIPS 9/14*" from a name for display. */
export function cleanName(name: string): string {
  return (name || "").replace(/\*[^*]*\*/g, "").replace(/\s{2,}/g, " ").trim();
}

export function stageLabel(mic: OpenMic): string {
  const raw = (mic.stageTime || "").trim();
  if (!raw) return "";
  return /^\d+$/.test(raw) ? `${raw} min` : raw;
}

export function costLabel(mic: OpenMic): string {
  return (mic.cost || "").trim() || "Not listed";
}

/** Groups the mic list's cities into the scenes Comediq talks about. */
export function sceneOf(mic: OpenMic): string {
  const city = (mic.city || "").toLowerCase();
  if (["los angeles", "riverside", "rancho cucamonga"].includes(city)) return "Los Angeles";
  if (city === "upstate ny") return "Hudson Valley";
  if (city.includes("austin")) return "Austin";
  return "New York";
}

export function whereLabel(mic: OpenMic): string {
  return [mic.venueName, mic.neighborhood || mic.borough].filter(Boolean).join(", ");
}

export function signupLabel(mic: OpenMic): string {
  const text = (mic.signUpInstructions || "").trim();
  if (text) return text;
  switch (mic.signupMethod) {
    case "online":
      return "Sign up online";
    case "comediq_slots":
      return "Sign up on Comediq";
    case "in_person":
      return "Sign up in person";
    default:
      return "Ask the host";
  }
}

export function verifiedDate(mic: OpenMic): string {
  const iso = mic.lastVerifiedAt || mic.lastConfirmedAt;
  if (!iso) return "";
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "";
  return date.toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" });
}

export function byStart(a: OpenMic, b: OpenMic): number {
  return startMinutes(a.startTime) - startMinutes(b.startTime);
}

export function dayIndex(mic: OpenMic): number {
  const i = DAYS.indexOf(mic.day);
  return i === -1 ? 7 : i;
}

/** Every mic, plus the counts the pages quote. */
export function useNewSiteMics() {
  const query = useOpenMics();
  const mics = useMemo(() => (query.data ?? []).filter((m) => m.slug && m.openMic), [query.data]);

  const stats = useMemo(() => {
    const venues = new Set(mics.map((m) => (m.venueName || "").trim().toLowerCase()).filter(Boolean));
    const scenes = new Set(mics.map(sceneOf));
    return { mics: mics.length, venues: venues.size, scenes: scenes.size };
  }, [mics]);

  return { mics, stats, isLoading: query.isLoading && mics.length === 0 };
}

/**
 * Mics running tonight in New York, still to come first, then earlier ones.
 * Falls back to the next days if tonight is thin.
 */
export function pickTonight(mics: OpenMic[], count: number): OpenMic[] {
  const now = nyNow();
  const minutesNow = now.getHours() * 60 + now.getMinutes();
  const nyMics = mics.filter((m) => sceneOf(m) === "New York");
  const tonight = nyMics.filter((m) => micRunsOnDate(m, now)).sort(byStart);
  const later = tonight.filter((m) => startMinutes(m.startTime) >= minutesNow);
  const picked = [...later, ...tonight.filter((m) => !later.includes(m))];
  // Prefer verified rooms when there are enough of them.
  const verified = picked.filter((m) => m.status === "verified");
  const ordered = verified.length >= count ? verified : picked;
  const result = ordered.slice(0, count);
  for (let offset = 1; result.length < count && offset < 7; offset += 1) {
    const day = new Date(now);
    day.setDate(now.getDate() + offset);
    nyMics
      .filter((m) => micRunsOnDate(m, day) && !result.includes(m))
      .sort(byStart)
      .slice(0, count - result.length)
      .forEach((m) => result.push(m));
  }
  return result;
}

export function isTonight(mic: OpenMic): boolean {
  return micRunsOnDate(mic, nyNow());
}

/** Splits a sign-up instruction into text and a link, if it holds one. */
export function linkIn(text: string): string | null {
  const match = (text || "").match(/https?:\/\/[^\s)]+/i);
  return match ? match[0].replace(/^Https/, "https") : null;
}
