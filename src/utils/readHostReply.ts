import { toIsoDate } from "./micOccurrences.ts";
import type { CheckMic } from "./hostCheckMessages.ts";
import type { CheckReply } from "@/api/hostChecks";

/**
 * Reads a host's reply that somebody pasted in: the answer, which nights are
 * off, a phone number and an email. Plain rules, no AI and no cost. It only
 * ever fills in the form; a person still looks and saves.
 */

export interface Night {
  key: string;
  date: Date;
  mic: CheckMic;
}
export interface ReadReply {
  /** Null when the words do not clearly say. */
  reply: CheckReply | null;
  off: string[];
  phone: string;
  email: string;
}

const DAYS = ["sun(?:day)?", "mon(?:day)?", "tue(?:s|sday)?", "wed(?:s|nesday)?", "thu(?:r|rs|rsday)?", "fri(?:day)?", "sat(?:urday)?"];
const STOP = /\b(stop (messaging|texting|dming)|(don'?t|do not) (message|dm|contact|text) me|leave me alone|unsubscribe|remove me)\b|^\s*stop\W*$/;
const OVER = /\b(no longer (run|running|doing|happening|a thing|exists?)|(cancell?ed|closed|done|over) (for good|permanently)|permanently (closed|cancell?ed)|shut ?down|mic (is|has) (over|ended|done|dead)|not (doing|running) (it|the mic|this mic|that mic) any ?more|(stopped|quit) (doing|running) (it|the mic))\b/;
const ALL_GOOD = /\b(no (changes|skips|cancell?ations)|nothing (is )?off|not (skipping|cancell?ing)( any(thing)?)?|none (are )?off)\b/g;
const OFF = /\b(off|skip(ping|ped)?|dark|cancell?(ed|ing)?|closed|no mics?|not (on|running|doing|having|happening)|(isn'?t|aren'?t|won'?t|ain'?t)|break|hiatus|except|besides|other than|minus)\b/;
/** A new time or place. The mic is on, and it says nothing about which nights are off. */
export const CHANGE = /\b(mov(ed|ing)|new (time|venue|day|spot|location|name)|now (at|on|starts?)|starts? at|instead of|chang(ed|ing) (the|to|our))\b/;
const ON = /\b(yes|yes+s|yep|yeah|yea|yup|on|running|both|normal|usual|good to go|all good|confirmed|correct|happening|still going|sure|absolutely)\b|^\s*y\W*$/;

/** Does this bit of text point at this night? */
function mentions(text: string, night: Night, now: Date): boolean {
  const { date } = night;
  const month = date.getMonth();
  const day = date.getDate();
  const times = [...text.matchAll(/\b(\d{1,2})(?::(\d{2}))?\s*(am|pm)\b/g)].map((m) => `${Number(m[1])}:${m[2] ?? "00"} ${m[3].toUpperCase()}`);
  if (times.length && !times.includes(night.mic.time ?? "")) return false;

  const holiday =
    (month === 11 && day === 24 && /\b(christmas|xmas|x-mas) eve\b/.test(text)) ||
    (month === 11 && day === 25 && /\b(christmas|xmas|x-mas)( day)?\b(?! (eve|week|break))/.test(text)) ||
    (month === 11 && day === 31 && /\b(new year'?s eve|nye)\b/.test(text)) ||
    (month === 0 && day === 1 && /\b(new year'?s( day)?|nyd)\b(?! eve)/.test(text));
  if (holiday) return true;

  const short = date.toLocaleDateString("en-US", { month: "short" }).toLowerCase();
  const bare = text.replace(/\b\d{1,2}(:\d{2})?\s*(am|pm)\b/g, " ");
  const dated =
    new RegExp(`\\b0?${month + 1}\\/0?${day}\\b`).test(bare) ||
    new RegExp(`\\b${short}[a-z]*\\.? 0?${day}(st|nd|rd|th)?\\b`).test(bare) ||
    new RegExp(`\\b${day}(st|nd|rd|th)\\b`).test(bare);
  if (dated) return true;

  // A weekday or "this week" counts only when no exact date was given.
  if (/\b\d{1,2}(\/\d{1,2}|st|nd|rd|th)\b|\b(dec|jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov)[a-z]*\.? \d/.test(bare)) return false;
  const sunday = new Date(now.getFullYear(), now.getMonth(), now.getDate() + ((7 - now.getDay()) % 7));
  const inThisWeek = date <= sunday;
  const week = /\b(this|christmas|xmas) week\b/.test(text) ? inThisWeek : /\bnext week\b/.test(text) ? !inThisWeek : null;
  const weekday = new RegExp(`\\b${DAYS[date.getDay()]}s?\\b`).test(text);
  const anyWeekday = DAYS.some((name) => new RegExp(`\\b${name}s?\\b`).test(text));
  if (week === null) return weekday;
  return week && (!anyWeekday || weekday);
}

export function readHostReply(raw: string, nights: Night[], now = new Date()): ReadReply {
  const email = raw.match(/[^\s@,;<>()]+@[^\s@,;<>()]+\.[a-z]{2,}/i)?.[0] ?? "";
  const phone = raw.replace(email, " ").match(/(?:\+?1[\s.-]*)?\(?\b\d{3}\)?[\s.-]*\d{3}[\s.-]*\d{4}\b/)?.[0].trim() ?? "";
  const text = raw.replace(email || "\0", " ").replace(phone || "\0", " ").toLowerCase().replace(/[’‘]/g, "'").replace(/x-mas/g, "xmas");
  const done = (reply: CheckReply | null, off: string[] = []): ReadReply => ({ reply, off, phone, email });

  if (STOP.test(text)) return done("stop");
  if (OVER.test(text)) return done("over");

  // Small pieces, so "off the 24th but on the 31st" is read one half at a time.
  const pieces = text
    .replace(ALL_GOOD, " yes ")
    .replace(/\b(except|besides|other than|minus)\b/g, ". except")
    .split(/[.;!?\n]+|,(?! (?:dec|jan))|\bbut\b|\bthen\b/)
    .map((piece) => piece.trim())
    .filter(Boolean);
  const off = new Set<string>();
  let saidOff = false;
  let saidOn = false;
  let last: "off" | "on" | null = null;
  for (const piece of pieces) {
    const hit = nights.filter((night) => mentions(piece, night, now)).map((night) => night.key);
    if (CHANGE.test(piece) && !OFF.test(piece)) { saidOn = true; continue; }
    const state = OFF.test(piece) ? "off" : ON.test(piece.replace(/\bon (?=the |\w+day|dec|jan|\d)/g, " ")) || (/\bon\b/.test(piece) && hit.length > 0) ? "on" : null;
    if (state) last = state;
    if (state === "off" && !hit.length) saidOff = true;
    if (state === "on" && !hit.length) saidOn = true;
    // "Off the 24th, 25th and the 31st" carries on. "Off the 24th, and Monday
    // now starts at 7" does not: only a bare date takes the last word with it.
    if (!state && piece.split(/\s+/).length > 4) continue;
    if (hit.length && last === "off") hit.forEach((key) => off.add(key));
    if (hit.length && last === "on") { hit.forEach((key) => off.delete(key)); saidOn = true; }
  }

  if (off.size) return done(off.size === nights.length ? "skip" : "some", [...off]);
  if (saidOff) return saidOn ? done(null) : done("skip", nights.map((night) => night.key));
  return done(saidOn ? "on" : null);
}

export const nightKey = (mic: CheckMic, date: Date) => `${mic.id}|${toIsoDate(date)}`;
