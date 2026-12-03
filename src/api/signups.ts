/**
 * Signup System API
 * Handles all mic signup-related backend operations
 */

import { supabase } from '@/integrations/supabase/client';
import { awardPoints } from '@/services/pointsService';
import type { SignupMethod } from '@/types/openMic';

// Helper to get the next occurrence of a day
function getNextOccurrence(dayName: string): Date {
  const daysOfWeek = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
  const today = new Date();
  const currentDay = today.getDay();
  const targetDay = daysOfWeek.indexOf(dayName);
  
  if (targetDay === -1) {
    const nextDate = new Date(today);
    nextDate.setDate(today.getDate() + 7);
    return nextDate;
  }
  
  let daysUntil = targetDay - currentDay;
  if (daysUntil < 0) {
    daysUntil += 7;
  }
  
  const nextDate = new Date(today);
  nextDate.setDate(today.getDate() + daysUntil);
  return nextDate;
}

// Get or create the next signup event for a mic
export async function getOrCreateNextEvent(micId: string, micDay: string, micStartTime?: string) {
  const { data: { user } } = await supabase.auth.getUser();
  
  if (!user) throw new Error('Must be authenticated');

  // The database function opens the sheet: it returns the mic's next open sheet or creates it
  // under the mic's host, so it works for any signed-in visitor.
  const nextDate = getNextOccurrence(micDay);
  const pad = (n: number) => String(n).padStart(2, '0');
  const eventDate = `${nextDate.getFullYear()}-${pad(nextDate.getMonth() + 1)}-${pad(nextDate.getDate())}`;

  // v2 starts a brand new sheet at the mic's own spot count
  // (open_mics_historical.default_total_spots) when the host has set one. It
  // wraps the original, which is untouched and still the thing that opens the
  // sheet.
  const { data, error } = await (supabase as any).rpc('get_or_create_signup_event_v2', {
    p_mic_id: micId,
    p_event_date: eventDate,
    p_event_time: micStartTime || null,
  });

  if (error) throw error;
  if (!data) throw new Error('Could not open the signup sheet for this mic.');
  return data;
}

// Claim to be a host for a mic
export async function claimHostStatus(micId: string) {
  const { data: { user } } = await supabase.auth.getUser();
  
  if (!user) throw new Error('Must be authenticated');

  // The database function does the insert (and checks who is signed in), so the
  // claim works even when the table's own insert policy is missing or different.
  const { data, error } = await supabase.rpc('claim_mic_host', { p_mic_id: micId });

  if (error) throw error;
  
  // Award points for claiming a mic
  awardPoints('mic_claim', 'Claimed a mic listing', { mic_id: micId }).catch(console.error);
  
  return data;
}

// Check if user is a verified host for a mic
export async function checkHostStatus(userId: string) {
  const { data, error } = await supabase
    .from('mic_hosts')
    .select('*, open_mics_historical(open_mic, venue_name, unique_identifier)')
    .eq('user_id', userId);

  if (error) throw error;
  return data || [];
}

// Create a signup event (verified hosts only)
export async function createSignupEvent(eventData: {
  mic_id: string;
  host_id: string;
  event_date: string;
  event_time?: string;
  total_spots: number;
  signup_mode: 'first_come' | 'lottery' | 'bucket';
  signup_opens_at?: string;
  signup_closes_at?: string;
  notes?: string;
}) {
  const { data, error } = await supabase
    .from('mic_signup_events')
    .insert(eventData)
    .select()
    .single();

  if (error) throw error;
  return data;
}

// Fetch signup events for a mic
export async function fetchSignupEvents(micId: string) {
  const { data, error } = await supabase
    .from('mic_signup_events')
    .select('*')
    .eq('mic_id', micId)
    .eq('is_active', true)
    .order('event_date', { ascending: true });

  if (error) throw error;
  return data || [];
}

export async function fetchCurrentUserHostForMic(micId: string) {
  const { data: { user } } = await supabase.auth.getUser();

  if (!user) return null;

  const { data, error } = await supabase
    .from('mic_hosts')
    .select('id, user_id, is_verified')
    .eq('mic_id', micId)
    .eq('user_id', user.id)
    .maybeSingle();

  if (error) throw error;
  return data;
}

/**
 * Read whether a mic's signup sheet is switched on.
 *
 * slots_enabled is the only thing standing between the signup system and the
 * people who would use it: every one of the 406 mics ships with it false, so
 * none of MicSignup.tsx, signups.ts or RunOfShow.tsx is reachable today.
 */
export async function fetchMicSignupSettings(micId: string) {
  const { data, error } = await supabase
    .from('open_mics_historical')
    .select('unique_identifier, slots_enabled, signup_method, signup_url, allow_number_picks')
    .eq('unique_identifier', micId)
    .maybeSingle();

  if (error) throw error;
  return data;
}

/**
 * Turn a mic's signup sheet on or off.
 *
 * Writes both columns together on purpose. slots_enabled is what the signup
 * page checks; signup_method is what the mic card shows a browsing comedian
 * ("sign up on Comediq" rather than "in person"). Setting one without the
 * other gives a working sheet nobody is told about, or a promise of a sheet
 * that is not there.
 *
 * Turning it off restores whatever the room actually does instead, which the
 * caller passes in, rather than guessing 'in_person' for a mic that takes
 * signups on a different site.
 */
export async function setMicSignupsEnabled(
  micId: string,
  enabled: boolean,
  fallbackMethod: SignupMethod = 'in_person',
) {
  const { data, error } = await supabase
    .from('open_mics_historical')
    .update({
      slots_enabled: enabled,
      signup_method: enabled ? 'comediq_slots' : fallbackMethod,
    })
    .eq('unique_identifier', micId)
    .select('unique_identifier, slots_enabled, signup_method')
    .maybeSingle();

  if (error) throw error;

  // RLS refusing the write is not an error, it is zero rows touched. Without
  // this the toggle would report success and silently change nothing.
  if (!data) {
    throw new Error(
      'That mic could not be updated. Signup sheets can only be switched on by the verified host of the mic, or an admin.',
    );
  }

  return data;
}

/**
 * Turn "let comics pick their number" on or off for a mic.
 *
 * Lives on the mic rather than on each weekly sheet, next to slots_enabled, so
 * a host sets it once. With it off, claim_lineup_position refuses every comic
 * and the list runs in check-in order; the host can still place people.
 */
export async function setMicNumberPicksEnabled(micId: string, enabled: boolean) {
  const { data, error } = await supabase
    .from('open_mics_historical')
    .update({ allow_number_picks: enabled })
    .eq('unique_identifier', micId)
    .select('unique_identifier, allow_number_picks')
    .maybeSingle();

  if (error) throw error;

  // RLS refusing the write is zero rows touched, not an error. Without this the
  // switch would report success and change nothing.
  if (!data) {
    throw new Error(
      'That mic could not be updated. The numbers switch can only be changed by the verified host of the mic, or an admin.',
    );
  }

  return data;
}

// Sign up for a spot (authenticated)
export async function signUpForEvent(eventId: string, signupInfo?: {
  name?: string;
  phone?: string;
  notes?: string;
}) {
  const { data: { user } } = await supabase.auth.getUser();
  
  if (!user) throw new Error('Must be authenticated');

  const { data, error } = await supabase
    .from('mic_signups')
    .insert({
      event_id: eventId,
      user_id: user.id,
      guest_name: signupInfo?.name?.trim() || null,
      guest_phone: signupInfo?.phone?.trim() || null,
      notes: signupInfo?.notes?.trim() || null,
      status: 'confirmed'
    })
    .select()
    .single();

  if (error) throw error;

  // Award points for signing up
  awardPoints('mic_signup', 'Signed up for a mic slot', { event_id: eventId }).catch(console.error);

  return data;
}

// Sign up as a guest (unauthenticated)
export async function guestSignUpForEvent(eventId: string, guestInfo: {
  name: string;
  email: string;
  phone?: string;
  notes?: string;
}) {
  const { data, error } = await supabase
    .from('mic_signups')
    .insert({
      event_id: eventId,
      user_id: null as any, // nullable now
      guest_name: guestInfo.name,
      guest_email: guestInfo.email,
      guest_phone: guestInfo.phone || null,
      notes: guestInfo.notes || null,
      status: 'confirmed'
    })
    .select()
    .single();

  if (error) throw error;
  return data;
}

// Fetch signups for an event
export async function fetchEventSignups(eventId: string) {
  const { data, error } = await supabase
    .from('mic_signups')
    .select(`
      *,
      profiles (username)
    `)
    .eq('event_id', eventId)
    .order('created_at', { ascending: true });

  if (error) throw error;
  return data || [];
}

export type LineupRow = {
  signup_id: string;
  user_id: string;
  display_name: string;
  signed_up_at: string;
  checked_in_at: string | null;
  /** The number this comic picked for themselves, if any. */
  preferred_position: number | null;
  lineup_position: number;
};

/**
 * Everyone on a sheet in running order.
 *
 * Picked numbers first, then the comics who are here filling the empty numbers
 * in check-in order, then whoever has not arrived. get_event_lineup (v1) is
 * still in the database for older app builds; everything current reads v2.
 */
export async function fetchEventLineup(eventId: string): Promise<LineupRow[]> {
  const { data, error } = await (supabase as any).rpc('get_event_lineup_v2', { p_event_id: eventId });
  if (error) throw error;
  return (data || []) as LineupRow[];
}

/**
 * Claim a number on the running order for yourself. First come, first served:
 * the database throws the bare message 'taken' when someone beat you to it, and
 * refuses entirely unless you are checked in at the venue.
 */
export async function claimLineupPosition(signupId: string, position: number): Promise<number> {
  const { data, error } = await (supabase as any).rpc('claim_lineup_position', {
    p_signup_id: signupId,
    p_position: position,
  });
  if (error) throw error;
  return data as number;
}

/** The host's version: put any comic on any number, or pass null to take theirs away. */
export async function hostSetLineupPosition(signupId: string, position: number | null) {
  const { data, error } = await (supabase as any).rpc('host_set_lineup_position', {
    p_signup_id: signupId,
    p_position: position,
  });
  if (error) throw error;
  return data as number | null;
}

/** True when the database said someone else already holds that number. */
export function isPositionTaken(error: unknown): boolean {
  const message = (error as { message?: string } | null)?.message ?? '';
  return message.trim().toLowerCase() === 'taken';
}

/* ---------------------------------------------------------------------------
   SUPERSEDED (2026-12-02). The first version of pick-your-slot kept the chosen
   number in mic_signups.signup_order and reached it through these two
   functions. The numbers now live in mic_signups.preferred_position, with
   claim_lineup_position above and a host override, and one grid draws them on
   the website and in the phone app.

   Nothing calls these any more. They are kept, and pick_lineup_slot in the
   database now writes preferred_position itself, so a browser tab left open on
   the old build still takes a number that everyone else can see.
   --------------------------------------------------------------------------- */

export interface SlotRow {
  slot_number: number;
  signup_id: string;
  user_id: string | null;
  display_name: string;
  checked_in: boolean;
}

/** Slots that have been picked on a pick-your-slot sheet. Open slots are simply absent. */
export async function fetchEventSlots(eventId: string): Promise<SlotRow[]> {
  const { data, error } = await (supabase as any).rpc('get_event_slots', { p_event_id: eventId });
  if (error) throw error;
  return (data || []) as SlotRow[];
}

export type PickSlotStatus = 'ok' | 'taken' | 'not_checked_in' | 'not_signed_up' | 'bad_slot' | 'no_event';

/** Takes a slot. The database only allows it for people who are signed up and checked in at the venue. */
export async function pickLineupSlot(eventId: string, slot: number): Promise<PickSlotStatus> {
  const { data, error } = await (supabase as any).rpc('pick_lineup_slot', { p_event_id: eventId, p_slot: slot });
  if (error) throw error;
  return (data?.status ?? 'no_event') as PickSlotStatus;
}

// Cancel a signup
export async function cancelSignup(signupId: string) {
  const { error } = await supabase
    .from('mic_signups')
    .update({ status: 'cancelled' })
    .eq('id', signupId);

  if (error) throw error;
}

// Fetch user's upcoming signups
export async function fetchUserSignups(userId: string) {
  const { data, error } = await supabase
    .from('mic_signups')
    .select(`
      *,
      mic_signup_events (
        *,
        open_mics_historical (open_mic, venue_name, borough, day, start_time, unique_identifier)
      )
    `)
    .eq('user_id', userId)
    .order('created_at', { ascending: false });

  if (error) throw error;
  return data || [];
}
