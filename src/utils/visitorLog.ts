import { supabase } from '@/integrations/supabase/client';

/**
 * Counting unique visitors a day, without a paid analytics service.
 *
 * The browser keeps a random id in localStorage and tells the database once a
 * day that it showed up. The id is not tied to a person: signing in attaches
 * auth.uid() server side, and nothing here reads anybody's row back.
 *
 * Everything is wrapped so a blocked localStorage (private windows, strict
 * settings) or a failed request can never stop the page rendering.
 */

const ID_KEY = 'comediq.visitorId';
const DAY_KEY = 'comediq.visitLoggedOn';

/** Headless browsers and crawlers are not visitors. */
function looksLikeABot(): boolean {
  try {
    if (navigator.webdriver) return true;
    return /bot|crawl|spider|slurp|headless|lighthouse|preview/i.test(navigator.userAgent || '');
  } catch {
    return false;
  }
}

function randomId(): string {
  try {
    if (crypto?.randomUUID) return crypto.randomUUID();
  } catch {
    // fall through
  }
  return `v-${Math.random().toString(36).slice(2)}${Date.now().toString(36)}`;
}

/** Today in New York, so the day flips when the database says it does. */
function todayNY(): string {
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'America/New_York' }).format(new Date());
}

/** The id for this browser, made once and kept. */
export function getVisitorId(): string | null {
  try {
    const existing = window.localStorage.getItem(ID_KEY);
    if (existing) return existing;
    const made = randomId();
    window.localStorage.setItem(ID_KEY, made);
    return made;
  } catch {
    // localStorage is unavailable: count the visit for this page view only
    // rather than not at all.
    return null;
  }
}

/**
 * Says hello once a day. Safe to call on every load.
 *
 * Returns true when it actually sent something, which the tests use.
 */
export async function logVisitOncePerDay(): Promise<boolean> {
  if (typeof window === 'undefined') return false;
  if (looksLikeABot()) return false;

  const today = todayNY();
  let visitorId = getVisitorId();

  try {
    if (window.localStorage.getItem(DAY_KEY) === today) return false;
  } catch {
    // no storage, so there is no "already done today" to read
  }

  if (!visitorId) visitorId = randomId();

  try {
    await (supabase as any).rpc('log_visit', {
      p_visitor_id: visitorId,
      p_source: 'web',
      p_path: window.location.pathname.slice(0, 300),
      p_referrer: (document.referrer || '').slice(0, 300),
    });
    try {
      window.localStorage.setItem(DAY_KEY, today);
    } catch {
      // nothing to remember it with; the primary key still stops duplicates
    }
    return true;
  } catch {
    return false;
  }
}
