import { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';

import NyeCheckout from '@/components/NyeCheckout';
import NyePremiumOptIn from '@/components/NyePremiumOptIn';
import { useLightPage } from '@/hooks/useLightPage';
import SEO from '@/components/SEO';
import { v3colors } from '@/theme/v3';

/**
 * New Year's Eve show page, served at /NYE (React Router matches any casing,
 * so /nye works too). The flyer says "Get tickets at Comediq.com/NYE".
 *
 * Tickets go through Comediq's own Stripe account. Each button links to the
 * `nye-checkout` edge function (supabase/functions/nye-checkout), which opens a
 * Stripe Checkout with Comediq's STRIPE_SECRET_KEY and sends the buyer there.
 * After paying, Stripe sends them back to /NYE?paid=ga (or mg), which shows the
 * "you're in" box below. Nothing is stored here: Stripe is the ticket list.
 *
 * The page shows only $40 / $65. The 10% processing fee (Stripe + venue) is
 * shown for the first time at checkout, where it is $44 / $71.50 (Adam's call).
 * The 2 free months of Audience Premium bonus is only shown after checkout,
 * in the "you're in" box, never before (Adam's call). It is a 1-click opt-in
 * (src/components/NyePremiumOptIn.tsx) that starts a 60 day trial on the card
 * they just used, then bills $20 / $30 / $40 / $50 a month by plan.
 */
/** Public TestFlight link for the Comediq iPhone beta. The button hides while empty. */
const APP_TEST_LINK = '';

const CHECKOUT_BASE = `${
  import.meta.env.VITE_SUPABASE_URL || 'https://wwqoztrqprqksdubjwgj.supabase.co'
}/functions/v1/nye-checkout`;

/**
 * Stripe publishable key (pk_live_...) for Comediq's account. It is public by
 * design. While empty, the buttons open Stripe's own page, as before.
 */
const STRIPE_PUBLISHABLE_KEY: string = '';

const NYE_SHOW = {
  title: "Neuburger, Malev, & Friends Comedy Show",
  when: "New Year's Eve, Thursday, Dec 31, 2026",
  where: 'The Grisly Pear Midtown, 243 W 54th St',
  mapUrl: 'https://maps.google.com/?q=Grisly+Pear+Midtown+243+W+54th+St+New+York',
  flyer: '/events/nye-2026-poster-v3.jpg',
  /** Instagram handles without the @. A blank one shows the name with no link. */
  adamInstagram: 'adammalev',
  doviInstagram: 'dovineuburger',
  details: [
    'Doors 6:30 PM',
    'Show 7:00 PM to 8:30 PM at the Grisly Pear MIDTOWN',
    '21+ only',
    '2 drink/item minimum per guest',
    'Arrive 15 minutes early or you may lose your seats with no refund',
    'No refunds or exchanges',
    'The show goes on in bad weather unless it is dangerous',
    'Lineup subject to change',
  ],
  /** Dec 30, 2026: the night's lineup, shown to everyone on this page. */
  lineup: [
    { role: 'Host', name: 'Ari Shield', instagram: '' },
    { role: 'Comedian', name: 'Liz Glazer', instagram: 'lizglazer' },
    { role: 'Comedian', name: 'Ami Kozak', instagram: 'amikozak_official' },
    { role: 'Comedian', name: 'Eitan Levine', instagram: 'eitanthegoalie' },
    { role: 'Comedian', name: 'Adam Malev', instagram: 'adammalev' },
    { role: 'Comedian', name: 'Dovi Neuburger', instagram: 'dovineuburger' },
  ],
  tickets: [
    {
      label: 'General admission',
      price: '$40.00',
      url: `${CHECKOUT_BASE}?tier=ga`,
    },
    {
      label: 'Ticket + meet & greet',
      price: '$65.00',
      url: `${CHECKOUT_BASE}?tier=mg`,
    },
  ],
};

function InstagramName({ name, handle }: { name: string; handle: string }) {
  if (!handle) return <span className="font-bold">{name}</span>;
  return (
    <a
      href={`https://instagram.com/${handle}`}
      target="_blank"
      rel="noreferrer"
      className="font-bold underline"
      style={{ color: '#0C1D3D' }}
    >
      {name} (@{handle})
    </a>
  );
}

export default function NYE() {
  const [params] = useSearchParams();
  const paid = params.get('paid');
  const sessionId = params.get('session_id');
  const [buying, setBuying] = useState<(typeof NYE_SHOW.tickets)[number] | null>(null);

  const waitlisted = params.get('waitlist') === '1';
  const [seats, setSeats] = useState<{ left: number | null; soldOut: boolean } | null>(null);

  useEffect(() => {
    fetch(`${CHECKOUT_BASE}?status=1`)
      .then((r) => (r.ok ? r.json() : null))
      .then(setSeats)
      .catch(() => setSeats(null)); // no banner if the count cannot load
  }, []);

  useLightPage();

  return (
    <div className="cq-sky-page">
    <div className="mx-auto max-w-xl px-5 pb-28 pt-8 font-dmsans">
      <SEO
        title="NYE Comedy Show: Neuburger, Malev, & Friends | Comediq"
        description="New Year's Eve stand-up with Dovi Neuburger, Adam Malev, & friends at the Grisly Pear Midtown. Tickets from $40."
        image="https://comediq.com/events/nye-2026-poster-v3.jpg"
      />

      <img
        src={NYE_SHOW.flyer}
        alt="New Year's Eve: Neuburger, Malev, & Friends Comedy Show, 12/31/26 at the Grisly Pear Midtown"
        width={1080}
        height={1350}
        className="w-full rounded-3xl"
      />

      {paid && waitlisted && (
        <div className="mt-6 rounded-3xl bg-white p-5" role="status" style={{ border: '1px solid rgba(30,72,148,.2)' }}>
          <p className="text-2xl font-bold" style={{ color: '#0C1D3D' }}>You're on the waitlist</p>
          <p className="mt-1.5 text-base" style={{ color: '#4A5878' }}>
            Your card has a hold, not a charge. We might add a 9 PM show we can fit you into. If we do, we will announce it the day of. No seat, no charge.
          </p>
        </div>
      )}

      {paid && !waitlisted && (
        <div
          className="mt-6 rounded-3xl p-5"
          role="status"
          style={{ background: 'rgba(255,255,255,.85)', border: '1px solid rgba(30,72,148,.2)' }}
        >
          <p className="text-2xl font-bold" style={{ color: '#0C1D3D' }}>
            You're on the list!
          </p>
          <p className="mt-1.5 text-base" style={{ color: '#4A5878' }}>
            {paid === 'mg' ? 'Show + meet & greet. ' : ''}Give your name at the door on New Year's Eve.
            Your receipt is in your email.
          </p>
          {sessionId && <NyePremiumOptIn sessionId={sessionId} />}

          <div className="mt-6 border-t pt-4" style={{ borderColor: 'rgba(12,29,61,.12)' }}>
            <p className="text-lg font-bold" style={{ color: '#0C1D3D' }}>
              Get the Comediq app
            </p>
            <p className="mt-1 text-base" style={{ color: '#4A5878' }}>
              Be one of our first beta testers on iPhone. Find shows on the map, use your credits, and
              keep your tickets in one place.
            </p>
            {APP_TEST_LINK && (
              <a
                href={APP_TEST_LINK}
                target="_blank"
                rel="noreferrer"
                className="mt-3 flex h-12 w-full items-center justify-center rounded-full text-base font-bold"
                style={{ background: v3colors.sky, color: '#0B1730' }}
              >
                Join the iPhone beta (TestFlight)
              </a>
            )}
          </div>
        </div>
      )}

      <h1 className="mt-6 text-3xl font-bold" style={{ color: '#0C1D3D' }}>
        {NYE_SHOW.title}
      </h1>
      <p className="mt-2 text-lg" style={{ color: '#1E4894' }}>
        {NYE_SHOW.when}
      </p>
      <a
        href={NYE_SHOW.mapUrl}
        target="_blank"
        rel="noreferrer"
        className="mt-1 block text-base underline"
        style={{ color: '#4A5878' }}
      >
        {NYE_SHOW.where}
      </a>
      <p className="mt-3 text-base" style={{ color: '#4A5878' }}>
        Spend the last night of 2026 laughing steps from Times Square, then walk out with time to spare
        before the ball drops.{' '}
        <InstagramName name="Dovi Neuburger" handle={NYE_SHOW.doviInstagram} /> and{' '}
        <InstagramName name="Adam Malev" handle={NYE_SHOW.adamInstagram} /> bring their best material of the
        year, plus special guest comedians from Dovi's Comedy Jewniverse. Small room, big night. Grab
        your seats early.
      </p>

      <ul className="mt-4 space-y-1.5 text-base" style={{ color: '#4A5878' }}>
        {NYE_SHOW.details.map((line) => (
          <li key={line}>{line}</li>
        ))}
      </ul>
      <p className="mt-4 text-base" style={{ color: '#4A5878' }}>
        <span className="font-bold" style={{ color: '#0C1D3D' }}>
          Meet &amp; greet:
        </span>{' '}
        a professional photographer will be there, so meet &amp; greet ticket holders can get pictures
        with Dovi and Adam after the show!
      </p>
      {/* The lineup, open to everyone (Dec 30, 2026). The signed-in producer
          tools stay on /s/nye. */}
      <section id="lineup" aria-labelledby="nye-lineup" className="mt-6 rounded-3xl bg-white p-5" style={{ border: '1px solid rgba(12,29,61,.12)' }}>
        <h2 id="nye-lineup" className="text-2xl font-bold" style={{ color: '#0C1D3D' }}>
          The lineup
        </h2>
        <ul className="mt-3 divide-y" style={{ borderColor: 'rgba(12,29,61,.1)' }}>
          {NYE_SHOW.lineup.map((act) => (
            <li key={act.name} className="flex items-baseline justify-between gap-3 py-2.5">
              <span className="text-lg" style={{ color: '#0C1D3D' }}>
                <InstagramName name={act.name} handle={act.instagram} />
              </span>
              <span className="text-sm" style={{ color: '#4A5878' }}>{act.role}</span>
            </li>
          ))}
        </ul>
        <p className="mt-2 text-sm" style={{ color: '#5B6680' }}>Lineup subject to change.</p>
        <a href="/playbill" className="mt-3 inline-block font-bold underline" style={{ color: '#0C1D3D' }}>
          Read the playbill: comediq.com/playbill
        </a>
      </section>

      {buying && (
        <NyeCheckout
          publishableKey={STRIPE_PUBLISHABLE_KEY}
          label={buying.label}
          url={buying.url}
          onClose={() => setBuying(null)}
        />
      )}

      {seats?.soldOut ? (
        <p className="mt-6 text-xl font-bold" style={{ color: '#0C1D3D' }}>
          Sold out. Join the waitlist: we put a hold on your card, and might add a 9 PM show.
        </p>
      ) : seats?.left != null ? (
        <p className="mt-6 text-xl font-bold" style={{ color: '#0C1D3D' }}>
          {seats.left === 10 ? '10 tickets left' : 'Fewer than 10 tickets left'}
        </p>
      ) : null}

      <div className={buying ? 'hidden' : 'mt-6 flex flex-col gap-3'}>
        {NYE_SHOW.tickets.map((ticket) => (
          <a
            key={ticket.url}
            href={ticket.url}
            onClick={(e) => {
              if (!STRIPE_PUBLISHABLE_KEY) return;
              e.preventDefault();
              setBuying(ticket);
            }}
            className="flex h-16 items-center justify-between gap-3 whitespace-nowrap rounded-full px-6 text-lg font-bold"
            style={{ background: v3colors.royal, color: '#FFFFFF' }}
          >
            <span>{seats?.soldOut ? 'Waitlist' : ticket.label}{seats?.soldOut && ticket.url.endsWith('mg') ? ' + meet & greet' : ''}</span>
            <span>{ticket.price}</span>
          </a>
        ))}
      </div>
      <p className="mt-3 text-sm" style={{ color: '#5B6680' }}>
        Your name goes on the list at the door.
      </p>
    </div>
    </div>
  );
}
