// Run: node --experimental-strip-types --test src/lib/micClaimRules.test.ts
import { test } from "node:test";
import assert from "node:assert/strict";

import { claimButtonState, micIsHosted } from "./micClaimRules.ts";

const hosted = new Set(["mic-hosted"]);

test("a mic with a verified host shows no claim button", () => {
  assert.equal(claimButtonState({ micId: "mic-hosted", hostedIds: hosted, viewerId: "me" }), "hosted");
});

test("a mic with a creator_id shows no claim button", () => {
  assert.equal(claimButtonState({ micId: "m", creatorId: "someone", viewerId: "me" }), "hosted");
});

test("a logged-out visitor on a hosted mic sees no claim button", () => {
  assert.equal(claimButtonState({ micId: "mic-hosted", hostedIds: hosted }), "hosted");
});

test("an unhosted mic shows the claim button", () => {
  assert.equal(claimButtonState({ micId: "free", hostedIds: hosted, viewerId: "me" }), "claim");
  assert.equal(claimButtonState({ micId: "free", hostedIds: hosted }), "claim");
});

test("the viewer's own mic shows as theirs, not hosted", () => {
  assert.equal(claimButtonState({ micId: "mic-hosted", hostedIds: hosted, viewerClaim: "approved" }), "yours");
  assert.equal(claimButtonState({ micId: "m", creatorId: "me", viewerId: "me" }), "yours");
});

test("a pending claim shows pending", () => {
  assert.equal(claimButtonState({ micId: "free", viewerClaim: "pending" }), "pending");
});

test("before hosted ids load, only creator_id counts", () => {
  assert.equal(micIsHosted("mic-hosted", null, undefined), false);
  assert.equal(micIsHosted("x", "someone", undefined), true);
});
