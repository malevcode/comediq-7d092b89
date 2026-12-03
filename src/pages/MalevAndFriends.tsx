import { useState } from 'react';
import { Navigate, useLocation } from 'react-router-dom';
import { useMutation, useQuery } from '@tanstack/react-query';

import SEO from '@/components/SEO';
import { v3colors, V3_DISPLAY_STYLE } from '@/theme/v3';
import {
  buildShowIcs,
  fetchNextMalevShow,
  formatShowDate,
  formatShowTime,
  formatStoryDue,
  joinShowWaitlist,
  MALEV_IG_HANDLE,
  reserveShowSpot,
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
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [instagram, setInstagram] = useState('');
  const [partySize, setPartySize] = useState(1);
  const [promoCode, setPromoCode] = useState('');
  const [waitlistEmail, setWaitlistEmail] = useState('');
  const [reservation, setReservation] = useState<ShowReservation | null>(null);
  const [error, setError] = useState<string | null>(null);

  const { data: show, isLoading } = useQuery({
    queryKey: ['malevNextShow'],
    queryFn: fetchNextMalevShow,
  });

  const reserve = useMutation({
    mutationFn: () => {
      if (!show) throw new Error('There is no show on sale right now.');
      return reserveShowSpot({
        showId: show.id,
        name,
        email,
        instagramHandle: instagram,
        partySize,
        promoCode,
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

  // React Router matches paths case-insensitively, so /malevandfriends lands
  // here too. Send it to the one spelling so links and SEO agree. This sits
  // after every hook on purpose: an early return above them would change the
  // hook order between renders.
  const needsCanonicalRedirect = location.pathname !== CANONICAL_PATH;

  const downloadIcs = () => {
    if (!show) return;
    const blob = new Blob([buildShowIcs(show)], { type: 'text/calendar;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = 'malev-and-friends.ics';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  const fieldBase = 'w-full rounded-2xl bg-white outline-none transition-shadow focus:shadow-[0_0_0_3px_rgba(143,194,245,0.6)]';
  const fieldBorder = { border: `1px solid ${v3colors.borderField}`, color: v3colors.ink };

  if (needsCanonicalRedirect) {
    return <Navigate to={CANONICAL_PATH} replace />;
  }

  /* --------------------------- confirmation --------------------------- */

  if (reservation) {
    return (
      <div className="min-h-screen font-dmsans" style={{ background: v3colors.cream }}>
        <SEO
          title="You're in | Malev & Friends"
          description="Your free spot at Malev & Friends is reserved."
          noindex
        />
        <div className="mx-auto max-w-2xl px-6 py-14">
          <QLogo />
          <h1 className="mb-4 mt-7" style={{ ...V3_DISPLAY_STYLE, fontSize: 52, color: v3colors.royal }}>
            You're in.
          </h1>
          <p className="m-0 text-lg" style={{ color: v3colors.bodyInk }}>
            {reservation.name
              ? `${reservation.name.split(' ')[0]}, your spot is reserved`
              : 'Your spot is reserved'}
            {reservation.party_size > 1 ? ` for ${reservation.party_size} people.` : '.'} Your name is on
            the list at the door.
          </p>

          {show ? (
            <div
              className="mt-7 rounded-3xl p-6"
              style={{ background: v3colors.white, border: `1px solid ${v3colors.border}` }}
            >
              <h2 className="m-0 mb-4" style={{ ...V3_DISPLAY_STYLE, fontSize: 26, color: v3colors.ink }}>
                {show.title}
              </h2>
              <ShowDetails show={show} />
              <button
                type="button"
                onClick={downloadIcs}
                className="mt-5 inline-flex h-12 items-center rounded-full px-6 text-base font-bold"
                style={{ border: `2px solid ${v3colors.royal}`, color: v3colors.royal }}
              >
                Add to calendar
              </button>
            </div>
          ) : null}

          {reservation.source === 'storytime' && reservation.story_due_at ? (
            <div
              className="mt-5 rounded-3xl p-6"
              style={{ background: v3colors.royal, color: v3colors.white }}
            >
              <h2 className="m-0 mb-2" style={{ ...V3_DISPLAY_STYLE, fontSize: 22, color: v3colors.white }}>
                Your StoryTime part
              </h2>
              <p className="m-0 text-lg" style={{ color: v3colors.white }}>
                Post your StoryTime story by {formatStoryDue(reservation.story_due_at)} at 11:59pm. Tag{' '}
                <span style={{ color: v3colors.sky }}>@{MALEV_IG_HANDLE}</span>.
              </p>
            </div>
          ) : null}

          <a
            href={CANONICAL_PATH}
            className="mt-7 inline-block text-base font-semibold underline underline-offset-2"
            style={{ color: v3colors.royal }}
          >
            Reserve another spot
          </a>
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
            <ShowDetails show={show} tone="onDeep" />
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
