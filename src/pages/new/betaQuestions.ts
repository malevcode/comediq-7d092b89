/**
 * Options and fee notes for the beta form (Dec 30, 2026).
 *
 * TICKETING_FEES is what the form pre-fills when a producer picks a ticketing
 * site. Checked Dec 30, 2026; the producer can edit it. Keep these to what
 * the sites (or their own help pages) actually publish:
 * - Eventbrite (US): 3.7% + $1.79 per ticket service fee, plus 2.9% payment
 *   processing per order (Eventbrite organizer pricing, Nov 2026).
 * - Posh: 10% + $0.99 per ticket (Posh's own organizer guide, 2026).
 * - Partiful: fee depends on event size and ticket price; not published as a
 *   fixed rate; hosts see it while setting up tickets (Partiful help center).
 * - Ticketmaster and SeatEngine: no single public rate; fees are set per
 *   venue or event.
 */
export const WHERE_SEEN = [
  { value: "comedy_club", label: "Comedy club" },
  { value: "bar", label: "Bar" },
  { value: "theater", label: "Theater" },
  { value: "arena", label: "Arena or stadium" },
  { value: "instagram", label: "Instagram" },
  { value: "youtube", label: "YouTube" },
  { value: "tiktok", label: "TikTok" },
  { value: "other_social", label: "Other social media" },
  { value: "other_venue", label: "Other venue" },
] as const;

export const TICKETING = [
  { value: "ticketmaster", label: "Ticketmaster" },
  { value: "seatengine", label: "SeatEngine" },
  { value: "eventbrite", label: "Eventbrite" },
  { value: "posh", label: "Posh" },
  { value: "partiful", label: "Partiful" },
  { value: "other", label: "Other ticketing site" },
] as const;

export type TicketingValue = (typeof TICKETING)[number]["value"];

export const TICKETING_FEES: Partial<Record<TicketingValue, string>> = {
  eventbrite: "Eventbrite (US): 3.7% + $1.79 per ticket, plus 2.9% processing per order.",
  posh: "Posh: 10% + $0.99 per ticket.",
  partiful: "Partiful: depends on event size and ticket price; shown when you set up tickets.",
  ticketmaster: "Ticketmaster: set per venue and event; no single public rate.",
  seatengine: "SeatEngine: set per venue; no single public rate.",
};
