import type { OpenMic } from '@/types/openMic';

/**
 * The handful of short strings the mic sheet and the public mic page both
 * show, in one place so the two cannot drift apart.
 *
 * Each of these is meant to appear exactly once on a screen. If you find
 * yourself printing the cost twice, print this once instead.
 */

export const isFreeMic = (cost?: string) => /free|no cover|\$0\b/i.test(cost ?? '');

/** "5-7 min". Most rows already carry the unit, so it is only added when missing. */
export function stageTimeShort(mic: Pick<OpenMic, 'stageTime'>): string {
  const raw = (mic.stageTime ?? '').trim();
  if (!raw) return '';
  return /\bmins?\b/i.test(raw) ? raw : `${raw} min`;
}

/** "Free", or the cost as the room writes it. */
export function costShort(mic: Pick<OpenMic, 'cost'>): string {
  return isFreeMic(mic.cost) ? 'Free' : (mic.cost ?? '').trim();
}

/** Does this mic take its signups on Comediq? */
export function takesSignupsHere(mic: Pick<OpenMic, 'slotsEnabled' | 'signupMethod'>): boolean {
  return Boolean(mic.slotsEnabled) || mic.signupMethod === 'comediq_slots';
}

/** "Sign up on Comediq" or "Sign up in person". */
export function signupShort(mic: Pick<OpenMic, 'slotsEnabled' | 'signupMethod'>): string {
  return takesSignupsHere(mic) ? 'Sign up on Comediq' : 'Sign up in person';
}

/** "6:30 PM - 8:00 PM", or just the start when there is no end. */
export function timeRange(mic: Pick<OpenMic, 'startTime' | 'latestEndTime'>): string {
  return mic.latestEndTime ? `${mic.startTime} - ${mic.latestEndTime}` : (mic.startTime ?? '');
}

/** "Thu · 6:30 PM - 8:00 PM · St. Mark's Church · East Village". */
export function metaLine(mic: Pick<OpenMic, 'day' | 'startTime' | 'latestEndTime' | 'venueName' | 'neighborhood'>): string {
  return [mic.day?.slice(0, 3), timeRange(mic), mic.venueName, mic.neighborhood]
    .filter(Boolean)
    .join(' · ');
}

/** The bare Instagram handle, with no @ and no URL around it. */
export function igHandleOf(mic: Pick<OpenMic, 'instagramHandle'>): string | null {
  return (mic.instagramHandle ?? '').match(/@?([A-Za-z0-9._]{2,30})/)?.[1] ?? null;
}

/** The three facts the sheet and the page both show, in order, each once. */
export function factsOf(mic: OpenMic): string[] {
  return [stageTimeShort(mic), costShort(mic), signupShort(mic)].filter(Boolean);
}
