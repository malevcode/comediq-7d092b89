/**
 * Turns what a comic typed ("@adammalev", "adammalev", or a full link) into a
 * link that opens the right site.
 *
 * Ported from comediq-app src/utils/socialLinks.ts so the two profiles build
 * the same link from the same stored value. Keep them in step.
 */

export type SocialSite = 'instagram' | 'tiktok' | 'youtube';

const HOSTS: Record<SocialSite, string> = {
  instagram: 'https://www.instagram.com/',
  tiktok: 'https://www.tiktok.com/@',
  youtube: 'https://www.youtube.com/@',
};

export function profileLink(site: SocialSite, value: string | null | undefined): string | null {
  const text = (value ?? '').trim();
  if (!text) return null;
  if (/^https?:\/\//i.test(text)) return text;
  if (/^(www\.)?(instagram|tiktok|youtube)\.com\//i.test(text)) return `https://${text}`;
  const handle = text.replace(/^@/, '').replace(/\s+/g, '');
  return handle ? `${HOSTS[site]}${handle}` : null;
}

/** A pasted video link, made into a full https link. Null if it is not a link. */
export function videoLink(value: string | null | undefined): string | null {
  const text = (value ?? '').trim();
  if (!text) return null;
  if (/^https?:\/\//i.test(text)) return text;
  if (/^[\w-]+(\.[\w-]+)+\//.test(text)) return `https://${text}`;
  return null;
}

/** Which site a video link belongs to, for its label. */
export function videoSource(url: string): 'YouTube' | 'TikTok' | 'Instagram' | 'Video' {
  if (/youtu\.?be/i.test(url)) return 'YouTube';
  if (/tiktok\.com/i.test(url)) return 'TikTok';
  if (/instagram\.com/i.test(url)) return 'Instagram';
  return 'Video';
}

/** Only the three sites are accepted for video links. */
export function isSupportedVideo(url: string): boolean {
  return videoSource(url) !== 'Video';
}
