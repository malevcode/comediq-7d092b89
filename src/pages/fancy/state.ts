/** Types and small helpers for /fancy. Everything lives in the visitor's browser. */
import type { EffectName, EmojiStyle, FancyListing, ThemeName } from '@/config/fancyListings';

export type Status = 'going' | 'maybe' | 'interested' | 'no' | 'wait';
export type Me = { status: Status; name: string; party: number; plusNames: string; slot: number | null; answers: Record<number, string>; approved: boolean; paid: string };
export type Post = { id: number; who: string; text: string; blast?: boolean; reactions: Record<string, number>; replies: string[] };
export type Section = { id: number; label: string; text: string };
export type Question = { id: number; text: string; required: boolean };

export type State = {
  me: Me | null;
  posts: Post[];
  photos: string[];
  title: string; description: string; start: string; minutes: number; area: string; address: string; poster: string;
  music: string; sections: Section[];
  theme: ThemeName; color: string; effect: EffectName; font: string; emoji: EmojiStyle;
  hostName: string; hostList: string[];
  rsvps: boolean; allowMaybe: boolean; allowInterested: boolean; capacity: number; waitlist: boolean; approval: boolean;
  plusMax: number; plusNamesRequired: boolean; mutualInvites: boolean; deadline: string;
  costMode: 'off' | 'fixed' | 'any'; cost: number; venmo: string; cashapp: string; paypal: string; gofundme: string;
  questions: Question[];
  audience: 'public' | 'link' | 'private'; password: string;
  showGuests: boolean; showCount: boolean; showTimes: boolean; hideLocation: boolean;
  album: boolean; guestUploads: boolean; reminders: boolean; weekly: boolean; cancelled: boolean;
};

export const initial = (l: FancyListing): State => ({
  me: null,
  // Sample activity only on the demo listings that arrive with sample guests.
  posts: l.going === 0 ? [] : [
    { id: 2, who: 'Host', text: 'Sample text blast: see you there, doors open a little early.', blast: true, reactions: {}, replies: [] },
    { id: 1, who: 'Sample guest', text: 'updated their RSVP to Going', reactions: {}, replies: [] },
  ],
  photos: [],
  title: l.title, description: l.description, start: l.start, minutes: l.minutes, area: l.area, address: l.address, poster: l.poster,
  music: l.music, sections: [],
  theme: l.theme, color: '', effect: l.effect, font: 'classic', emoji: l.emoji,
  hostName: l.hostName, hostList: Array.from({ length: l.hosts }, (_, i) => `Host ${i + 1}`),
  rsvps: true, allowMaybe: l.allowMaybe, allowInterested: l.allowInterested, capacity: l.capacity, waitlist: true, approval: false,
  plusMax: 4, plusNamesRequired: false, mutualInvites: true, deadline: '',
  costMode: 'off', cost: 0, venmo: '', cashapp: '', paypal: '', gofundme: '',
  questions: [],
  audience: l.audience || 'public', password: '',
  showGuests: true, showCount: true, showTimes: true, hideLocation: l.hideLocation,
  album: true, guestUploads: true, reminders: true, weekly: false, cancelled: false,
});

export const EMOJI: Record<EmojiStyle, Record<'going' | 'maybe' | 'no', string>> = {
  thumbs: { going: '👍', maybe: '🤔', no: '😢' },
  hearts: { going: '❤️', maybe: '💛', no: '💔' },
  party: { going: '🎉', maybe: '👀', no: '😭' },
  plain: { going: '✓', maybe: '?', no: '✕' },
};
export const LABEL: Record<Status, string> = { going: 'Going', maybe: 'Maybe', interested: 'Interested', no: "Can't go", wait: 'Waitlist' };

export const FONTS: Array<{ id: string; label: string; family: string; google?: string }> = [
  { id: 'classic', label: 'Classic', family: "Archivo, 'Helvetica Neue', sans-serif" },
  { id: 'eclectic', label: 'Eclectic', family: "'Fraunces', Georgia, serif", google: 'Fraunces:wght@800' },
  { id: 'fancy', label: 'Fancy', family: "'Great Vibes', cursive", google: 'Great+Vibes' },
  { id: 'digital', label: 'Digital', family: "'VT323', monospace", google: 'VT323' },
  { id: 'literary', label: 'Literary', family: "'EB Garamond', Georgia, serif", google: 'EB+Garamond:wght@600' },
  { id: 'simple', label: 'Simple', family: 'Geist, system-ui, sans-serif' },
];

export const money = (n: number) => `$${(Number.isFinite(n) ? n : 0).toFixed(2)}`;

/** Only real web links are ever turned into an href. */
export const webLink = (v: string) => (/^https?:\/\/\S+$/i.test(v.trim()) ? v.trim() : '');

export const spotifyEmbed = (v: string) => {
  const m = v.trim().match(/^https:\/\/open\.spotify\.com\/(album|track|playlist|episode|show)\/([A-Za-z0-9]+)/);
  return m ? `https://open.spotify.com/embed/${m[1]}/${m[2]}` : '';
};

const handle = (v: string) => v.trim().replace(/^[@$]/, '').replace(/[^A-Za-z0-9_.-]/g, '');

/** Payment links go straight to the host's own account. Comediq never touches the money. */
export function payLinks(s: State, amount: number) {
  const a = amount > 0 ? amount.toFixed(2) : '';
  const out: Array<{ name: string; href: string }> = [];
  if (handle(s.venmo)) out.push({ name: 'Venmo', href: `https://venmo.com/${handle(s.venmo)}?txn=pay${a ? `&amount=${a}` : ''}` });
  if (handle(s.cashapp)) out.push({ name: 'Cash App', href: `https://cash.app/$${handle(s.cashapp)}${a ? `/${a}` : ''}` });
  if (handle(s.paypal)) out.push({ name: 'PayPal', href: `https://paypal.me/${handle(s.paypal)}${a ? `/${a}` : ''}` });
  if (webLink(s.gofundme)) out.push({ name: 'GoFundMe', href: webLink(s.gofundme) });
  return out;
}

const NY = 'America/New_York';
export const clock = (d: Date) => d.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit', timeZone: NY });
export const dayLabel = (d: Date) => d.toLocaleDateString('en-US', { weekday: 'long', month: 'short', day: 'numeric', timeZone: NY });
/** ISO time to the value of a datetime-local box, in New York time. */
export const toInput = (iso: string) => {
  const d = new Date(iso);
  return Number.isNaN(d.getTime()) ? '' : d.toLocaleString('sv-SE', { timeZone: NY }).slice(0, 16).replace(' ', 'T');
};
export const fromInput = (v: string) => {
  const guess = new Date(`${v}Z`);
  if (Number.isNaN(guess.getTime())) return '';
  const offset = guess.getTime() - new Date(`${toInput(guess.toISOString())}Z`).getTime();
  return new Date(guess.getTime() + offset).toISOString();
};

export function download(name: string, type: string, body: string) {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([body], { type }));
  a.download = name;
  a.click();
  URL.revokeObjectURL(a.href);
}

export const toCsv = (rows: string[][]) =>
  rows.map((r) => r.map((c) => `"${c.replace(/^[=+\-@]/, "'$&").replace(/"/g, '""')}"`).join(',')).join('\r\n');

const icsTime = (d: Date) => d.toISOString().replace(/[-:]|\.\d{3}/g, '');
const icsText = (v: string) => v.replace(/[\\;,]/g, '\\$&').replace(/\r?\n/g, '\\n');
export function downloadInvite(slug: string, s: State, location: string) {
  const start = new Date(s.start);
  download(`${slug}.ics`, 'text/calendar', [
    'BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Comediq//Fancy//EN', 'BEGIN:VEVENT',
    `UID:${slug}@comediq.com`, `DTSTAMP:${icsTime(new Date())}`, `DTSTART:${icsTime(start)}`,
    `DTEND:${icsTime(new Date(start.getTime() + (s.minutes || 180) * 60000))}`,
    ...(s.weekly ? ['RRULE:FREQ=WEEKLY'] : []),
    `SUMMARY:${icsText(s.title)}`, `LOCATION:${icsText(location)}`,
    'BEGIN:VALARM', 'TRIGGER:-PT2H', 'ACTION:DISPLAY', `DESCRIPTION:${icsText(s.title)}`, 'END:VALARM',
    'END:VEVENT', 'END:VCALENDAR',
  ].join('\r\n'));
}

/** Shrinks a picked photo so it fits in browser storage. */
export function shrink(file: File, done: (dataUrl: string) => void) {
  const url = URL.createObjectURL(file);
  const img = new Image();
  img.onload = () => {
    const k = Math.min(1, 900 / Math.max(img.width, img.height));
    const c = document.createElement('canvas');
    c.width = img.width * k;
    c.height = img.height * k;
    c.getContext('2d')?.drawImage(img, 0, 0, c.width, c.height);
    done(c.toDataURL('image/jpeg', 0.8));
    URL.revokeObjectURL(url);
  };
  img.src = url;
}
