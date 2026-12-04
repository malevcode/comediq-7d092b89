/**
 * The claim rule, for the UI. The database enforces the same rule
 * (supabase/migrations/20261210120000_hosted_mic_cannot_be_claimed.sql);
 * this only decides whether to show a claim button at all.
 *
 * A mic is hosted when it has a creator_id, or its id is in the set the
 * `hosted_mic_ids` function returns (verified mic_hosts rows).
 *
 * No imports on purpose, so the test runs with plain `node --test`.
 */
export function micIsHosted(
  micId: string,
  creatorId: string | null | undefined,
  hostedIds: ReadonlySet<string> | undefined,
): boolean {
  return Boolean(creatorId) || Boolean(hostedIds?.has(micId));
}

export type ClaimButtonState = "claim" | "pending" | "yours" | "hosted";

/**
 * What a claim button should show for one mic and one viewer.
 *   yours    the viewer already hosts it
 *   pending  the viewer's claim is waiting (only the over-40 cap does this now)
 *   hosted   someone else hosts it: no claim button
 *   claim    nobody hosts it: show the button
 */
export function claimButtonState(args: {
  micId: string;
  creatorId?: string | null;
  hostedIds?: ReadonlySet<string>;
  viewerId?: string | null;
  viewerClaim?: "approved" | "pending" | null;
}): ClaimButtonState {
  const { micId, creatorId, hostedIds, viewerId, viewerClaim } = args;
  if (viewerClaim === "approved") return "yours";
  if (viewerId && creatorId && creatorId === viewerId) return "yours";
  if (viewerClaim === "pending") return "pending";
  if (micIsHosted(micId, creatorId, hostedIds)) return "hosted";
  return "claim";
}
