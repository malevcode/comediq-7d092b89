// Run: node --test scripts/ingest/golden_pen_mic.test.mjs
// Guards the rename of Comic Strip Live's Friday 6 PM mic: "Not Booked Mic" -> "Golden Pen Mic".
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

import { micSlug, currentMicSlug } from "../../src/lib/seoShared.js";

const UID = "3cbcd790-258f-4a30-bc05-c932a0520d3f";
const read = (p) => readFileSync(new URL(p, import.meta.url), "utf8");

const batch = JSON.parse(read("./open_mic_updates.json"));
const edit = batch.edits.filter((e) => e.unique_identifier === UID);

test("the batch has exactly one entry for this mic, so the applier cannot undo the rename", () => {
  assert.equal(edit.length, 1);
});

test("the batch entry sets the new name, both handles and the sign-up account", () => {
  const { set } = edit[0];
  assert.equal(set.open_mic, "Golden Pen Mic");
  assert.equal(set.hosts_organizers, "@vinnie_pedi"); // who runs it
  assert.equal(set.changes_updates, "@golden_pen_mic"); // the mic's own account
  // Adam confirmed sign-ups move to the mic's account; only the handle changes
  assert.equal(set.sign_up_instructions, "Sign up is on a slotted posted every Thursday by @golden_pen_mic");
  assert.doesNotMatch(set.sign_up_instructions, /wedidnotgetbookedmic/);
});

test("the batch entry leaves everything else alone", () => {
  const touched = Object.keys(edit[0].set).sort();
  assert.deepEqual(touched, ["changes_updates", "hosts_organizers", "open_mic", "sign_up_instructions", "slug"]);
  for (const k of ["signup_url", "day", "start_time", "cost", "stage_time"]) {
    assert.equal(k in edit[0].set, false, `${k} must not be changed`);
  }
});

test("the migration is one scoped, idempotent update and does not touch slug, time or price", () => {
  const sql = read("../../supabase/migrations/20261215120000_golden_pen_mic_rename.sql");
  const code = sql.split("\n").filter((l) => !l.trim().startsWith("--")).join("\n");
  assert.match(code, /where unique_identifier = '3cbcd790-258f-4a30-bc05-c932a0520d3f'/);
  assert.match(code, /is distinct from \('Golden Pen Mic', '@vinnie_pedi', '@golden_pen_mic',\s+'Sign up is on a slotted posted every Thursday by @golden_pen_mic'\)/);
  assert.equal((code.match(/\bupdate\b/gi) || []).length, 1);
  assert.doesNotMatch(code, /\b(delete|drop|truncate)\b/i);
  assert.doesNotMatch(code, /\bslug\b|start_time|stage_time|cost/);
});

test("the old name is gone from the code", () => {
  assert.doesNotMatch(read("../../src/hooks/useWeeklyTopMics.ts"), /Not Booked Mic/);
});

test("the page address moves to /mic/golden-pen-mic (Adam, 2026-12-18)", () => {
  assert.equal(edit[0].set.slug, "golden-pen-mic");
  const mic = { slug: edit[0].set.slug, openMic: "Golden Pen Mic", venueName: "Comic Strip Live" };
  assert.equal(micSlug(mic), "golden-pen-mic");
});

test("the old address /mic/not-booked-mic redirects permanently to the new one", () => {
  const vercel = JSON.parse(read("../../vercel.json"));
  const r = (vercel.redirects || []).find((x) => x.source === "/mic/not-booked-mic");
  assert.ok(r, "redirect missing");
  assert.equal(r.destination, "/mic/golden-pen-mic");
  assert.equal(r.permanent, true);
});

test("the mic page treats the old slug as the new one, on hosts that ignore vercel.json", () => {
  assert.equal(currentMicSlug("not-booked-mic"), "golden-pen-mic");
  assert.equal(currentMicSlug("golden-pen-mic"), "golden-pen-mic");
  assert.equal(currentMicSlug("some-other-mic"), "some-other-mic");
});
