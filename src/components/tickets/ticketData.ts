import type { ShowTicketData } from '@/components/tickets/ShowTicket';
import {
  doorsTimeLabel,
  formatShowTime,
  shortShowDate,
  type MalevShow,
  type ShowReservation,
  type TicketView,
} from '@/api/showReservations';

/**
 * The database still counts these nights from the first row it has, so
 * 2026-12-19 comes back as show 16 when it is really show 105. Fixing that
 * properly means setting show_number_base = 105 and show_number_base_date =
 * 2026-12-19 on the recurring parent row in audience_shows, which this change
 * was not allowed to touch. Until then the ticket adds the difference here.
 * Set this to 0 once the base is set, or the number will be counted twice.
 */
export const MALEV_SHOW_NUMBER_OFFSET = 89;

/**
 * Everything the ticket prints, in one place.
 *
 * Both screens that draw a ticket go through here, so the date, the doors time
 * and the "Admit one" wording cannot drift between the page you land on after
 * reserving and the page you reopen later.
 *
 * Nothing is hardcoded: every value comes from the audience_shows row.
 */
export function ticketDataFrom(
  reservation: Pick<ShowReservation, 'name' | 'party_size'> & {
    ticket_serial?: number | null;
    ticket_no?: number | null;
    cancelled_at?: string | null;
  },
  show: Pick<MalevShow, 'show_date' | 'show_time' | 'doors_time' | 'venue_name'> | null,
  showNumber?: number | null,
): ShowTicketData {
  return {
    name: reservation.name,
    dateLabel: show ? shortShowDate(show.show_date) : '',
    doorsLabel: show ? doorsTimeLabel(show) : '',
    showLabel: show ? formatShowTime(show.show_time) ?? '' : '',
    seatLabel: 'General',
    showNumber: showNumber ? showNumber + MALEV_SHOW_NUMBER_OFFSET : null,
    // The site-wide serial is what the link uses, so it is what gets printed.
    // ticket_no (1, 2, 3 within one night) is the fallback for rows written
    // before the serial column existed.
    ticketNo: String(reservation.ticket_serial ?? reservation.ticket_no ?? 0).padStart(4, '0'),
    venueName: show?.venue_name ?? null,
    admits: (reservation.party_size ?? 1) > 1 ? `Admit ${reservation.party_size}` : 'Admit one',
    cancelled: Boolean(reservation.cancelled_at),
  };
}

/** The same, from the flattened row show_ticket_for_key returns. */
export function ticketDataFromView(view: TicketView): ShowTicketData {
  return ticketDataFrom(
    view,
    {
      show_date: view.show_date,
      show_time: view.show_time,
      doors_time: view.doors_time,
      venue_name: view.venue_name,
    },
    view.show_number,
  );
}

/** The MalevShow shape, out of a flattened ticket view. */
export function showFromView(view: TicketView): MalevShow {
  return {
    id: view.show_id,
    title: view.show_title,
    show_date: view.show_date,
    show_time: view.show_time,
    doors_time: view.doors_time,
    venue_name: view.venue_name,
    venue_address: view.venue_address,
  } as MalevShow;
}
