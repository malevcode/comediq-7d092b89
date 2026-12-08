import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';

import { fetchMyTickets, formatShowDate } from '@/api/showReservations';
import { useAuth } from '@/contexts/AuthContext';
import { v3colors, V3_DISPLAY_STYLE } from '@/theme/v3';

/**
 * Every show the signed-in person holds a ticket for, newest first.
 *
 * The rows come back under the "read your own" policy added on 2026-12-04, so
 * this needs no filtering of its own: the database only hands over tickets
 * whose user_id is you.
 */
export function ShowHistoryList() {
  const { user } = useAuth();

  const { data: tickets = [], isLoading } = useQuery({
    queryKey: ['myTickets', user?.id],
    queryFn: fetchMyTickets,
    enabled: Boolean(user?.id),
  });

  if (isLoading) {
    return <p className="mt-3 text-sm text-white/70">Loading…</p>;
  }

  if (tickets.length === 0) {
    return (
      <p className="mt-3 text-sm text-white/70">
        No shows yet. Find one on the{' '}
        <Link to="/laugh" className="font-semibold underline">
          Laugh tab
        </Link>
        .
      </p>
    );
  }

  return (
    <div className="mt-3 space-y-2">
      {tickets.map((ticket) => (
        <div
          key={ticket.id}
          className="flex flex-wrap items-center gap-3 rounded-xl px-4 py-3"
          style={{ background: 'rgba(255,255,255,0.08)' }}
        >
          <div className="min-w-0 flex-1">
            <div className="truncate text-lg" style={{ ...V3_DISPLAY_STYLE, color: v3colors.white }}>
              {ticket.audience_shows?.title ?? 'Malev & Friends'}
            </div>
            <div className="text-sm text-white/70">
              {ticket.audience_shows ? formatShowDate(ticket.audience_shows.show_date) : '—'}
              {ticket.audience_shows?.venue_name ? ` · ${ticket.audience_shows.venue_name}` : ''}
              {ticket.ticket_serial ? ` · no. ${String(ticket.ticket_serial).padStart(4, '0')}` : ''}
            </div>
            {ticket.cancelled_at ? (
              <div className="text-sm font-semibold" style={{ color: '#FFB4AB' }}>
                Cancelled
              </div>
            ) : null}
          </div>
          {ticket.ticket_code ? (
            <Link
              to={`/t/${ticket.ticket_code}`}
              className="shrink-0 text-sm font-semibold underline underline-offset-2"
              style={{ color: v3colors.sky }}
            >
              View ticket
            </Link>
          ) : null}
        </div>
      ))}
    </div>
  );
}
