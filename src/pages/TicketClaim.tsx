import { useEffect } from 'react';
import { Link, useParams, useSearchParams } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import SEO from '@/components/SEO';
import { CANONICAL_ORIGIN } from '@/components/CanonicalTag';
import { ShowTicket } from '@/components/tickets/ShowTicket';
import { TicketActions } from '@/components/tickets/TicketActions';
import { showFromView, ticketDataFromView } from '@/components/tickets/ticketData';
import { useAuth } from '@/contexts/AuthContext';
import { v3colors, V3_DISPLAY_STYLE } from '@/theme/v3';
import { cancelReservation, claimTicket, fetchTicketByKey, mapsUrl } from '@/api/showReservations';

/**
 * comediq.com/t/<key>: the permanent ticket link.
 *
 * `key` is the 8-character ticket code from the QR, or the printed ticket
 * number. The code works for anybody holding it, which is what lets somebody
 * reopen their ticket without an account. A number only resolves for the person
 * it belongs to, because numbers run 1, 2, 3 and the ticket carries a name.
 *
 * This used to demand a sign-in before it would show anything. It no longer
 * does: the ticket is the point, and signing in is offered underneath so it can
 * be kept under My tickets. Claiming still happens automatically for anybody
 * already signed in, exactly as before.
 */
export default function TicketClaim() {
  const { code = '' } = useParams();
  const [searchParams] = useSearchParams();
  const { user, loading } = useAuth();
  const queryClient = useQueryClient();

  // ?cancel=1 is the one-tap "Can't make it?" in the reminder email.
  const askedToCancel = searchParams.get('cancel') === '1';

  const { data: ticket, isLoading, isError, error } = useQuery({
    queryKey: ['ticketByKey', code, user?.id ?? 'anon'],
    queryFn: () => fetchTicketByKey(code),
    enabled: code.length > 0 && !loading,
    retry: false,
  });

  // Signed in and this ticket is nobody's yet: put it on their account. Same
  // claim_ticket as before, just no longer a gate in front of the ticket.
  const claim = useMutation({
    mutationFn: () => claimTicket(ticket!.ticket_code!),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['ticketByKey'] });
      queryClient.invalidateQueries({ queryKey: ['myTickets'] });
    },
  });

  useEffect(() => {
    if (user && ticket && !ticket.user_id && ticket.ticket_code && claim.isIdle) claim.mutate();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user, ticket]);

  const cancel = useMutation({
    mutationFn: () => cancelReservation(ticket!.ticket_code!),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['ticketByKey'] }),
  });

  // One tap from the email: cancel on arrival, once, and only if it is not
  // already cancelled.
  useEffect(() => {
    if (!askedToCancel || !ticket?.ticket_code || ticket.cancelled_at || !cancel.isIdle) return;
    cancel.mutate();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [askedToCancel, ticket?.ticket_code, ticket?.cancelled_at]);

  if (loading || isLoading) {
    return (
      <Shell>
        <p className="m-0 text-lg" style={{ color: 'rgba(244,237,225,0.8)' }}>
          Loading your ticket…
        </p>
      </Shell>
    );
  }

  if (isError || !ticket) {
    const numeric = /^[0-9]+$/.test(code);
    return (
      <Shell>
        <SEO title="Ticket not found | Malev & Friends" noindex />
        <h1 className="mb-3" style={{ ...V3_DISPLAY_STYLE, fontSize: 34, color: v3colors.cream }}>
          We cannot open that ticket
        </h1>
        <p className="m-0 text-lg" style={{ color: v3colors.sky }}>
          {numeric && !user
            ? 'A ticket number only opens on the account it belongs to. Sign in and try again.'
            : error instanceof Error
              ? error.message
              : 'That link does not match a ticket.'}
        </p>
        <div className="mt-6 flex flex-wrap gap-3">
          {numeric && !user ? (
            <Link
              to={`/auth/sign-in?next=${encodeURIComponent(`/t/${code}`)}`}
              className="inline-flex h-12 items-center rounded-full px-6 text-base font-bold"
              style={{ background: v3colors.sky, color: v3colors.ink }}
            >
              Sign in
            </Link>
          ) : null}
          <Link
            to="/MalevAndFriends"
            className="inline-flex h-12 items-center rounded-full px-6 text-base font-bold"
            style={{ border: `2px solid ${v3colors.sky}`, color: v3colors.sky }}
          >
            Reserve a spot
          </Link>
        </div>
      </Shell>
    );
  }

  const show = showFromView(ticket);
  const cancelled = Boolean(ticket.cancelled_at) || cancel.data === 'cancelled';

  return (
    <Shell>
      <SEO title="Your ticket | Malev & Friends" noindex />

      <h1 className="mb-6" style={{ ...V3_DISPLAY_STYLE, fontSize: 40, color: v3colors.cream }}>
        {cancelled ? 'Cancelled' : 'Your ticket'}
      </h1>

      <div data-testid="show-ticket">
        <ShowTicket
          data={{ ...ticketDataFromView(ticket), cancelled }}
          pageBackground={v3colors.ink}
        />
      </div>

      <TicketActions
        data={{ ...ticketDataFromView(ticket), cancelled }}
        show={show}
        ticketUrl={`${CANONICAL_ORIGIN}/t/${ticket.ticket_code ?? code}`}
        onCancel={ticket.ticket_code ? () => cancel.mutate() : undefined}
        cancelling={cancel.isPending}
        cancelled={cancelled}
      />

      {cancelled ? (
        <p className="mt-5 text-base font-semibold" style={{ color: '#FFB4AB' }} data-testid="ticket-cancelled">
          Cancelled. Your spot is free for somebody else.
        </p>
      ) : null}

      {ticket.checked_in_at ? (
        <p className="mt-5 text-base font-semibold" style={{ color: v3colors.sky }}>
          Checked in. Enjoy the show.
        </p>
      ) : null}

      <div className="mt-6 flex flex-col gap-2">
        {ticket.venue_address ? (
          <a
            href={mapsUrl([ticket.venue_name, ticket.venue_address].filter(Boolean).join(', '))}
            target="_blank"
            rel="noreferrer noopener"
            className="text-sm font-semibold underline underline-offset-2"
            style={{ color: v3colors.sky }}
          >
            {ticket.venue_address}
          </a>
        ) : null}

        {user ? (
          <Link
            to="/profile"
            className="text-sm font-semibold underline underline-offset-2"
            style={{ color: v3colors.cream }}
          >
            See it under My tickets
          </Link>
        ) : (
          <Link
            to={`/auth/sign-in?next=${encodeURIComponent(`/t/${code}`)}`}
            className="text-sm font-semibold underline underline-offset-2"
            style={{ color: v3colors.cream }}
          >
            Sign in to keep this under My tickets
          </Link>
        )}
      </div>
    </Shell>
  );
}

function Shell({ children }: { children: React.ReactNode }) {
  return (
    <div className="min-h-screen font-dmsans" style={{ background: v3colors.ink }}>
      <div className="mx-auto max-w-4xl px-4 py-10 sm:px-6 sm:py-14">{children}</div>
    </div>
  );
}
