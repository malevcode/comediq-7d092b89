/**
 * One shared rule for every Instagram handle on the mic list (2026-12-29).
 *
 * - The handle shows as "@handle", is selectable (long-press copy works),
 *   and has a small Copy button beside it.
 * - Tapping it on a phone tries the Instagram app first
 *   (instagram://user?username=HANDLE). If the app does not take over within
 *   a short moment, or on a computer, it opens https://instagram.com/HANDLE.
 * - The link's href is always the web address, so a long-press "Open in new
 *   tab", crawlers and screen readers all get a working link.
 */

const HANDLE_RE = /^[a-zA-Z0-9._]{1,30}$/;

/**
 * "@host", "host", "instagram.com/host", "https://www.instagram.com/host/"
 * -> "host". Returns null when there is no single clean handle.
 */
export function parseInstagramHandle(raw?: string | null): string | null {
  const text = (raw ?? "").trim();
  if (!text) return null;
  const fromUrl = text.match(/instagram\.com\/([a-zA-Z0-9._]{1,30})/i);
  if (fromUrl) return HANDLE_RE.test(fromUrl[1]) && !/^(p|reel|reels|stories|explore)$/i.test(fromUrl[1]) ? fromUrl[1] : null;
  const first = text.split(/[\s,;/]+/)[0].replace(/^@/, "");
  return HANDLE_RE.test(first) ? first : null;
}

export const instagramWebUrl = (handle: string) => `https://instagram.com/${encodeURIComponent(handle)}`;
export const instagramAppUrl = (handle: string) => `instagram://user?username=${encodeURIComponent(handle)}`;

/** Phones and tablets, where the Instagram app may be installed. */
export function isMobileDevice(): boolean {
  if (typeof navigator === "undefined") return false;
  const ua = navigator.userAgent || "";
  if (/Android|iPhone|iPad|iPod/i.test(ua)) return true;
  // iPadOS reports itself as a Mac with touch.
  return /Macintosh/.test(ua) && (navigator.maxTouchPoints ?? 0) > 1;
}

/** How long to wait for the app before opening the web page instead. */
export const INSTAGRAM_APP_TIMEOUT_MS = 900;

/**
 * Opens a handle: the app on a phone, with the web page as the fallback.
 * Call from a click handler (after preventDefault on the link).
 */
export function openInstagram(handle: string): void {
  const web = instagramWebUrl(handle);
  if (!isMobileDevice()) {
    window.open(web, "_blank", "noopener,noreferrer");
    return;
  }
  let left = false;
  const onHide = () => {
    if (document.visibilityState === "hidden") left = true;
  };
  document.addEventListener("visibilitychange", onHide);
  window.addEventListener("pagehide", onHide);
  const timer = window.setTimeout(() => {
    document.removeEventListener("visibilitychange", onHide);
    window.removeEventListener("pagehide", onHide);
    // The app opened if the page went to the background; otherwise use the web.
    if (!left) window.location.href = web;
  }, INSTAGRAM_APP_TIMEOUT_MS);
  try {
    window.location.href = instagramAppUrl(handle);
  } catch {
    window.clearTimeout(timer);
    window.location.href = web;
  }
}

/** Copies text. navigator.clipboard first, then the old textarea trick. Resolves true on success. */
export async function copyText(text: string): Promise<boolean> {
  try {
    if (navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(text);
      return true;
    }
  } catch {
    // fall through to the textarea fallback
  }
  try {
    const ta = document.createElement("textarea");
    ta.value = text;
    ta.setAttribute("readonly", "");
    ta.style.position = "fixed";
    ta.style.top = "-1000px";
    ta.style.opacity = "0";
    document.body.appendChild(ta);
    ta.select();
    ta.setSelectionRange(0, text.length);
    const ok = document.execCommand("copy");
    document.body.removeChild(ta);
    return ok;
  } catch {
    return false;
  }
}
