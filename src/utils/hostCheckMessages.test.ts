// Run: node --experimental-strip-types --test src/utils/hostCheckMessages.test.ts
import { test } from "node:test";
import assert from "node:assert/strict";

import { firstMessage, firstNameOf, nudgeMessage, followUpMessage, nightsOf, type CheckMic } from "./hostCheckMessages.ts";
import { toIsoDate } from "./micOccurrences.ts";

const mic = (over: Partial<CheckMic> = {}): CheckMic => ({
  id: "a", name: "Test Mic", day: "Thursday", time: "6:00 PM", venue: "Room", frequency: "weekly", custom: null, ...over,
});
const host = (mics: CheckMic[], name: string | null = null) => ({ id: "h", ig: "x", name, mics });
const monday = new Date(2026, 11, 21, 17, 0);
const dates = (m: CheckMic, now = monday) => nightsOf(m, now).map(toIsoDate);
const sender = { name: "Sam", isAdmin: false };

test("a weekly mic asks about this week and next", () => {
  assert.deepEqual(dates(mic()), ["2026-12-24", "2026-12-31"]);
});
test("tonight drops off once the mic has started", () => {
  assert.deepEqual(dates(mic({ day: "Monday", time: "4:00 PM" })), ["2026-12-28"]);
  assert.deepEqual(dates(mic({ day: "Monday", time: "7:00 PM" })), ["2026-12-21", "2026-12-28"]);
});
test("2nd/4th in the name beats a bare bi_weekly", () => {
  assert.deepEqual(dates(mic({ name: "*2nd/4th Sun* BYOT", day: "Sunday", frequency: "bi_weekly" })), ["2026-12-27"]);
});
test("a bi-weekly anchor is honoured, and no anchor means we ask for the date", () => {
  assert.deepEqual(dates(mic({ frequency: "bi_weekly", custom: "anchor 2026-10-08" })), ["2026-12-31"]);
  assert.match(firstMessage(host([mic({ frequency: "bi_weekly" })]), sender, monday), /which date/);
});
test("an old pop-up is asked for new dates", () => {
  assert.match(firstMessage(host([mic({ frequency: "one_off", custom: "dates 2026-11-17" })]), sender, monday), /are you running any open mics/);
});
test("only a person's name is used as a first name", () => {
  assert.equal(firstNameOf("Rachel Warden"), "Rachel");
  assert.equal(firstNameOf("John T Haller"), "John");
  assert.equal(firstNameOf("Obi O'Brien"), "Obi");
  for (const bad of ["QED Staff", "Punching Bag", "Tiny Host", "The Pit Midtown", "Jad/Brooks/Kyle", "SESH Comedy", "+", null]) assert.equal(firstNameOf(bad), null);
});
test("a helper never claims to be from Comediq, and no private link goes out", () => {
  assert.match(firstMessage(host([mic()]), sender, monday), /^Hey! I'm Sam, I'm helping Comediq/);
  assert.doesNotMatch(followUpMessage(host([mic()])), /host\/confirm/);
});
test("the first message asks for a number only when we have none", () => {
  assert.match(firstMessage(host([mic()]), sender, monday), /number and email/);
  assert.doesNotMatch(firstMessage({ ...host([mic()]), has_phone: true }, sender, monday), /number/);
});
test("the follow-up asks one thing: contact first, then signup", () => {
  assert.doesNotMatch(followUpMessage(host([mic()])), /signup/);
  assert.match(followUpMessage({ ...host([mic()]), has_phone: true }), /signup/);
});
test("nights already marked off are said, not asked", () => {
  const known = mic({ off: ["2026-12-24"] });
  assert.deepEqual(dates(known), ["2026-12-31"]);
  assert.match(firstMessage(host([known]), sender, monday), /already have you off Thu, Dec 24\. Besides that, is Test Mic \(Thursday 6 PM\) on for Thu, Dec 31\?/);
  assert.match(firstMessage(host([mic({ off: ["2026-12-24", "2026-12-31"] })]), sender, monday), /marked off Thu, Dec 24 and Thu, Dec 31\. Back on/);
});
test("with a code the DM is one question and one link, and asks for nothing else", () => {
  const one = firstMessage(host([mic()]), sender, monday, "Ab12Cd34Ef56");
  assert.match(one, /is Test Mic \(Thursday 6 PM\) on for Thu, Dec 24 and Thu, Dec 31\? One tap here, no login: https:\/\/comediq\.com\/confirm\/Ab12Cd34Ef56/);
  assert.match(one, /Or just reply here\.$/);
  assert.doesNotMatch(one, /number|email/);
  assert.match(firstMessage(host([mic(), mic({ id: "b", day: "Friday" })]), sender, monday, "x"), /are your 2 mics on through Sun, Jan 3\?/);
  assert.match(nudgeMessage("Ab12Cd34Ef56"), /comediq\.com\/confirm\/Ab12Cd34Ef56$/);
});
test("a host with only old pop-ups has nothing to tap, so they are asked to reply", () => {
  assert.doesNotMatch(firstMessage(host([mic({ frequency: "one_off", custom: "dates 2026-11-17" })]), sender, monday, "x"), /comediq\.com\/confirm/);
});
