import { useEffect, useMemo, useState, type ReactNode } from 'react';
import { Link, Navigate, useLocation, useSearchParams } from 'react-router-dom';
import { useMutation, useQuery } from '@tanstack/react-query';

import SEO from '@/components/SEO';
import { CANONICAL_ORIGIN } from '@/components/CanonicalTag';
import { MalevSpotSignup } from '@/components/MalevSpotSignup';
import { ShowTicket } from '@/components/tickets/ShowTicket';
import { TicketActions } from '@/components/tickets/TicketActions';
import { ticketDataFrom } from '@/components/tickets/ticketData';
import { useAuth } from '@/contexts/AuthContext';
import { fetchUserProfile } from '@/api/profiles';
import { v3colors, V3_DISPLAY_STYLE } from '@/theme/v3';
import {
  cancelReservation,
  fetchMalevShowNumber,
  fetchShowById,
  fetchUpcomingMalevShows,
  formatShowDate,
  formatShowTime,
  joinShowWaitlist,
  reserveShowTicket,
  shortShowDate,
  type MalevShow,
  type ShowReservation,
} from '@/api/showReservations';
import './MalevAndFriends.css';

/**
 * Reserve a free spot at Malev & Friends. Served at /MalevAndFriends and at
 * /storytime (2026-12-18), which is the same page with the STORYTIME code
 * filled in for people arriving from a story.
 *
 * This replaces the Eventbrite link for this show. Nothing was removed: the old
 * `external_ticket_url` is still on every audience_shows row and
 * AudienceShowDetailModal still offers it. See documentation.md, 2026-12-03.
 *
 * There is deliberately NO location check, no check-in window and no sign-in
 * gate. A StoryTime viewer reserves from wherever they are watching.
 *
 * The show runs every Saturday, so the form opens with a row of upcoming
 * Saturdays. The default is this week's Saturday (Sunday to Saturday, New
 * York time) when it is on sale, otherwise the soonest night that is.
 *
 * Layout is an inverse pyramid: the date row and name are full width and
 * biggest, and every row after gets narrower and smaller, ending on the
 * button. Blue and white only.
 */

const MALEV_PATH = '/MalevAndFriends';
const STORYTIME_PATH = '/storytime';

/**
 * A paid one-off show shown as a card above the free Saturday reservations.
 * Tickets are a Stripe Payment Link, so nothing is stored here. The card hides
 * itself the day after `date` (New York time). To add the next one, change
 * these fields.
 */
const SPECIAL_SHOW = {
  date: '2026-12-24',
  title: 'Xmas Eve Kosher Chinese Comedy Show',
  when: 'Thursday, Dec 24 · 8:30 PM',
  where: 'St. Marks Comedy Club, 12 St Marks Pl',
  price: '$15 online, $20 at the door',
  ticketUrl: 'https://buy.stripe.com/28E5kCcdY77beKl9LWgbm06',
};

const PARTY_SIZES = [1, 2, 3, 4];

/** How many Saturdays the picker shows. */
const WEEKS_SHOWN = 6;

/** Today in New York as YYYY-MM-DD. */
function todayInNewYork(): string {
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'America/New_York' }).format(new Date());
}

/** YYYY-MM-DD plus some days, done on the calendar date so no time zone leaks in. */
function addDays(isoDate: string, days: number): string {
  const [y, m, d] = isoDate.split('-').map(Number);
  const date = new Date(Date.UTC(y, m - 1, d + days));
  return date.toISOString().slice(0, 10);
}

/** The Saturday that ends the current Sunday-to-Saturday week. */
function thisWeeksSaturday(today = todayInNewYork()): string {
  const [y, m, d] = today.split('-').map(Number);
  const weekday = new Date(Date.UTC(y, m - 1, d)).getUTCDay();
  return addDays(today, 6 - weekday);
}

interface DateOption {
  date: string;
  show: MalevShow | null;
}

/**
 * The next few Saturdays, each paired with its show row if one is on sale.
 * A night on another day of the week still appears if a row exists for it.
 */
function buildDateOptions(shows: MalevShow[]): DateOption[] {
  const byDate = new Map<string, MalevShow>();
  for (const show of shows) {
    const date = show.show_date.slice(0, 10);
    if (!byDate.has(date)) byDate.set(date, show);
  }

  const first = thisWeeksSaturday();
  const dates = new Set<string>();
  for (let week = 0; week < WEEKS_SHOWN; week += 1) dates.add(addDays(first, week * 7));
  const last = addDays(first, (WEEKS_SHOWN - 1) * 7);
  for (const date of byDate.keys()) if (date <= last) dates.add(date);

  return [...dates].sort().map((date) => ({ date, show: byDate.get(date) ?? null }));
}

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

/** One show's date, time, venue and address, on the blue band. */
function ShowDetails({ show }: { show: MalevShow }) {
  const time = formatShowTime(show.show_time);
  const doors = formatShowTime(show.doors_time);
  const muted = 'rgba(255,255,255,0.78)';

  const rows: Array<[string, ReactNode]> = [
    ['Date', formatShowDate(show.show_date)],
    [
      'Time',
      <>
        {time ?? 'Time to be announced'}
        {doors ? <span className="font-normal" style={{ color: muted }}> · doors {doors}</span> : null}
      </>,
    ],
    ['Venue', show.venue_name],
    ['Address', show.venue_address ?? 'Address to be announced'],
  ];

  return (
    <dl className="m-0 grid gap-3 sm:grid-cols-2">
      {rows.map(([label, value]) => (
        <div key={label}>
          <dt className="text-sm" style={{ color: muted }}>
            {label}
          </dt>
          <dd className="m-0 text-lg font-semibold" style={{ color: v3colors.white }}>
            {value}
          </dd>
        </div>
      ))}
    </dl>
  );
}

export default function MalevAndFriends() {
  const location = useLocation();
  const [searchParams] = useSearchParams();
  const { user, subscriptionPlan } = useAuth();

  // React Router matches paths case-insensitively, so /StoryTime and
  // /malevandfriends land here too. Each is sent to its one spelling below.
  const isStorytime = location.pathname.toLowerCase().replace(/\/+$/, '') === STORYTIME_PATH;
  const canonicalPath = isStorytime ? STORYTIME_PATH : MALEV_PATH;

  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [instagram, setInstagram] = useState('');
  const [partySize, setPartySize] = useState(1);
  const [promoCode, setPromoCode] = useState(isStorytime ? 'STORYTIME' : '');
  const [waitlistEmail, setWaitlistEmail] = useState('');
  const [useLaughpass, setUseLaughpass] = useState(false);
  const [pickedShowId, setPickedShowId] = useState<string | null>(null);
  const [reservation, setReservation] = useState<ShowReservation | null>(null);
  const [error, setError] = useState<string | null>(null);

  // ?show=<id> comes from a tap on the Laugh tab or from the app.
  const requestedShowId = searchParams.get('show');

  const { data: upcoming = [], isLoading: loadingUpcoming, error: upcomingError } = useQuery({
    queryKey: ['malevUpcomingShows'],
    queryFn: () => fetchUpcomingMalevShows(),
  });

  // A linked show that is not in the upcoming list (an odd date, say) is
  // still fetched on its own so the link keeps working.
  const requestedInList = upcoming.some((show) => show.id === requestedShowId);
  const { data: requestedShow, isLoading: loadingRequested } = useQuery({
    queryKey: ['malevShow', requestedShowId],
    queryFn: () => fetchShowById(requestedShowId!),
    enabled: Boolean(requestedShowId) && !loadingUpcoming && !requestedInList,
  });

  const allShows = useMemo(() => {
    const list = [...upcoming];
    if (requestedShow && !list.some((show) => show.id === requestedShow.id)) list.push(requestedShow);
    return list.sort((a, b) => a.show_date.localeCompare(b.show_date));
  }, [upcoming, requestedShow]);

  const dateOptions = useMemo(() => buildDateOptions(allShows), [allShows]);

  // Picked by hand, else the link's show, else this week's Saturday, else the soonest on sale.
  const defaultShow =
    allShows.find((show) => show.id === requestedShowId) ??
    allShows.find((show) => show.show_date.slice(0, 10) === thisWeeksSaturday()) ??
    allShows[0] ??
    null;
  const show = allShows.find((s) => s.id === pickedShowId) ?? defaultShow;
  const isLoading = loadingUpcoming || (Boolean(requestedShowId) && !requestedInList && loadingRequested);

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
      if (!show) throw new Error('Pick a date first. There is no show on sale for the one selected.');
      return reserveShowTicket({
        showId: show.id,
        name: name.trim(),
        email: email.trim(),
        instagramHandle: instagram.trim(),
        partySize,
        promoCode: promoCode.trim(),
        useLaughpass,
      });
    },
    onMutate: () => setError(null),
    onSuccess: (row) => {
      // The RPC returns the saved row. No row back means nothing was saved,
      // so say so rather than showing an empty ticket.
      if (!row || !row.id) {
        setError('We could not confirm your reservation was saved. Please try again.');
        return;
      }
      setReservation(row);
      window.scrollTo({ top: 0 });
    },
    onError: (err: unknown) => {
      setError(err instanceof Error ? err.message : 'That reservation did not go through.');
    },
  });

  const waitlist = useMutation({
    mutationFn: () => joinShowWaitlist(waitlistEmail.trim()),
    onMutate: () => setError(null),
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

  // This sits after every hook on purpose: an early return above them would
  // change the hook order between renders.
  const needsCanonicalRedirect = location.pathname !== canonicalPath;

  // The permanent link. The code is used rather than the printed number
  // because the code opens the ticket without signing in; a bare number only
  // works for its owner, since numbers are guessable and the ticket has a name
  // on it.
  const ticketLink = reservation?.ticket_code
    ? `${CANONICAL_ORIGIN}/t/${reservation.ticket_code}`
    : `${CANONICAL_ORIGIN}${canonicalPath}`;

  // "Can't make it?" on the ticket you have just been given.
  const cancel = useMutation({
    mutationFn: () => cancelReservation(reservation!.ticket_code!),
    onSuccess: (result) => {
      if (result === 'unknown') return;
      setReservation((current) => (current ? { ...current, cancelled_at: new Date().toISOString() } : current));
    },
  });

  if (needsCanonicalRedirect) {
    return <Navigate to={`${canonicalPath}${location.search}`} replace />;
  }

  const label = (size: 'lg' | 'md' | 'sm') =>
    `mb-1.5 block font-semibold ${size === 'lg' ? 'text-lg' : size === 'md' ? 'text-base' : 'text-sm'}`;

  /* ------------------------------ ticket ------------------------------ */

  if (reservation) {
    const reservedShow = show;
    return (
      <div className="min-h-screen font-dmsans" style={{ background: v3colors.deep }}>
        <SEO
          title="You're in | Malev & Friends"
          description="Your free spot at Malev & Friends is reserved."
          noindex
        />
        <div className="mx-auto max-w-4xl px-4 pb-36 pt-10 sm:px-6 sm:pt-14">
          <div
            className="mb-6 flex items-start gap-4 rounded-3xl p-5 sm:p-6"
            style={{ background: v3colors.white }}
            role="status"
            data-testid="reserve-success"
          >
            <span
              aria-hidden
              className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-2xl font-bold"
              style={{ background: v3colors.royal, color: v3colors.white }}
            >
              ✓
            </span>
            <div>
              <h1 className="m-0" style={{ ...V3_DISPLAY_STYLE, fontSize: 34, color: v3colors.deep }}>
                You're in.
              </h1>
              <p className="m-0 mt-1 text-lg" style={{ color: v3colors.royal }}>
                Your spot
                {reservedShow ? ` for ${formatShowDate(reservedShow.show_date)}` : ''} is saved
                {reservation.party_size > 1 ? ` for ${reservation.party_size} people` : ''}. Show this ticket at the door.
              </p>
            </div>
          </div>

          <div data-testid="show-ticket">
            <ShowTicket
              data={ticketDataFrom(reservation, reservedShow ?? null, showNumber)}
              pageBackground={v3colors.deep}
            />
          </div>

          {reservedShow ? (
            <TicketActions
              data={ticketDataFrom(reservation, reservedShow, showNumber)}
              show={reservedShow}
              ticketUrl={ticketLink}
              onCancel={reservation.ticket_code ? () => cancel.mutate() : undefined}
              cancelling={cancel.isPending}
              cancelled={Boolean(reservation.cancelled_at)}
            />
          ) : null}

          {reservation.cancelled_at ? (
            <p className="mt-5 text-base font-semibold" style={{ color: v3colors.white }} data-testid="ticket-cancelled">
              Cancelled. Your spot is free for somebody else.
            </p>
          ) : null}

          <div className="mt-6 flex flex-col gap-2">
            <p className="m-0 text-sm" style={{ color: 'rgba(255,255,255,0.8)' }} data-testid="ticket-link">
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

  const nothingOnSale = !isLoading && allShows.length === 0;

  return (
    <div className="min-h-screen font-dmsans" style={{ background: v3colors.white }}>
      <SEO
        title={isStorytime ? 'StoryTime | Malev & Friends' : 'Malev & Friends | Reserve a free spot'}
        description="Reserve a free spot at Malev & Friends, a stand-up comedy show in Brooklyn every Saturday. No ticket fee."
        noindex={isStorytime}
      />

      {/* The blue band: who, where and the night picked below. */}
      <div style={{ background: v3colors.deep }}>
        <div className="mx-auto max-w-2xl px-6 pb-8 pt-12">
          <QLogo />
          {isStorytime ? (
            <p className="m-0 mt-6 text-sm font-bold uppercase tracking-widest" style={{ color: v3colors.sky }}>
              Saw us on StoryTime
            </p>
          ) : null}
          <h1
            className={`mb-3 ${isStorytime ? 'mt-2' : 'mt-7'}`}
            style={{ ...V3_DISPLAY_STYLE, fontSize: 52, lineHeight: 1, color: v3colors.white }}
          >
            Malev &amp; Friends
          </h1>
          <p className="m-0 text-lg" style={{ color: 'rgba(255,255,255,0.85)' }}>
            Stand-up in Brooklyn, every Saturday. Reserving is free and takes one minute.
          </p>

          {todayInNewYork() <= SPECIAL_SHOW.date ? (
            <div className="mt-7 rounded-3xl p-6" style={{ background: v3colors.white }} data-testid="special-show">
              <p className="m-0 text-sm font-bold" style={{ color: v3colors.royal }}>
                {SPECIAL_SHOW.when}
              </p>
              <h2 className="m-0 mt-2" style={{ ...V3_DISPLAY_STYLE, fontSize: 28, lineHeight: 1.1, color: v3colors.deep }}>
                {SPECIAL_SHOW.title}
              </h2>
              <p className="m-0 mt-2 text-base" style={{ color: v3colors.deep }}>
                {SPECIAL_SHOW.where}. {SPECIAL_SHOW.price}.
              </p>
              <a
                href={SPECIAL_SHOW.ticketUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="mt-4 inline-flex h-12 items-center rounded-full px-6 text-base font-bold no-underline"
                style={{ background: v3colors.royal, color: v3colors.white }}
              >
                Get tickets · $15
              </a>
            </div>
          ) : null}

          <div className="mt-7 rounded-3xl p-6" style={{ background: v3colors.royal }}>
            {isLoading ? (
              <p className="m-0 text-lg" style={{ color: 'rgba(255,255,255,0.8)' }}>
                Loading the next dates…
              </p>
            ) : show ? (
              <>
                <ShowDetails show={show} />
                {/* What the host wrote. This is where an edited description
                    actually reaches a guest. */}
                {show.description ? (
                  <p className="mb-0 mt-4 text-[15px] leading-relaxed" style={{ color: 'rgba(255,255,255,0.85)' }}>
                    {show.description}
                  </p>
                ) : null}
              </>
            ) : (
              <div>
                <h2 className="m-0 mb-2" style={{ ...V3_DISPLAY_STYLE, fontSize: 26, color: v3colors.white }}>
                  Next show date coming soon
                </h2>
                <p className="m-0 text-base" style={{ color: 'rgba(255,255,255,0.8)' }}>
                  Leave your email and we will tell you the moment it is booked.
                </p>

                {waitlist.isSuccess ? (
                  <p className="m-0 mt-4 text-lg font-semibold" style={{ color: v3colors.white }} role="status">
                    ✓ Got it. We will be in touch.
                  </p>
                ) : (
                  <form
                    className="mf-form mt-4 flex flex-col gap-3 sm:flex-row"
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
                      className="mf-field h-14 w-full rounded-2xl px-5 text-lg sm:flex-1"
                    />
                    <button
                      type="submit"
                      disabled={waitlist.isPending}
                      className="h-14 rounded-full px-7 text-lg font-bold"
                      style={{ background: v3colors.white, color: v3colors.royal }}
                    >
                      {waitlist.isPending ? 'Saving…' : 'Keep me posted'}
                    </button>
                  </form>
                )}
              </div>
            )}
          </div>
        </div>
      </div>

      <div className="mx-auto max-w-2xl px-6 pb-36 pt-10">
        {upcomingError ? (
          <ErrorBox message="We could not load the show dates. Refresh the page to try again." />
        ) : null}

        <MalevSpotSignup />

        {nothingOnSale ? null : (
          <form
            className="mf-form"
            onSubmit={(event) => {
              event.preventDefault();
              reserve.mutate();
            }}
          >
            <h2 className="m-0 mb-6 text-center" style={{ ...V3_DISPLAY_STYLE, fontSize: 32, color: v3colors.deep }}>
              Reserve your spot
            </h2>

            {/* Row 1, the widest: which Saturday. */}
            <fieldset className="m-0 mb-6 border-0 p-0">
              <legend className={label('lg')} style={{ color: v3colors.deep }}>
                Pick your Saturday
              </legend>
              <div className="grid grid-cols-3 gap-2 sm:grid-cols-6" data-testid="date-picker">
                {dateOptions.map(({ date, show: option }) => {
                  const selected = Boolean(option && show && option.id === show.id);
                  const [, , day] = date.split('-').map(Number);
                  const parts = shortShowDate(date).split(' ');
                  return (
                    <button
                      key={date}
                      type="button"
                      disabled={!option}
                      aria-pressed={selected}
                      onClick={() => option && setPickedShowId(option.id)}
                      className="flex flex-col items-center justify-center rounded-2xl px-1 py-3 transition-colors"
                      style={{
                        background: selected ? v3colors.royal : v3colors.white,
                        color: selected ? v3colors.white : option ? v3colors.deep : v3colors.borderDashed,
                        border: `2px ${option ? 'solid' : 'dashed'} ${selected ? v3colors.royal : v3colors.borderDashed}`,
                        cursor: option ? 'pointer' : 'not-allowed',
                      }}
                      title={option ? formatShowDate(date) : 'Not on sale yet'}
                    >
                      <span className="text-xs font-semibold uppercase tracking-wide">{parts[0]}</span>
                      <span className="text-2xl font-extrabold leading-tight">{day}</span>
                      <span className="text-xs font-semibold">{option ? parts[1] : 'Soon'}</span>
                    </button>
                  );
                })}
              </div>
              <p className="m-0 mt-2 text-sm" style={{ color: v3colors.busy }}>
                Dashed dates are not on sale yet.
              </p>
            </fieldset>

            {/* Then the pyramid narrows, row by row. */}
            <div className="flex flex-col items-center gap-5">
              <div className="w-full">
                <label htmlFor="res-name" className={label('lg')} style={{ color: v3colors.deep }}>
                  Full name
                </label>
                <input
                  id="res-name"
                  required
                  autoComplete="name"
                  value={name}
                  onChange={(event) => setName(event.target.value)}
                  className="mf-field h-16 w-full rounded-2xl px-5 text-xl"
                />
              </div>

              <div className="w-full sm:w-[90%]">
                <label htmlFor="res-email" className={label('md')} style={{ color: v3colors.deep }}>
                  Email
                </label>
                <input
                  id="res-email"
                  type="email"
                  required
                  autoComplete="email"
                  value={email}
                  onChange={(event) => setEmail(event.target.value)}
                  className="mf-field h-14 w-full rounded-2xl px-5 text-lg"
                />
              </div>

              <div className="w-full sm:w-[78%]">
                <label htmlFor="res-instagram" className={label('sm')} style={{ color: v3colors.deep }}>
                  Instagram handle <span style={{ color: v3colors.busy }}>(optional)</span>
                </label>
                <input
                  id="res-instagram"
                  value={instagram}
                  onChange={(event) => setInstagram(event.target.value)}
                  placeholder="@yourhandle"
                  className="mf-field h-12 w-full rounded-xl px-4 text-base"
                />
              </div>

              <div className="grid w-full gap-3 sm:w-[64%] sm:grid-cols-2">
                <div>
                  <label htmlFor="res-party" className={label('sm')} style={{ color: v3colors.deep }}>
                    Party size
                  </label>
                  <select
                    id="res-party"
                    value={partySize}
                    onChange={(event) => setPartySize(Number(event.target.value))}
                    className="mf-field h-11 w-full rounded-xl px-3 text-sm"
                  >
                    {PARTY_SIZES.map((size) => (
                      <option key={size} value={size}>
                        {size === 1 ? 'Just me' : `${size} people`}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label htmlFor="res-promo" className={label('sm')} style={{ color: v3colors.deep }}>
                    Promo code
                  </label>
                  <input
                    id="res-promo"
                    value={promoCode}
                    onChange={(event) => setPromoCode(event.target.value)}
                    placeholder="Optional"
                    className="mf-field h-11 w-full rounded-xl px-3 text-sm uppercase"
                  />
                </div>
              </div>

              {/* LaughPass says something different to a member, a signed-in
                  non-member and a signed-out visitor. The server checks
                  membership again either way. */}
              <div
                className="w-full rounded-xl px-4 py-2.5 text-center text-sm sm:w-[52%]"
                style={{ background: v3colors.surfaceBlue, color: v3colors.royal }}
              >
                {isMember ? (
                  <label className="flex cursor-pointer items-center justify-center gap-2">
                    <input
                      type="checkbox"
                      checked={useLaughpass}
                      onChange={(event) => setUseLaughpass(event.target.checked)}
                      className="h-4 w-4"
                      style={{ accentColor: v3colors.royal }}
                    />
                    <span className="font-semibold">Claim with LaughPass</span>
                  </label>
                ) : user ? (
                  <>
                    LaughPass members get in on their pass.{' '}
                    {/* LaughPass is sold on showtn.com, a different site. */}
                    <a
                      href="https://showtn.com"
                      target="_blank"
                      rel="noopener noreferrer"
                      className="font-semibold underline"
                    >
                      Get LaughPass
                    </a>
                  </>
                ) : (
                  <Link
                    to={`/auth/sign-in?next=${encodeURIComponent(location.pathname + location.search)}`}
                    className="font-semibold underline"
                  >
                    Sign in to use LaughPass
                  </Link>
                )}
              </div>

              {/* The error sits right above the button, where the eye already is. */}
              {error ? (
                <div className="w-full">
                  <ErrorBox message={error} />
                </div>
              ) : null}

              <button
                type="submit"
                disabled={reserve.isPending || !show}
                className="flex h-14 w-full items-center justify-center rounded-full text-lg font-bold sm:w-[44%]"
                style={{
                  background: reserve.isPending || !show ? v3colors.busy : v3colors.royal,
                  color: v3colors.white,
                }}
              >
                {reserve.isPending ? 'Reserving…' : 'Reserve my spot'}
              </button>

              <p className="m-0 text-center text-xs" style={{ color: v3colors.busy }}>
                Free. No card needed.
              </p>
            </div>
          </form>
        )}

        {nothingOnSale && error ? <ErrorBox message={error} /> : null}
      </div>
    </div>
  );
}

/** A failed save, in blue and white: a white box with a heavy blue edge. */
function ErrorBox({ message }: { message: string }) {
  return (
    <div
      className="flex items-start gap-3 rounded-2xl p-4"
      style={{ background: v3colors.white, border: `3px solid ${v3colors.royal}` }}
      role="alert"
      data-testid="reserve-error"
    >
      <span
        aria-hidden
        className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-base font-extrabold"
        style={{ background: v3colors.royal, color: v3colors.white }}
      >
        !
      </span>
      <div>
        <p className="m-0 text-base font-bold" style={{ color: v3colors.deep }}>
          That did not save.
        </p>
        <p className="m-0 mt-0.5 text-sm" style={{ color: v3colors.royal }}>
          {message}
        </p>
      </div>
    </div>
  );
}
