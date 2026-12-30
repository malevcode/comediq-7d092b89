/**
 * Listings shown on /fancy. Add one object per mic and it gets /fancy/<slug>.
 * No real guest names, faces or phone numbers ever go in this file.
 */
export interface FancyListing {
  slug: string;
  title: string;
  /** ISO start time with offset. */
  start: string;
  minutes: number;
  area: string;
  /** Shown after RSVP. */
  address?: string;
  poster?: string;
  description: string;
  hosts: number;
  capacity: number;
  going: number;
  setMinutes: number;
  theme: 'oxblood' | 'royal' | 'midnight' | 'cream';
}

export const FANCY_LISTINGS: FancyListing[] = [
  {
    slug: 'so-chill-mic',
    title: 'so chill mic',
    start: '2026-12-30T18:00:00-05:00',
    minutes: 90,
    area: 'Brooklyn, NY',
    address: 'Commune, 415 Classon Ave, Brooklyn, NY', // printed on the host's flyer
    // The host's own public flyer (the link-preview image of her listing).
    poster:
      'https://partiful.imgix.net/external/user/bOZl3BEXa7aTFX4JMzwnJEImxMe2/yDD-rwnIR0Wat22oWXqRH?w=1000&h=1250&fit=clip',
    description:
      'We keep our mic short and sweet so everyone can stick around and support each other. We’re capping it at 15 spots (5 min each), so please only sign up if you can attend and stay for the full 1.5 hours.',
    hosts: 3,
    capacity: 15,
    going: 13,
    setMinutes: 5,
    theme: 'oxblood',
  },
];
