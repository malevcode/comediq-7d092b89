import { useEffect, useState } from 'react';
import { Link, Navigate, useLocation, useSearchParams } from 'react-router-dom';
import { useMutation, useQuery } from '@tanstack/react-query';

import SEO from '@/components/SEO';
import { CANONICAL_ORIGIN } from '@/components/CanonicalTag';
import { ShowTicket } from '@/components/tickets/ShowTicket';
import { TicketActions } from '@/components/tickets/TicketActions';
import { ticketDataFrom } from '@/components/tickets/ticketData';
import { useAuth } from '@/contexts/AuthContext';
import { fetchUserProfile } from '@/api/profiles';
import { v3colors, V3_DISPLAY_STYLE } from '@/theme/v3';
import {
  cancelReservation,
  fetchMalevShowNumber,
  fetchNextMalevShowV2,
  fetchShowById,
  formatShowDate,
  formatShowTime,
  joinShowWaitlist,
  reserveShowTicket,
  type MalevShow,
  type ShowReservation,
} from '@/api/showReservations';

/**
 * Reserve a free spot at Malev & Friends.
 *
 * This replaces the Eventbrite link for this show. Nothing was removed: the old
 * `external_ticket_url` is still on every audience_shows row and
 * AudienceShowDetailModal still offers it. See documentation.md, 2026-12-03.
 *
 * There is deliberately NO location check, no check-in window and no sign-in
 * gate. A StoryTime viewer reserves from wherever they are watching.
 *
 * Layout is an inverse pyramid: name and email are the biggest fields, then
 * Instagram, then party size and the promo code.
 */

/** The canonical path. Any other casing redirects here. */
const CANONICAL_PATH = '/MalevAndFriends';

const PARTY_SIZES = [1, 2, 3, 4];

function QLogo({ size = 44 }: { size?: number }) {
  return (
    <img
      src="/brand/comediq-q-logo.png"
      alt="Comediq"
      width={size}
      height={size}
      className="rounded-xl"
      style={{ display: 'block' }}
    />
  );
}

/** One show's date, time, venue and address. */
function ShowDetails({ show, tone = 'light' }: { show: MalevShow; tone?: 'light' | 'onDeep' }) {
  const time = formatShowTime(show.show_time);
  const doors = formatShowTime(show.doors_time);
  const muted = tone === 'onDeep' ? 'rgba(255,255,255,0.78)' : v3colors.muted;
  const strong = tone === 'onDeep' ? v3colors.white : v3colors.ink;

  return (
    <dl className="m-0 grid gap-3 sm:grid-cols-2">
      <div>
        <dt className="text-sm" style={{ color: muted }}>
          Date
        </dt>
        <dd className="m-0 text-lg font-semibold" style={{ color: strong }}>
          {formatShowDate(show.show_date)}
        </dd>
      </div>
      <div>
        <dt className="text-sm" style={{ color: muted }}>
          Time
        </dt>
        <dd className="m-0 text-lg font-semibold" style={{ color: strong }}>
          {time ?? 'Time to be announced'}
          {doors ? <span className="font-normal" style={{ color: muted }}> · doors {doors}</span> : null}
        </dd>
      </div>
      <div>
        <dt className="text-sm" style={{ color: muted }}>
          Venue
        </dt>
        <dd className="m-0 text-lg font-semibold" style={{ color: strong }}>
          {show.venue_name}
        </dd>
      </div>
      <div>
        <dt className="text-sm" style={{ color: muted }}>
          Address
        </dt>
        <dd className="m-0 text-lg font-semibold" style={{ color: strong }}>
          {show.venue_address ?? 'Address to be announced'}
        </dd>
      </div>
    </dl>
  );
}

export default function MalevAndFriends() {
  const location = useLocation();
  const [searchParams] = useSearchParams();
  const { user, subscriptionPlan } = useAuth();
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [instagram, setInstagram] = useState('');
  const [partySize, setPartySize] = useState(1);
  const [promoCode, setPromoCode] = useState('');
  const [waitlistEmail, setWaitlistEmail] = useState('');
  const [useLaughpass, setUseLaughpass] = useState(false);
  const [reservation, setReservation] = useState<ShowReservation | null>(null);
  const [error, setError] = useState<string | null>(null);

  // ?show=<id> comes from a tap on the Laugh tab or from the app. Without it,
  // the page falls back to the next upcoming night.
  const requestedShowId = searchParams.get('show');

  const { data: show, isLoading } = useQuery({
    queryKey: ['malevShow', requestedShowId ?? 'next'],
    queryFn: () => (requestedShowId ? fetchShowById(requestedShowId) : fetchNextMalevShowV2()),
  });

  const { data: showNumber } = useQuery({
    queryKey: ['malevShowNumber', show?.id],
    queryFn: () => fetchMalevShowNumber(show!.id),
    enabled: Boolean(show?.id),
  });

  const { data: profile } = useQuery({
    queryKey: ['userProfile', user?.id],
    queryFn: () => fetchUserProfile(user!.id),
    enabled: Boolean(user?.id),
  });

  const reserve = useMutation({
    mutationFn: () => {
      if (!show) throw new Error('There is no show on sale right now.');
      return reserveShowTicket({
        showId: show.id,
        name,
        email,
        instagramHandle: instagram,
        partySize,
        promoCode,
        useLaughpass,
      });
    },
    onSuccess: (row) => {
      setReservation(row);
      setError(null);
    },
    onError: (err: unknown) => {
      setError(err instanceof Error ? err.message : 'That reservation did not go through.');
    },
  });

  const waitlist = useMutation({
    mutationFn: () => joinShowWaitlist(waitlistEmail),
    onSuccess: () => setError(null),
    onError: (err: unknown) => {
      setError(err instanceof Error ? err.message : 'That email did not go through.');
    },
  });

  // Signed in: fill the two big fields in for them. Only while they are still
  // untouched, so this never overwrites something being typed.
  useEffect(() => {
    if (!user) return;
    setName((current) => current || profile?.stage_name || profile?.username || '');
    setEmail((current) => current || user.email || '');
  }, [user, profile]);

  const isMember = Boolean(user) && subscriptionPlan !== 'free';

  // React Router matches paths case-insensitively, so /malevandfriends lands
  // here too. Send it to the one spelling so links and SEO agree. This sits
  // after every hook on purpose: an early return above them would change the
  // hook order between renders.
  const needsCanonicalRedirect = location.pathname !== CANONICAL_PATH;

  // The permanent link. The code is used rather than the printed number
  // because the code opens the ticket without signing in; a bare number only
  // works for its owner, since numbers are guessable and the ticket has a name
  // on it.
  const ticketLink = reservation?.ticket_code
    ? `${CANONICAL_ORIGIN}/t/${reservation.ticket_code}`
    : `${CANONICAL_ORIGIN}${CANONICAL_PATH}`;

  // "Can't make it?" on the ticket you have just been given.
  const cancel = useMutation({
    mutationFn: () => cancelReservation(reservation!.ticket_code!),
    onSuccess: (result) => {
      if (result === 'unknown') return;
      setReservation((current) => (current ? { ...current, cancelled_at: new Date().toISOString() } : current));
    },
  });

  const fieldBase = 'w-full rounded-2xl bg-white outline-none transition-shadow focus:shadow-[0_0_0_3px_rgba(143,194,245,0.6)]';
  const fieldBorder = { border: `1px solid ${v3colors.borderField}`, color: v3colors.ink };

  if (needsCanonicalRedirect) {
    return <Navigate to={CANONICAL_PATH} replace />;
  }

  /* ------------------------------ ticket ------------------------------ */

  if (reservation) {
    return (
      <div className="min-h-screen font-dmsans" style={{ background: v3colors.ink }}>
        <SEO
          title="You're in | Malev & Friends"
          description="Your free spot at Malev & Friends is reserved."
          noindex
        />
        <div className="mx-auto max-w-4xl px-4 py-10 sm:px-6 sm:py-14">
          <h1 className="mb-6" style={{ ...V3_DISPLAY_STYLE, fontSize: 40, color: v3colors.cream }}>
            You're in.
          </h1>

          <div data-testid="show-ticket">
            <ShowTicket
              data={ticketDataFrom(reservation, show ?? null, showNumber)}
              pageBackground={v3colors.ink}
            />
          </div>

          {show ? (
            <TicketActions
              data={ticketDataFrom(reservation, show, showNumber)}
              show={show}
              ticketUrl={ticketLink}
              onCancel={reservation.ticket_code ? () => cancel.mutate() : undefined}
              cancelling={cancel.isPending}
              cancelled={Boolean(reservation.cancelled_at)}
            />
          ) : null}

          {reservation.cancelled_at ? (
            <p className="mt-5 text-base font-semibold" style={{ color: '#FFB4AB' }} data-testid="ticket-cancelled">
              Cancelled. Your spot is free for somebody else.
            </p>
          ) : null}

          <div className="mt-6 flex flex-col gap-2">
            <p className="m-0 text-sm" style={{ color: 'rgba(244,237,225,0.7)' }} data-testid="ticket-link">
              Keep this link to open your ticket any time: {ticketLink}
            </p>
            {!user && reservation.ticket_code ? (
              <Link
                to={`/auth/sign-in?next=${encodeURIComponent(`/t/${reservation.ticket_code}`)}`}
                className="text-sm font-semibold underline underline-offset-2"
                style={{ color: v3colors.sky }}
              >
                Sign in to keep it under My tickets
              </Link>
            ) : (
              <Link
                to="/profile"
                className="text-sm font-semibold underline underline-offset-2"
                style={{ color: v3colors.sky }}
              >
                See it under My tickets
              </Link>
            )}
          </div>
        </div>
      </div>
    );
  }

  /* ------------------------------- page ------------------------------- */

  return (
    <div className="min-h-screen font-dmsans" style={{ background: v3colors.cream }}>
      <SEO
        title="Malev & Friends | Reserve a free spot"
        description="Reserve a free spot at Malev & Friends, a stand-up comedy show in Brooklyn. No ticket fee."
      />

      <div className="mx-auto max-w-2xl px-6 py-14">
        <QLogo />

        <h1 className="mb-3 mt-7" style={{ ...V3_DISPLAY_STYLE, fontSize: 52, color: v3colors.ink }}>
          Malev &amp; Friends
        </h1>
        <p className="m-0 text-lg" style={{ color: v3colors.bodyInk }}>
          A stand-up show in Brooklyn. Reserving is free and takes one minute.
        </p>

        {/* Show details at the top, per the brief. */}
        <div
          className="mt-7 rounded-3xl p-6"
          style={{ background: v3colors.deep, color: v3colors.white }}
        >
          {isLoading ? (
            <p className="m-0 text-lg" style={{ color: 'rgba(255,255,255,0.78)' }}>
              Loading the next date…
            </p>
          ) : show ? (
            <>
              <ShowDetails show={show} tone="onDeep" />
              {/* What the host wrote. The Laugh card never shows a description,
                  and Malev cards no longer open the modal that did, so this is
                  where an edited description actually reaches a guest. */}
              {show.description ? (
                <p className="mb-0 mt-4 text-[15px] leading-relaxed" style={{ color: 'rgba(255,255,255,0.82)' }}>
                  {show.description}
                </p>
              ) : null}
            </>
          ) : (
            <div>
              <h2 className="m-0 mb-2" style={{ ...V3_DISPLAY_STYLE, fontSize: 26, color: v3colors.white }}>
                Next show date coming soon
              </h2>
              <p className="m-0 text-base" style={{ color: 'rgba(255,255,255,0.78)' }}>
                Leave your email and we will tell you the moment it is booked.
              </p>

              {waitlist.isSuccess ? (
                <p className="mt-4 m-0 text-lg font-semibold" style={{ color: v3colors.sky }}>
                  Got it. We will be in touch.
                </p>
              ) : (
                <form
                  className="mt-4 flex flex-col gap-3 sm:flex-row"
                  onSubmit={(event) => {
                    event.preventDefault();
                    waitlist.mutate();
                  }}
                >
                  <label className="sr-only" htmlFor="waitlist-email">
                    Email
                  </label>
                  <input
                    id="waitlist-email"
                    type="email"
                    required
                    value={waitlistEmail}
                    onChange={(event) => setWaitlistEmail(event.target.value)}
                    placeholder="you@example.com"
                    className={`${fieldBase} h-14 px-5 text-lg sm:flex-1`}
                    style={fieldBorder}
                  />
                  <button
                    type="submit"
                    disabled={waitlist.isPending}
                    className="h-14 rounded-full px-7 text-lg font-bold"
                    style={{
                      background: waitlist.isPending ? v3colors.busy : v3colors.sky,
                      color: v3colors.ink,
                    }}
                  >
                    {waitlist.isPending ? 'Saving…' : 'Keep me posted'}
                  </button>
                </form>
              )}
            </div>
          )}
        </div>

        {/* The reserve form, biggest field first. */}
        {show ? (
          <form
            className="mt-8"
            onSubmit={(event) => {
              event.preventDefault();
              reserve.mutate();
            }}
          >
            <h2 className="m-0 mb-5" style={{ ...V3_DISPLAY_STYLE, fontSize: 30, color: v3colors.ink }}>
              Reserve your spot
            </h2>

            <div className="flex flex-col gap-4">
              <div>
                <label htmlFor="res-name" className="mb-1.5 block text-base font-semibold" style={{ color: v3colors.ink }}>
                  Full name
                </label>
                <input
                  id="res-name"
                  required
                  autoComplete="name"
                  value={name}
                  onChange={(event) => setName(event.target.value)}
                  className={`${fieldBase} h-16 px-5 text-xl`}
                  style={fieldBorder}
                />
              </div>

              <div>
                <label htmlFor="res-email" className="mb-1.5 block text-base font-semibold" style={{ color: v3colors.ink }}>
                  Email
                </label>
                <input
                  id="res-email"
                  type="email"
                  required
                  autoComplete="email"
                  value={email}
                  onChange={(event) => setEmail(event.target.value)}
                  className={`${fieldBase} h-16 px-5 text-xl`}
                  style={fieldBorder}
                />
              </div>

              <div>
                <label htmlFor="res-instagram" className="mb-1.5 block text-sm font-semibold" style={{ color: v3colors.ink }}>
                  Instagram handle
                </label>
                <input
                  id="res-instagram"
                  value={instagram}
                  onChange={(event) => setInstagram(event.target.value)}
                  placeholder="@yourhandle"
                  className={`${fieldBase} px-4 text-lg`}
                  style={{ ...fieldBorder, height: 52 }}
                />
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label htmlFor="res-party" className="mb-1.5 block text-sm font-semibold" style={{ color: v3colors.ink }}>
                    Party size
                  </label>
                  <select
                    id="res-party"
                    value={partySize}
                    onChange={(event) => setPartySize(Number(event.target.value))}
                    className={`${fieldBase} px-4 text-base`}
                    style={{ ...fieldBorder, height: 46 }}
                  >
                    {PARTY_SIZES.map((size) => (
                      <option key={size} value={size}>
                        {size === 1 ? 'Just me' : `${size} people`}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label htmlFor="res-promo" className="mb-1.5 block text-sm font-semibold" style={{ color: v3colors.ink }}>
                    Have a promo code?
                  </label>
                  <input
                    id="res-promo"
                    value={promoCode}
                    onChange={(event) => setPromoCode(event.target.value)}
                    placeholder="Optional"
                    className={`${fieldBase} px-4 text-base`}
                    style={{ ...fieldBorder, height: 46 }}
                  />
                </div>
              </div>
            </div>

            {/* LaughPass sits under the code, and says something different to a
                member, a signed-in non-member and a signed-out visitor. The
                server checks membership again either way. */}
            <div
              className="mt-4 rounded-2xl px-4 py-3"
              style={{ background: v3colors.surfaceBlue, border: `1px solid ${v3colors.border}` }}
            >
              {isMember ? (
                <label className="flex cursor-pointer items-center gap-3">
                  <input
                    type="checkbox"
                    checked={useLaughpass}
                    onChange={(event) => setUseLaughpass(event.target.checked)}
                    className="h-5 w-5"
                    style={{ accentColor: v3colors.royal }}
                  />
                  <span className="text-base font-semibold" style={{ color: v3colors.ink }}>
                    Claim with LaughPass
                  </span>
                </label>
              ) : user ? (
                <div className="text-sm" style={{ color: v3colors.muted }}>
                  LaughPass members get in on their pass.{' '}
                  {/* LaughPass is sold on showtn.com, which is a different
                      site, so this opens in its own tab. */}
                  <a
                    href="https://showtn.com"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="font-semibold underline"
                    style={{ color: v3colors.royal }}
                  >
                    Get LaughPass
                  </a>
                </div>
              ) : (
                <div className="text-sm" style={{ color: v3colors.muted }}>
                  <Link
                    to={`/auth/sign-in?next=${encodeURIComponent(location.pathname + location.search)}`}
                    className="font-semibold underline"
                    style={{ color: v3colors.royal }}
                  >
                    Sign in to use LaughPass
                  </Link>
                </div>
              )}
            </div>

            <button
              type="submit"
              disabled={reserve.isPending}
              className="mt-7 flex h-16 w-full items-center justify-center rounded-full text-xl font-bold"
              style={{
                background: reserve.isPending ? v3colors.busy : v3colors.royal,
                color: v3colors.white,
              }}
            >
              {reserve.isPending ? 'Reserving…' : 'Reserve my spot'}
            </button>

            <p className="mt-3 text-center text-sm" style={{ color: v3colors.muted }}>
              Free. No card needed.
            </p>
          </form>
        ) : null}

        {error ? (
          <p className="mt-5 text-base" style={{ color: '#B3261E' }} role="alert">
            {error}
          </p>
        ) : null}
      </div>
    </div>
  );
}
