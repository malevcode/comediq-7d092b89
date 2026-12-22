// Run: node --experimental-strip-types --test src/utils/readHostReply.test.ts
import { test } from "node:test";
import assert from "node:assert/strict";

import { nightsOf, type CheckMic } from "./hostCheckMessages.ts";
import { nightKey, readHostReply } from "./readHostReply.ts";

const now = new Date(2026, 11, 21, 17, 0);
const mic = (id: string, day: string, time: string): CheckMic => ({ id, name: id, day, time, venue: "Room", frequency: "weekly", custom: null });
const nights = (mics: CheckMic[]) => mics.flatMap((m) => nightsOf(m, now).map((date) => ({ key: nightKey(m, date), date, mic: m })));
const thu = nights([mic("thu", "Thursday", "6:00 PM")]);
const club = nights([mic("tue", "Tuesday", "7:00 PM"), mic("thu5", "Thursday", "5:00 PM"), mic("thu9", "Thursday", "9:00 PM"), mic("fri", "Friday", "6:00 PM")]);

const read = (text: string, list = thu) => {
  const r = readHostReply(text, list, now);
  return [r.reply, r.off.sort().join(" ")];
};

const cases: Array<[string, typeof thu, string | null, string]> = [
  ["Yes!", thu, "on", ""],
  ["yep both on", thu, "on", ""],
  ["We're on as usual, thanks", thu, "on", ""],
  ["no changes!", thu, "on", ""],
  ["Not skipping any", thu, "on", ""],
  ["Off the 24th, back on the 31st", thu, "some", "thu|2026-12-24"],
  ["skipping christmas eve", thu, "some", "thu|2026-12-24"],
  ["No mic 12/24 but 12/31 is on", thu, "some", "thu|2026-12-24"],
  ["Taking this week off", thu, "some", "thu|2026-12-24"],
  ["We're dark till january", thu, "skip", "thu|2026-12-24 thu|2026-12-31"],
  ["skipping both", thu, "skip", "thu|2026-12-24 thu|2026-12-31"],
  ["Off Christmas Eve and New Year's Eve", thu, "skip", "thu|2026-12-24 thu|2026-12-31"],
  ["All on except Christmas Day", club, "some", "fri|2026-12-25"],
  ["Everything is on, only the 9pm on Thursday the 24th is cancelled", club, "some", "thu9|2026-12-24"],
  ["All on except Christmas Day, and Tuesday now starts at 7", club, "some", "fri|2026-12-25"],
  ["Off the 24th, 25th", club, "some", "fri|2026-12-25 thu5|2026-12-24 thu9|2026-12-24"],
  ["Skipping Friday the 25th, see you all at the Tuesday one", club, "some", "fri|2026-12-25"],
  ["We moved to 8pm on Thursdays", thu, "on", ""],
  ["No mics Friday", club, "some", "fri|2026-12-25 fri|2027-01-01"],
  ["The mic is over, bar closed for good", thu, "over", ""],
  ["we're not running it anymore", thu, "over", ""],
  ["stop messaging me", thu, "stop", ""],
  ["who is this?", thu, null, ""],
  ["let me check and get back to you", thu, null, ""],
];
for (const [text, list, reply, off] of cases) test(text, () => assert.deepEqual(read(text, list), [reply, off]));

test("picks up a number and email without reading them as dates", () => {
  const r = readHostReply("Yes both on! (917) 555-1224, rachel.w@gmail.com", thu, now);
  assert.deepEqual([r.reply, r.phone, r.email], ["on", "(917) 555-1224", "rachel.w@gmail.com"]);
});
