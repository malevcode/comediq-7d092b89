import { supabase } from "@/integrations/supabase/client";
import { isFreePrice, resolvedVenue, type ListingForm, type ListingKind } from "@/utils/listingForm";
import { micRowFromForm, type MicChangeRequest } from "@/utils/micRowMapping";
import { addPromoCode } from "@/api/showEditing";

/**
 * Host listings against the real tables, the same way the mobile app does
 * (malevcode/comediq-app, src/queries/listings.ts).
 *
 * The RLS already in place does the work:
 *   - users_can_insert_trial_open_mics lets a signed-in user INSERT their own
 *     mic as long as creator_id = auth.uid() and status = 'trial'.
 *   - admins_can_update_open_mics / admins_can_delete_open_mics keep editing
 *     and removal with admins.
 *   - users_can_insert_own_mic_requests and users_can_read_own_mic_requests
 *     make open_mics_requests the approval queue.
 *   - mic_skips is readable by everyone and writable by the mic's creator.
 *
 * So nothing here needs a new service.
 */

const db = supabase as any;

export const myMicsQueryKey = (userId: string | undefined) => ["my-mics", userId];
export const myRequestsQueryKey = (userId: string | undefined) => ["my-mic-requests", userId];
export const micSkipsQueryKey = (micIds: string[]) => [
  "mic-skips",
  [...micIds].sort().join(","),
];

/**
 * Postgres and PostgREST codes meaning "that migration has not been applied
 * here yet". Treated as a soft miss so the host screens keep working against
 * an older schema instead of throwing at the user.
 */
const MISSING_SCHEMA_CODES = new Set(["42703", "42P01", "PGRST205", "PGRST204", "42883"]);

export function isMissingSchemaError(error: unknown): boolean {
  const code = (error as { code?: string } | null)?.code;
  return code !== undefined && MISSING_SCHEMA_CODES.has(code);
}

export class MigrationNeededError extends Error {
  constructor(what: string) {
    super(
      `${what} needs a database migration that has not been applied yet. ` +
        "See the 2026-11-18 and 2026-11-22 files in supabase/migrations.",
    );
    this.name = "MigrationNeededError";
  }
}

// ---------------------------------------------------------------------------
// 1. Publish
// ---------------------------------------------------------------------------

export interface PublishResult {
  micId: string;
  /** False when the presentation columns are not there yet. */
  presentationSaved: boolean;
  /** True when this went to audience_shows, so it is live on the Laugh tab. */
  isShow?: boolean;
}

/**
 * A show goes into audience_shows, not open_mics_historical.
 *
 * It used to go through the mic insert below, which made it a trial mic. The
 * Laugh tab reads audience_shows, so those shows were never seen by anyone even
 * though the success screen said they were live. publish_show writes the row
 * verified and active under the signed-in user, with no admin step.
 */
async function publishShow(form: ListingForm): Promise<PublishResult> {
  const venue = resolvedVenue(form);

  // "n/a" and the like are not links, so they are not saved as one.
  const link = form.ticket.trim();
  const ticketUrl = !link.includes(".") ? null : /^https?:\/\//i.test(link) ? link : `https://${link}`;

  const { data, error } = await db.rpc("publish_show", {
    p: {
      title: form.name.trim(),
      venue_name: venue.name,
      venue_address: venue.address || null,
      // Shows run on one date, which the form already collects as YYYY-MM-DD.
      show_date: form.date,
      // audience_shows stores 24 hour "HH:MM" ("21:00"), unlike the mic table
      // which stores "9:00 PM". The form's time inputs are already "HH:MM", so
      // they go straight through. Formatting them here produced "8:00 PM AM"
      // on the Laugh card, which is what the card's own formatter does to an
      // already formatted string.
      show_time: form.start.trim() || null,
      doors_time: form.doors.trim() || null,
      ticket_url: ticketUrl,
      ticket_price: isFreePrice(form.price) ? "Free" : form.price.trim(),
      description: form.desc.trim() || null,
      image_url: form.bannerSeed || null,
      instagram_handle: form.ig.trim() || null,
      laughpass_free_ticket: form.laughpass,
      laughpass_ticket_limit: form.laughpass ? form.lpCount.trim() || null : null,
      showtn_discount_code: form.promo.trim() || null,
    },
  });

  if (error) throw new Error(error.message || "Could not publish that show.");
  const row = (Array.isArray(data) ? data[0] : data) as
    | { id?: string; parent_show_id?: string | null }
    | null;
  if (!row?.id) throw new Error("Could not publish that show.");

  // A code typed on the form becomes a real show_promo_codes row once the show
  // exists. publish_show itself is left alone, so this is the client's job.
  // A failure here must not lose the show, which is already live.
  const code = form.promo.trim();
  if (code) {
    try {
      await addPromoCode({
        show: { id: String(row.id), parent_show_id: row.parent_show_id ?? null },
        code,
        note: "Added with the show.",
      });
    } catch (codeError) {
      console.error("The show published, but its promo code did not save.", codeError);
    }
  }

  return { micId: String(row.id), presentationSaved: true, isShow: true };
}

export async function publishListing(
  form: ListingForm,
  kind: ListingKind,
  userId: string,
): Promise<PublishResult> {
  if (kind === "show") return publishShow(form);

  const { data, error } = await db
    .from("open_mics_historical")
    .insert(micRowFromForm(form, kind, userId))
    .select("unique_identifier")
    .single();

  if (error) throw error;
  const micId = String(data.unique_identifier);

  // Tags, description and the map icon arrived with the 2026-11-18 migration,
  // so a listing publishes with or without them.
  const presentationSaved = await updateMicPresentation(micId, {
    tags: form.tags,
    description: form.desc.trim() || null,
    coverImageUrl: form.bannerSeed || null,
    mapIconUrl: form.iconSeed || null,
  }).then(
    () => true,
    (presentationError: unknown) => {
      if (
        isMissingSchemaError(presentationError) ||
        presentationError instanceof MigrationNeededError
      ) {
        return false;
      }
      throw presentationError;
    },
  );

  return { micId, presentationSaved };
}

// ---------------------------------------------------------------------------
// 2. Pending edits -> the approval queue
// ---------------------------------------------------------------------------

export interface MicRequestRow {
  unique_identifier: string;
  mic_id: string | null;
  user_id: string | null;
  reviewed: boolean;
  created_at: string | null;
  [key: string]: unknown;
}

/**
 * Files a change request against an existing mic.
 *
 * `day` is a column as of the 2026-11-22 migration. Where that has not run,
 * the insert is retried without it rather than failing: the rest of the
 * request still reaches the admin, and the day change is reported back to the
 * caller as dropped so the UI can say so.
 */
export async function requestMicChanges(params: {
  micId: string;
  userId: string;
  micName: string;
  changes: MicChangeRequest;
}): Promise<{ dayDropped: boolean }> {
  const base = {
    mic_id: params.micId,
    user_id: params.userId,
    open_mic: params.micName,
    status: "trial",
    reviewed: false,
  };

  const { error } = await db.from("open_mics_requests").insert({ ...base, ...params.changes });
  if (!error) return { dayDropped: false };

  if (isMissingSchemaError(error) && "day" in params.changes) {
    const { day: _day, ...withoutDay } = params.changes;
    const retry = await db.from("open_mics_requests").insert({ ...base, ...withoutDay });
    if (retry.error) {
      if (isMissingSchemaError(retry.error)) throw new MigrationNeededError("Filing a change request");
      throw retry.error;
    }
    return { dayDropped: true };
  }

  if (isMissingSchemaError(error)) throw new MigrationNeededError("Filing a change request");
  throw error;
}

/** The host's own change requests, for the Manage tab's Pending side. */
export async function fetchMyMicRequests(userId: string): Promise<MicRequestRow[]> {
  const { data, error } = await db
    .from("open_mics_requests")
    .select("*")
    .eq("user_id", userId)
    .eq("reviewed", false)
    .order("created_at", { ascending: false });

  if (error) {
    // Without mic_id there is no way to attribute a request to a mic, so show
    // none rather than guess.
    if (isMissingSchemaError(error)) return [];
    throw error;
  }

  return (data ?? []) as MicRequestRow[];
}

// ---------------------------------------------------------------------------
// 3. Instant edits, through the creator-only function
// ---------------------------------------------------------------------------

/**
 * Banner, map icon, tags and description go live right away, per the spec's
 * save rule.
 *
 * `update_own_mic_presentation_v1` is the creator-only door: SECURITY DEFINER,
 * but it names those four columns itself, so there is no path from here to
 * venue, day, time, price, signup method or status. An earlier
 * `update_own_mic_presentation` (no suffix) also exists on the live project
 * and is left in place, unused — see supabase/migrations.
 */
export async function updateMicPresentation(
  micId: string,
  fields: {
    coverImageUrl?: string | null;
    mapIconUrl?: string | null;
    tags?: string[] | null;
    description?: string | null;
  },
): Promise<void> {
  const { error } = await db.rpc("update_own_mic_presentation_v1", {
    p_mic_id: micId,
    p_cover_image_url: fields.coverImageUrl ?? null,
    p_map_icon_url: fields.mapIconUrl ?? null,
    p_tags: fields.tags ?? null,
    p_description: fields.description ?? null,
  });

  if (error) {
    if (isMissingSchemaError(error)) {
      throw new MigrationNeededError("Editing the banner, icon, tags or description");
    }
    throw error;
  }
}

/**
 * End the mic for good. `host_end_mic_v1` lets only the creator or a verified
 * host do it, and it never deletes: the mic goes to the Ended section of
 * /cancelled and stays on its venue's card in /historical-mics.
 */
export async function endMyMic(micId: string, note: string): Promise<void> {
  const { error } = await db.rpc("host_end_mic_v1", { p_mic: micId, p_note: note.trim() || null });
  if (error) {
    if (isMissingSchemaError(error)) throw new MigrationNeededError("Ending a mic");
    throw error;
  }
}

// ---------------------------------------------------------------------------
// 4. Skipped dates
// ---------------------------------------------------------------------------

export interface MicSkipRow {
  id: string;
  mic_id: string;
  skip_date: string;
  reason: string | null;
}

export async function fetchMicSkips(micIds: string[]): Promise<MicSkipRow[]> {
  if (micIds.length === 0) return [];

  const { data, error } = await db
    .from("mic_skips")
    .select("id, mic_id, skip_date, reason")
    .in("mic_id", micIds);

  if (error) {
    // Before the migration there are simply no skips to hide.
    if (isMissingSchemaError(error)) return [];
    throw error;
  }
  return (data ?? []) as MicSkipRow[];
}

export async function addMicSkip(params: {
  micId: string;
  date: string;
  reason: string | null;
  userId: string;
}): Promise<void> {
  const { error } = await db.from("mic_skips").insert({
    mic_id: params.micId,
    skip_date: params.date,
    reason: params.reason,
    created_by: params.userId,
  });

  if (error) {
    if (isMissingSchemaError(error)) throw new MigrationNeededError("Skipping a date");
    throw error;
  }
}

/** Un-skipping removes that one date's row. The unique constraint on
 *  (mic_id, skip_date) is what makes this idempotent. */
export async function removeMicSkip(micId: string, date: string): Promise<void> {
  const { error } = await db
    .from("mic_skips")
    .delete()
    .eq("mic_id", micId)
    .eq("skip_date", date);

  if (error) {
    if (isMissingSchemaError(error)) throw new MigrationNeededError("Un-skipping a date");
    throw error;
  }
}

/** There is no UPDATE policy on mic_skips, so a reason change is delete + insert. */
export async function setMicSkipReason(params: {
  micId: string;
  date: string;
  reason: string;
  userId: string;
}): Promise<void> {
  await removeMicSkip(params.micId, params.date);
  await addMicSkip({
    micId: params.micId,
    date: params.date,
    reason: params.reason,
    userId: params.userId,
  });
}

// ---------------------------------------------------------------------------
// 5. The host's own mics
// ---------------------------------------------------------------------------

export async function fetchMyMicRows(userId: string): Promise<Array<Record<string, unknown>>> {
  const { data, error } = await db
    .from("open_mics_historical")
    .select("*")
    .eq("creator_id", userId)
    .order("submission_date", { ascending: false });

  if (error) throw error;
  const created = (data ?? []) as Array<Record<string, unknown>>;

  // Hosts verified through mic_hosts (e.g. after a claim was approved) manage
  // mics they did not create. Without this their Manage tab is empty.
  const { data: hostRows } = await db
    .from("mic_hosts")
    .select("mic_id")
    .eq("user_id", userId)
    .eq("is_verified", true);
  const seen = new Set(created.map((row) => String(row.unique_identifier)));
  const hostedIds = ((hostRows ?? []) as Array<{ mic_id: string }>)
    .map((row) => row.mic_id)
    .filter((id) => id && !seen.has(id));
  if (hostedIds.length === 0) return created;

  const { data: hosted, error: hostedError } = await db
    .from("open_mics_historical")
    .select("*")
    .in("unique_identifier", hostedIds);
  if (hostedError) throw hostedError;
  return [...created, ...((hosted ?? []) as Array<Record<string, unknown>>)];
}
