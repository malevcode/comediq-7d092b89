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
}

export interface CheckHost {
  id: string;
  ig: string;
  name: string | null;
  mics: CheckMic[];
}

/** This week and next: today plus 13 days. */
const WINDOW_DAYS = 13;

const windowEnd = (now: Date) => new Date(now.getFullYear(), now.getMonth(), now.getDate() + WINDOW_DAYS);

function minutesOf(time: string | null): number {
  const match = time?.match(/^(\d{1,2}):(\d{2})\s*(AM|PM)$/i);
  if (!match) return 24 * 60;
  return ((Number(match[1]) % 12) + (match[3].toUpperCase() === "PM" ? 12 : 0)) * 60 + Number(match[2]);
}

/** The nights this mic should run in the window. Tonight drops off once it has started. */
export function nightsOf(mic: CheckMic, now = new Date()): Date[] {
  const end = windowEnd(now);
  // The label wins over a bare "bi_weekly": "*1st/3rd Sun*" pins the dates down.
  const nth = `${mic.name ?? ""} ${mic.custom ?? ""}`.match(/(1st|2nd)\s*(?:\/|&|and)?\s*(3rd|4th)/i);
  const frequencies: MicFrequency[] =
    nth && mic.frequency !== "weekly"
      ? nth[1].toLowerCase() === "1st" ? ["1st_of_month", "3rd_of_month"] : ["2nd_of_month", "4th_of_month"]
      : [mic.frequency || "weekly"];
  return frequencies
    .flatMap((frequency) =>
      getUpcomingOccurrences(mic.day, frequency, 3, now, parseBiweeklyAnchor(mic.custom), parseDateList(mic.custom)))
    .filter((date) => date <= end)
    .filter((date) => toIsoDate(date) !== toIsoDate(now) || now.getHours() * 60 + now.getMinutes() < minutesOf(mic.time))
    .sort((a, b) => a.getTime() - b.getTime());
}

/** Runs some weeks, but nothing on file says which. */
const datesUnknown = (mic: CheckMic, now: Date) =>
  nightsOf(mic, now).length === 0 &&
  ((mic.frequency === "bi_weekly" && !parseBiweeklyAnchor(mic.custom) && !/(1st|2nd).*(3rd|4th)/i.test(`${mic.name} ${mic.custom}`)) ||
    (mic.frequency === "custom" && parseDateList(mic.custom).length === 0));

const isPastPopUp = (mic: CheckMic, now: Date) => mic.frequency === "one_off" && nightsOf(mic, now).length === 0;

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

export function firstMessage(host: CheckHost, sender: Sender, now = new Date()): string {
  const first = firstNameOf(host.name);
  const who = sender.isAdmin
    ? `it's ${sender.name} from Comediq.`
    : `I'm ${sender.name}, I'm helping Comediq keep the NYC open mic list right.`;
  const hi = first ? `Hey ${first}, ${who}` : `Hey! ${who[0].toUpperCase()}${who.slice(1)}`;
  const month = now.getMonth();
  const holidays = (month === 11 && now.getDate() >= 14) || (month === 0 && now.getDate() <= 3);
  const check = `Quick ${holidays ? "holiday " : ""}check so nobody shows up to a dark room: `;
  const until = formatOccurrence(windowEnd(now), new Date(0));

  if (host.mics.every((mic) => isPastPopUp(mic, now))) {
    return `${hi} ${check}are you running any open mics between now and ${until}? Send me the days and times and we'll get them listed. If you're dark, just say so.`;
  }
  const live = host.mics.filter((mic) => nightsOf(mic, now).length > 0 || datesUnknown(mic, now));
  if (live.length === 0) {
    const mics = host.mics.filter((mic) => !isPastPopUp(mic, now));
    return `${hi} Quick check on ${mics.map(micLabel).join(" and ")}: is it still running on its normal schedule? We want to keep your listing right.`;
  }
  if (live.length === 1) {
    const nights = nightsOf(live[0], now).map((date) => formatOccurrence(date, new Date(0)));
    const ask = nights.length ? `on for ${nights.join(" and ")}` : "on this week or next, and if so which date";
    return `${hi} ${check}is ${micLabel(live[0])} ${ask}? If you're skipping, just tell me which night and we'll hide only that one. Your listing stays up.`;
  }
  if (live.length <= 6) {
    return `${hi} ${check}are these on as normal through ${until}?\n\n${live.map((mic) => `- ${micLabel(mic)}`).join("\n")}\n\nIf you're skipping any, just tell me which nights and we'll hide only those. Your listings stay up.`;
  }
  return `${hi} ${check}Comediq lists ${live.length} of your mics. Are they all on as normal through ${until}? If any are off, just send me the days and times and we'll hide only those. Your listings stay up.`;
}

/** `token` is only ever there for an admin. A helper sends the public claim page. */
export function followUpMessage(host: CheckHost, token?: string | null): string {
  const mic = host.mics.length === 1 ? micLabel(host.mics[0]).replace(/ \([^)]*\)$/, "") : "one of your mics";
  const ask = token
    ? `could you add your name, number and email here? Takes 20 seconds, and it means we can reach you if something looks off: https://comediq.com/host/confirm/${token}\n\nThere's a box for a once-a-week check-in text. Uncheck it if you don't want those.`
    : `if you claim your listing here, you can mark a night off or fix details yourself, free: https://comediq.com/claim-mics`;
  return `Thank you, that helps a lot. One more thing: ${ask}\n\nAlso, would you want to try running signup for ${mic} right on Comediq? Comics grab a spot on their phone and you get the lineup, no paper list. It's free and takes about two minutes: https://comediq.com/host/start`;
}
