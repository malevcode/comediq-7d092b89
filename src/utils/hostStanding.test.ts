// Run: node --experimental-strip-types --test src/utils/hostStanding.test.ts
import { test } from "node:test";
import assert from "node:assert/strict";

import { standingOf } from "./hostStanding.ts";

const now = new Date("2026-12-22T04:00:00Z");
const sent = "2026-12-20T18:00:00Z";
test("this month", () => {
  assert.equal(standingOf({ sent }, now), "waiting");
  assert.equal(standingOf({ sent, reply: "on" }, now), "yes");
  assert.equal(standingOf({ sent, reply: "some" }, now), "yes");
  assert.equal(standingOf({ sent, reply: "on", change: true }, now), "no");
  for (const reply of ["skip", "over", "stop"] as const) assert.equal(standingOf({ sent, reply }, now), "no");
});
test("a new month starts everyone over", () => {
  assert.equal(standingOf({ sent, reply: "on" }, new Date("2027-01-02T12:00:00Z")), "todo");
});
test("the month turns over at midnight in New York, not in London", () => {
  assert.equal(standingOf({ sent }, new Date("2027-01-01T03:00:00Z")), "waiting");
});
test("two months of silence is its own colour, and a listing check counts as contact", () => {
  assert.equal(standingOf({ checked: "2026-09-01T00:00:00Z" }, now), "quiet");
  assert.equal(standingOf(undefined, now), "quiet");
  assert.equal(standingOf({ checked: "2026-11-20T00:00:00Z" }, now), "todo");
});
