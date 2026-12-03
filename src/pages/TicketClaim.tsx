import { useEffect } from 'react';
import { Link, Navigate, useParams } from 'react-router-dom';
import { useMutation, useQuery } from '@tanstack/react-query';

import SEO from '@/components/SEO';
import { MalevTicket } from '@/components/tickets/MalevTicket';
import { useAuth } from '@/contexts/AuthContext';
import { v3colors, V3_DISPLAY_STYLE } from '@/theme/v3';
import {
  claimTicket,
  fetchShowById,
  fetchShowNumber,
  type ShowReservation,
} from '@/api/showReservations';

/**
 * What the QR on a ticket opens: comediq.com/t/<code>.
 *
 * Signed out, it sends you to sign in and comes straight back here. Signed in,
 * it puts the ticket on your account and shows it.
 *
 * There is deliberately no role test. A comedian, an audience member and a
 * producer all claim the same way: claim_ticket only looks at auth.uid().
 */
export default function TicketClaim() {
  const { code = '' } = useParams();
  const { user, loading } = useAuth();

  const claim = useMutation({
    mutationFn: () => claimTicket(code),
  });

  const reservation = claim.data as ShowReservation | undefined;

  useEffect(() => {
    if (user && code && claim.isIdle) claim.mutate();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user, code]);

  const { data: show } = useQuery({
    queryKey: ['malevShow', reservation?.show_id],
    queryFn: () => fetchShowById(reservation!.show_id!),
    enabled: Boolean(reservation?.show_id),
  });

  const { data: showNumber } = useQuery({
    queryKey: ['malevShowNumber', reservation?.show_id],
    queryFn: () => fetchShowNumber(reservation!.show_id!),
    enabled: Boolean(reservation?.show_id),
  });

  if (loading) {
    return (
      <div className="min-h-screen font-dmsans" style={{ background: v3colors.ink }}>
        <p className="px-6 py-20" style={{ color: v3colors.cream }}>
          Loading…
        </p>
      </div>
    );
  }

  if (!user) {
    return <Navigate to={`/auth/sign-in?next=${encodeURIComponent(`/t/${code}`)}`} replace />;
  }

  return (
    <div className="min-h-screen font-dmsans" style={{ background: v3colors.ink }}>
      <SEO title="Your ticket | Malev & Friends" noindex />

      <div className="mx-auto max-w-4xl px-4 py-10 sm:px-6 sm:py-14">
        {claim.isPending ? (
          <p className="text-lg" style={{ color: v3colors.cream }}>
            Checking your ticket…
          </p>
        ) : claim.isError ? (
          <div>
            <h1 className="mb-3" style={{ ...V3_DISPLAY_STYLE, fontSize: 34, color: v3colors.cream }}>
              That did not work
            </h1>
            <p className="m-0 text-lg" style={{ color: v3colors.sky }}>
              {claim.error instanceof Error ? claim.error.message : 'We could not find that ticket.'}
            </p>
            <Link
              to="/MalevAndFriends"
              className="mt-6 inline-flex h-12 items-center rounded-full px-6 text-base font-bold"
              style={{ background: v3colors.sky, color: v3colors.ink }}
            >
              Reserve a spot
            </Link>
          </div>
        ) : reservation ? (
          <>
            <h1 className="mb-6" style={{ ...V3_DISPLAY_STYLE, fontSize: 40, color: v3colors.cream }}>
              Your ticket
            </h1>

            <MalevTicket reservation={reservation} show={show ?? null} showNumber={showNumber} />

            <p className="mt-6 text-lg" style={{ color: v3colors.sky }}>
              Added to your show history.
            </p>
            <Link
              to="/profile"
              className="mt-2 inline-block text-base font-semibold underline underline-offset-2"
              style={{ color: v3colors.cream }}
            >
              See it on your profile
            </Link>
          </>
        ) : null}
      </div>
    </div>
  );
}
