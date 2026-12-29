/**
 * Pinned shows: hand-picked cards that sit at the very top of the Laugh tab
 * (/laugh), above every show that comes from the database.
 *
 * To change one, edit its fields below. To take one down, delete its entry or
 * set `showUntil` to a past date. To add one, copy an entry. The order here is
 * the order on the page, and the first entry gets the big flyer.
 *
 * A database show that is the same event (same date, or same weekday for a
 * weekly show, at the same venue) is hidden from the list below so it does
 * not show up twice. See documentation.md, "Pinned shows on the Laugh tab".
 *
 * Money always shows cents ("$40.00").
 */

export interface PinnedShowLink {
  label: string;
  /** "/nye" for a page on Comediq, or a full https:// address for another site. */
  href: string;
  /** True opens a new tab. Use it for every other site. */
  external?: boolean;
}

export interface PinnedShowPerson {
  name: string;
  /** Instagram handle without the @. */
  instagram?: string;
}

export interface PinnedShow {
  id: string;
  title: string;
  /** Short line above the title, e.g. "New Year's Eve" or "Every Saturday". */
  kicker: string;
  /** Date and times, already worded the way people should read them. */
  when: string;
  /** Top line of the card, same shape as a mic card: "THU · Dec 31 · 7:00 PM". */
  whenShort: string;
  /** Price on the card's top right, with cents. Leave out when unknown. */
  priceShort?: string;
  /** YYYY-MM-DD and start time, for the Calendar button. One-off shows only. */
  calendar?: { date: string; time: string };
  venueName: string;
  address?: string;
  /** Tapping the venue opens this map link. */
  mapUrl?: string;
  /** Extra short lines, e.g. "2 drink minimum". */
  details?: string[];
  /** Ticket prices, with cents. Leave out when we do not know them. */
  prices?: Array<{ label: string; price: string }>;
  hosts?: PinnedShowPerson[];
  /** Flyer for the big card. Only the first pinned show uses it. */
  image?: string;
  imageAlt?: string;
  primary: PinnedShowLink;
  secondary?: PinnedShowLink;
  /** Last day it shows (YYYY-MM-DD, New York time). Leave out to keep it up. */
  showUntil?: string;
  /** How to spot the same event among database shows, so it is not listed twice. */
  sameAs: {
    /** A one-off show's date, YYYY-MM-DD. */
    date?: string;
    /** A weekly show's day, 0 Sunday to 6 Saturday. */
    weekday?: number;
    /** Venue names as the database might spell them. "The" and punctuation are ignored. */
    venues: string[];
  };
}

export const PINNED_SHOWS: PinnedShow[] = [
  {
    // Same facts as NYE_SHOW in src/pages/NYE.tsx. The checkout fee and the
    // Premium bonus are only shown at checkout (Adam's call), so not here.
    id: "nye-2026",
    title: "Neuburger, Malev, & Friends Comedy Show",
    kicker: "New Year's Eve",
    when: "Thu, Dec 31 · Doors 6:30 PM · Show 7:00 to 8:30 PM",
    whenShort: "THU · Dec 31 · 7:00 PM",
    priceShort: "$40.00",
    calendar: { date: "2026-12-31", time: "7:00 PM" },
    venueName: "The Grisly Pear Midtown",
    address: "243 W 54th St",
    mapUrl: "https://maps.google.com/?q=Grisly+Pear+Midtown+243+W+54th+St+New+York",
    details: ["2 drink minimum"],
    prices: [
      { label: "General admission", price: "$40.00" },
      { label: "Ticket + meet & greet", price: "$65.00" },
    ],
    hosts: [
      { name: "Dovi Neuburger", instagram: "dovineuburger" },
      { name: "Adam Malev", instagram: "adammalev" },
    ],
    image: "/events/nye-2026-poster-v2.jpg",
    imageAlt: "Flyer: Neuburger, Malev, & Friends Comedy Show, New Year's Eve at the Grisly Pear Midtown",
    primary: { label: "Get tickets", href: "/nye" },
    showUntil: "2027-01-01",
    sameAs: { date: "2026-12-31", venues: ["Grisly Pear Midtown"] },
  },
  {
    // Venue, address and times from the latest audience_shows row (Dec 26,
    // 2026). No price: the Eventbrite page could not be read, and reserving
    // on /MalevAndFriends is free.
    id: "malev-and-friends",
    title: "Malev & Friends Comedy Show",
    kicker: "Every Saturday",
    when: "Doors 8:30 PM · Show 9:00 PM",
    whenShort: "SAT · Every week · 9:00 PM",
    venueName: "The Mush Hut",
    address: "223 W 16th St",
    mapUrl: "https://maps.google.com/?q=The+Mush+Hut+223+W+16th+St+New+York",
    details: ["Six comics, one tight hour, cheap drinks"],
    primary: { label: "Get tickets", href: "https://malevandfriends.eventbrite.com", external: true },
    secondary: { label: "Reserve free on Comediq", href: "/MalevAndFriends" },
    sameAs: { weekday: 6, venues: ["Mush Hut"] },
  },
];

/** Today in New York as YYYY-MM-DD. */
export function todayInNewYork(now = new Date()): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "America/New_York" }).format(now);
}

/** Pinned shows that are still up today (New York time), in page order. */
export function activePinnedShows(now = new Date()): PinnedShow[] {
  const today = todayInNewYork(now);
  return PINNED_SHOWS.filter((show) => !show.showUntil || today <= show.showUntil);
}

const venueKey = (name: string | null | undefined) =>
  (name ?? "").toLowerCase().replace(/^the\s+/, "").replace(/[^a-z0-9]/g, "");

/** True when a database show is the same event as one of these pinned shows. */
export function isPinnedDuplicate(
  dbShow: { show_date: string; venue_name?: string | null },
  pinned: PinnedShow[],
): boolean {
  const date = dbShow.show_date.slice(0, 10);
  const weekday = new Date(`${date}T12:00:00Z`).getUTCDay();
  const venue = venueKey(dbShow.venue_name);
  return pinned.some(({ sameAs }) => {
    const sameDay = sameAs.date ? sameAs.date === date : sameAs.weekday === weekday;
    return sameDay && sameAs.venues.some((v) => venueKey(v) === venue);
  });
}
