import {
  formatOccurrence,
  getUpcomingOccurrences,
  parseBiweeklyAnchor,
  parseDateList,
  toIsoDate,
} from "./micOccurrences.ts";
import type { MicFrequency } from "@/types/openMic";

/** The DMs on /confirm, and the nights they ask about. Pure, so they can be tested. */

export interface CheckMic {
  id: string;
  name: string | null;
  day: string | null;
  time: string | null;
  venue: string | null;
  frequency: MicFrequency | null;
  custom: string | null;
  /** Dates already marked off on Comediq, "YYYY-MM-DD". */
  off?: string[] | null;
}

export interface CheckHost {
  id: string;
  ig: string;
  name: string | null;
  mics: CheckMic[];
  has_phone?: boolean;
  has_email?: boolean;
}

/** This week and next: today plus 13 days. */
const WINDOW_DAYS = 13;

/** The link asks further out than the DM: about six weeks, so Christmas covers January. */
export const LINK_DAYS = 40;

const windowEnd = (now: Date, days = WINDOW_DAYS) => new Date(now.getFullYear(), now.getMonth(), now.getDate() + days);

function minutesOf(time: string | null): number {
  const match = time?.match(/^(\d{1,2}):(\d{2})\s*(AM|PM)$/i);
  if (!match) return 24 * 60;
  return ((Number(match[1]) % 12) + (match[3].toUpperCase() === "PM" ? 12 : 0)) * 60 + Number(match[2]);
}

/** The nights we still need an answer about: in the window, not started, not already marked off. */
export const nightsOf = (mic: CheckMic, now = new Date(), days = WINDOW_DAYS): Date[] =>
  scheduledNights(mic, now, days).filter((date) => !mic.off?.includes(toIsoDate(date)));

/** The nights this mic should run in the window. Tonight drops off once it has started. */
export function scheduledNights(mic: CheckMic, now: Date, days = WINDOW_DAYS): Date[] {
  const end = windowEnd(now, days);
  // The label wins over a bare "bi_weekly": "*1st/3rd Sun*" pins the dates down.
  const nth = `${mic.name ?? ""} ${mic.custom ?? ""}`.match(/(1st|2nd)\s*(?:\/|&|and)?\s*(3rd|4th)/i);
  const frequencies: MicFrequency[] =
    nth && mic.frequency !== "weekly"
      ? nth[1].toLowerCase() === "1st" ? ["1st_of_month", "3rd_of_month"] : ["2nd_of_month", "4th_of_month"]
      : [mic.frequency || "weekly"];
  return frequencies
    .flatMap((frequency) =>
      getUpcomingOccurrences(mic.day, frequency, Math.ceil(days / 7) + 1, now, parseBiweeklyAnchor(mic.custom), parseDateList(mic.custom)))
    .filter((date) => date <= end)
    .filter((date) => toIsoDate(date) !== toIsoDate(now) || now.getHours() * 60 + now.getMinutes() < minutesOf(mic.time))
    .sort((a, b) => a.getTime() - b.getTime());
}

/** Runs some weeks, but nothing on file says which. */
const datesUnknown = (mic: CheckMic, now: Date) =>
  scheduledNights(mic, now).length === 0 &&
  ((mic.frequency === "bi_weekly" && !parseBiweeklyAnchor(mic.custom) && !/(1st|2nd).*(3rd|4th)/i.test(`${mic.name} ${mic.custom}`)) ||
    (mic.frequency === "custom" && parseDateList(mic.custom).length === 0));

const isPastPopUp = (mic: CheckMic, now: Date) => mic.frequency === "one_off" && scheduledNights(mic, now).length === 0;

export function micLabel(mic: CheckMic): string {
  const name = (mic.name ?? "your mic").replace(/\*[^*]*\*/g, "").replace(/\s+/g, " ").trim();
  // "5 Mark's Monday Mic" already says the time.
  const time = /^\d/.test(name) || !mic.time ? "" : ` ${mic.time.replace(":00", "")}`;
  return `${name} (${mic.day ?? "pop-up"}${time})`;
}

/** A first name, or null when the field holds a club, a pair or a note. */
export function firstNameOf(name: string | null): string | null {
  const match = name?.trim().match(/^([A-Z][a-z]+)(?: [A-Z])?(?: [A-Z][A-Za-z'’-]+){1,2}$/);
  if (!match) return null;
  return /\b(comedy|club|mic|host|staff|bag|tiny|pastor|the|pit|room|bar|show|music|inn)\b/i.test(name!) ? null : match[1];
}

export interface Sender {
  name: string;
  isAdmin: boolean;
}

const dayLabel = (date: Date) => formatOccurrence(date, new Date(0));

/** "Tue, Dec 22", or "6 nights from Tue, Dec 22 to Sun, Dec 27", for the nights we already have marked off, or null. */
function knownOff(mics: CheckMic[], now: Date): string | null {
  const dates = [...new Set(mics.flatMap((mic) => scheduledNights(mic, now).map(toIsoDate).filter((iso) => mic.off?.includes(iso))))].sort();
  if (!dates.length) return null;
  const label = (iso: string) => dayLabel(new Date(`${iso}T12:00:00`));
  return dates.length <= 2 ? dates.map(label).join(" and ") : `${dates.length} nights from ${label(dates[0])} to ${label(dates[dates.length - 1])}`;
}

/** The one thing we ask for besides the dates. Skipped when we already have a number. */
const askContact = (host: CheckHost) =>
  host.has_phone ? "" : `\n\nAlso, what's a good number${host.has_email ? "" : " and email"} for you? We'll send one text a month to check instead of a DM.`;

export const knownOffNights = (mics: CheckMic[], now = new Date()) => knownOff(mics, now);

export const hostLinkUrl = (code: string) => `https://comediq.com/confirm/${code}`;

/** With a code the host taps their own link. Without one they are asked to reply, as before. */
export function firstMessage(host: CheckHost, sender: Sender, now = new Date(), code?: string | null): string {
  const first = firstNameOf(host.name);
  const who = sender.isAdmin
    ? `it's ${sender.name} from Comediq.`
    : `I'm ${sender.name}, I'm helping Comediq keep the NYC open mic list right.`;
  const hi = first ? `Hey ${first}, ${who}` : `Hey! ${who[0].toUpperCase()}${who.slice(1)}`;
  // Old pop-ups have no nights to tap, so those hosts still just reply.
  if (code && !host.mics.every((mic) => isPastPopUp(mic, now))) {
    return `${hi} ${linkQuestion(host, now)} One tap here, no login: ${hostLinkUrl(code)}\n\nOr just reply here.`;
  }
  return `${hi} ${question(host, now)}${askContact(host)}`;
}

/** The short version, for when the link does the rest of the asking. */
function linkQuestion(host: CheckHost, now: Date): string {
  const live = host.mics.filter((mic) => nightsOf(mic, now).length > 0);
  const why = "Quick check so nobody shows up to a dark room:";
  if (live.length === 1) return `${why} is ${micLabel(live[0])} on for ${nightsOf(live[0], now).map(dayLabel).join(" and ")}?`;
  if (live.length > 1) return `${why} are your ${live.length} mics on through ${dayLabel(windowEnd(now))}?`;
  return `${why} ${host.mics.length === 1 ? `is ${micLabel(host.mics[0])}` : `are your ${host.mics.length} mics`} still running?`;
}

/** For a host who got a DM before links existed, or who has gone quiet. */
export const nudgeMessage = (code: string) =>
  `Hey, here's an easier way: tap this to say which nights your mic is on. One tap, no login: ${hostLinkUrl(code)}`;

function question(host: CheckHost, now: Date): string {
  const month = now.getMonth();
  const holidays = (month === 11 && now.getDate() >= 14) || (month === 0 && now.getDate() <= 3);
  const off = knownOff(host.mics, now);
  const check = `Quick ${holidays ? "holiday " : ""}check so nobody shows up to a dark room: ${off ? `we already have you off ${off}. Besides that, ` : ""}`;
  const until = dayLabel(windowEnd(now));

  if (host.mics.every((mic) => isPastPopUp(mic, now))) {
    return `${check}are you running any open mics between now and ${until}? Send me the days and times and we'll get them listed. If you're dark, just say so.`;
  }
  const live = host.mics.filter((mic) => nightsOf(mic, now).length > 0 || datesUnknown(mic, now));
  if (live.length === 0) {
    const mics = host.mics.filter((mic) => !isPastPopUp(mic, now));
    const what = mics.length <= 3 ? mics.map(micLabel).join(" and ") : `your ${mics.length} mics`;
    return off
      ? `We have ${what} marked off ${off}. Back on the normal schedule after that?`
      : `Quick check on ${what}: still running on the normal schedule? We want to keep your listing right.`;
  }
  if (live.length === 1) {
    const nights = nightsOf(live[0], now).map(dayLabel);
    const ask = nights.length ? `on for ${nights.join(" and ")}` : "on this week or next, and if so which date";
    return `${check}is ${micLabel(live[0])} ${ask}? If you're skipping, just tell me which night and we'll hide only that one. Your listing stays up.`;
  }
  if (live.length <= 6) {
    return `${check}are these on as normal through ${until}?\n\n${live.map((mic) => `- ${micLabel(mic)}`).join("\n")}\n\nIf you're skipping any, just tell me which nights and we'll hide only those. Your listings stay up.`;
  }
  return `${check}${off ? `are your ${live.length} mics` : `Comediq lists ${live.length} of your mics. Are they`} all on as normal through ${until}? If any are off, just send me the days and times and we'll hide only those. Your listings stay up.`;
}

/**
 * The second message. One ask at a time: a number if we still have none,
 * otherwise signup on Comediq.
 */
export function followUpMessage(host: CheckHost): string {
  if (!host.has_phone && !host.has_email) {
    return "Thank you, that helps a lot. What's a good number and email for you? We'll send one text a month to check on your mic instead of a DM.";
  }
  const mic = host.mics.length === 1 ? micLabel(host.mics[0]).replace(/ \([^)]*\)$/, "") : "one of your mics";
  return `Thank you, that helps a lot. One idea for ${mic}: you can run signup on Comediq for free. Comics grab a spot on their phone, you see the lineup and who showed up, and there's no paper list. It takes about two minutes to set up: https://comediq.com/host/start`;
}
