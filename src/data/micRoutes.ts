/**
 * Adam's mic routes for comediq.com/routes: the mics he actually hits, in order.
 *
 * Two kinds:
 * - STANDING_ROUTES: "Adam's Monday route", the mics he'd hit any week on that day.
 * - ROUTE_NIGHTS: real nights he did, dated, newest first.
 *
 * To add a night: copy a block in ROUTE_NIGHTS, change the date and stops.
 * `micPath` is the mic's page on Comediq (/mic/<slug>); leave it out if the mic
 * isn't listed. Addresses feed the "Open the route in Google Maps" link.
 */

export interface RouteStop {
  time: string;
  mic: string;
  venue: string;
  neighborhood: string;
  address: string;
  micPath?: string;
  /** Optional one-liner from Adam about this stop. */
  note?: string;
}

export interface StandingRoute {
  day: string;
  title: string;
  blurb?: string;
  stops: RouteStop[];
}

export interface RouteNight {
  /** YYYY-MM-DD */
  date: string;
  /** Shown as-is, like "Monday, Dec 21" */
  dateLabel: string;
  note?: string;
  stops: RouteStop[];
}

const MONDAY_STOPS: RouteStop[] = [
  {
    time: '5:00 PM',
    mic: 'Buddha 5 @The Stand',
    venue: 'The Stand',
    neighborhood: 'Gramercy',
    address: '116 E 16th St, New York, NY',
    micPath: '/mic/buddha-5-the-stand',
  },
  {
    time: '7:00 PM',
    mic: 'SpeakEasy LaughHard',
    venue: "Zofia's Hideout",
    neighborhood: 'Upper East Side',
    address: '301 E 84th St, New York, NY 10028',
    micPath: '/mic/speakeasy-laughhard',
  },
  {
    time: '9:45 PM',
    mic: "Rodney's Mic w/ Corey Cooley",
    venue: "Rodney's",
    neighborhood: 'Upper East Side',
    address: '1118 1st Ave, New York, NY',
    micPath: '/mic/rodneys-mic-w-corey-cooley',
  },
  {
    time: '11:00 PM',
    mic: 'Easy Paradise',
    venue: 'KGB Bar',
    neighborhood: 'East Village',
    address: '85 E 4th St, New York, NY 10003',
    micPath: '/mic/easy-paradise',
  },
];

export const STANDING_ROUTES: StandingRoute[] = [
  {
    day: 'Monday',
    title: 'The Monday four-mic route',
    blurb: 'Gramercy, up to the Upper East Side for two, then back down to the East Village to close.',
    stops: MONDAY_STOPS,
  },
];

export const ROUTE_NIGHTS: RouteNight[] = [
  {
    date: '2026-12-21',
    dateLabel: 'Monday, Dec 21',
    stops: MONDAY_STOPS,
  },
];

/** A Google Maps directions link through every stop, in order. */
export function googleMapsRoute(stops: RouteStop[]): string {
  return 'https://www.google.com/maps/dir/' + stops.map((s) => encodeURIComponent(s.address)).join('/');
}
