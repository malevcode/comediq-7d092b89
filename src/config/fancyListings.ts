/**
 * Listings shown on /fancy. Add one object per event and it gets /fancy/<slug>.
 * No real guest names, faces or phone numbers ever go in this file.
 */
export type ThemeName = 'oxblood' | 'royal' | 'midnight' | 'cream' | 'clouds';
export type EffectName = 'none' | 'lights' | 'fireflies' | 'confetti' | 'snow';
export type EmojiStyle = 'thumbs' | 'hearts' | 'party' | 'plain';

export interface FancyListing {
  slug: string;
  title: string;
  /** ISO start time with offset. */
  start: string;
  /** Length in minutes; 0 means no end time is shown. */
  minutes: number;
  area: string;
  address: string;
  hideLocation: boolean;
  poster: string;
  description: string;
  hostName: string;
  hosts: number;
  /** 0 means no limit. */
  capacity: number;
  going: number;
  maybe: number;
  interested: number;
  mutuals: number;
  /** Numbered comedy spots; 0 turns the lineup off. */
  setMinutes: number;
  theme: ThemeName;
  effect: EffectName;
  emoji: EmojiStyle;
  allowMaybe: boolean;
  allowInterested: boolean;
  music: string;
  audience?: 'public' | 'link' | 'private';
  /** Buttons to the real Comediq pages, shown above the description. */
  links?: Array<{ label: string; href: string }>;
}

export const FANCY_LISTINGS: FancyListing[] = [
  {
    slug: 'so-chill-mic',
    title: 'so chill mic',
    start: '2026-12-30T18:00:00-05:00',
    minutes: 90,
    area: 'Brooklyn, NY',
    address: 'Commune, 415 Classon Ave, Brooklyn, NY', // printed on the host's flyer
    hideLocation: true,
    // The host's own public flyer (the link-preview image of her listing).
    poster: 'https://partiful.imgix.net/external/user/bOZl3BEXa7aTFX4JMzwnJEImxMe2/yDD-rwnIR0Wat22oWXqRH?w=1000&h=1250&fit=clip',
    description:
      'We keep our mic short and sweet so everyone can stick around and support each other. We’re capping it at 15 spots (5 min each), so please only sign up if you can attend and stay for the full 1.5 hours.',
    hostName: '',
    hosts: 3,
    capacity: 15,
    going: 13,
    maybe: 0,
    interested: 0,
    mutuals: 0,
    setMinutes: 5,
    theme: 'oxblood',
    effect: 'lights',
    emoji: 'hearts',
    allowMaybe: false,
    allowInterested: false,
    music: '',
    audience: 'link', // no "Public Event" chip, same as the original
  },
  {
    slug: 'zodiaco-remixes',
    title: 'Zodíaco Remixes release party',
    start: '2027-01-02T17:00:00-05:00',
    minutes: 0,
    area: 'Brooklyn, NY',
    address: 'Batata, 3021 Fort Hamilton Pkwy, Brooklyn, NY',
    hideLocation: false,
    poster: '/events/zodiaco-remixes.jpg',
    description:
      'Come meet some nice strangers and listen to good music at Dylu’s Zodíaco Remixes release party 🎶\n\nThe release party will be hosted at Batata with a special pop up food menu. See you January 2nd at 5:00 PM',
    hostName: 'Nice Strangers',
    hosts: 3,
    capacity: 0,
    going: 23,
    maybe: 3,
    interested: 1,
    mutuals: 6,
    setMinutes: 0,
    theme: 'clouds',
    effect: 'fireflies',
    emoji: 'thumbs',
    allowMaybe: true,
    allowInterested: true,
    music: 'https://open.spotify.com/album/5kVlaishQjnCHNXlRBcMNr',
  },
  {
    slug: 'big-chuckles',
    title: 'Big Chuckles @ Tip Top',
    start: '2027-01-01T21:00:00-05:00',
    minutes: 120,
    area: 'Brooklyn, NY',
    address: 'Tip Top Bar and Grill, 432 Franklin Ave, Brooklyn, NY 11238',
    hideLocation: false,
    poster: '/events/big-chuckles-tip-top-2027-01-01.jpg',
    description:
      'An intimate evening of complimentary comedy.\n\nDoors 8 PM. Show 9 to 10 PM. Open mic 10 to 11 PM.',
    hostName: 'Big Chuckles Productions',
    hosts: 1,
    capacity: 0,
    going: 0,
    maybe: 0,
    interested: 0,
    mutuals: 0,
    setMinutes: 0,
    theme: 'oxblood',
    effect: 'lights',
    emoji: 'party',
    allowMaybe: true,
    allowInterested: true,
    music: '',
    links: [
      { label: 'Reserve a seat for the 9 PM show', href: '/laugh?show=600823e1-b3e0-4d0b-91e3-05561244c61d' },
      { label: 'Sign up for the 10 PM mic', href: '/v3/mic/8496596f-db71-4059-8a48-4f35d8a76953' },
    ],
  },
];
