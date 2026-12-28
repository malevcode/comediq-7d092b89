import { useState, type ReactNode } from 'react';
import { useSearchParams } from 'react-router-dom';

import NyeCheckoutPopup from '@/components/NyeCheckoutPopup';
import NyePremiumOptIn from '@/components/NyePremiumOptIn';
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

/**
 * On-site checkout (a pop-up instead of Stripe's page). While false, only
 * /NYE?onsite=1 uses it, so it can be tested without touching live sales.
 */
const ONSITE_CHECKOUT_LIVE = false;

const CHECKOUT_BASE = `${
  import.meta.env.VITE_SUPABASE_URL || 'https://wwqoztrqprqksdubjwgj.supabase.co'
}/functions/v1/nye-checkout`;

const NYE_SHOW = {
  title: "Neuburger, Malev, & Friends Comedy Show",
  when: "New Year's Eve, Thursday, Dec 31, 2026",
  where: 'The Grisly Pear Midtown, 243 W 54th St',
  mapUrl: 'https://maps.google.com/?q=Grisly+Pear+Midtown+243+W+54th+St+New+York',
  flyer: '/events/nye-2026-poster-v2.jpg',
  facts: [
    ['Doors open', '6:30 PM'],
    ['Show starts', '7:00 PM'],
    ['Show ends', '8:30 PM'],
    ['Minimum', '2 drinks or items per person'],
    ['Ages', '21+'],
  ],
  comics: [
    {
      name: 'Dovi Neuburger',
      handle: 'dovineuburger',
      bio: 'New York stand-up with jokes about Orthodox Jewish life, dating and family. Has opened for Elon Gold in theaters.',
    },
    {
      name: 'Adam Malev',
      handle: 'adammalev',
      bio: 'New York stand-up, host of the weekly Malev & Friends show in Brooklyn, and founder of Comediq.',
    },
  ],
  tickets: [
    {
      tier: 'ga',
      label: 'General admission',
      price: '$40',
      url: `${CHECKOUT_BASE}?tier=ga`,
    },
    {
      tier: 'mg',
      label: 'Ticket + meet & greet',
      price: '$65',
      url: `${CHECKOUT_BASE}?tier=mg`,
    },
  ],
};

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="mt-10 text-base leading-relaxed" style={{ color: '#DCE3F2' }}>
      <h2 className="mb-3 text-2xl font-bold" style={{ color: v3colors.white }}>
        {title}
      </h2>
      {children}
    </section>
  );
}

function InstagramName({ name, handle }: { name: string; handle: string }) {
  return (
    <a
      href={`https://instagram.com/${handle}`}
      target="_blank"
      rel="noreferrer"
      className="font-bold underline"
      style={{ color: v3colors.white }}
    >
      {name} (@{handle})
    </a>
  );
}

export default function NYE() {
  const [params, setParams] = useSearchParams();
  const paid = params.get('paid');
  const sessionId = params.get('session_id');
  const onsite = ONSITE_CHECKOUT_LIVE || params.get('onsite') === '1';
  const [buying, setBuying] = useState<(typeof NYE_SHOW.tickets)[number] | null>(null);

  // Shown twice: under the title and again at the bottom of the page.
  const ticketButtons = (
    <div className="mt-6 flex flex-col gap-3">
      {NYE_SHOW.tickets.map((ticket) => (
        <a
          key={ticket.url}
          href={ticket.url}
          onClick={(e) => {
            // Off, or opening in a new tab: let the plain link work.
            if (!onsite || e.metaKey || e.ctrlKey || e.shiftKey) return;
            e.preventDefault();
            setBuying(ticket);
          }}
          className="flex h-16 items-center justify-between gap-3 whitespace-nowrap rounded-full px-6 text-lg font-bold"
          style={{ background: v3colors.white, color: v3colors.royal }}
        >
          <span>{ticket.label}</span>
          <span>{ticket.price}</span>
        </a>
      ))}
    </div>
  );

  return (
    <div className="mx-auto max-w-xl px-5 pb-16 pt-8 font-dmsans">
      <SEO
        title="NYE Comedy Show: Neuburger, Malev, & Friends | Comediq"
        description="New Year's Eve stand-up with Dovi Neuburger, Adam Malev, & friends at the Grisly Pear Midtown. Tickets from $40."
        image="https://comediq.com/events/nye-2026-poster-v2.jpg"
      />

      <img
        src={NYE_SHOW.flyer}
        alt="New Year's Eve: Neuburger, Malev, & Friends Comedy Show, 12/31/26 at the Grisly Pear Midtown"
        width={1080}
        height={1350}
        className="w-full rounded-3xl"
      />

      {paid && (
        <div
          className="mt-6 rounded-3xl p-5"
          role="status"
          style={{ background: 'rgba(143,194,245,.12)', border: `1px solid ${v3colors.sky}` }}
        >
          <p className="text-2xl font-bold" style={{ color: v3colors.white }}>
            You're on the list!
          </p>
          <p className="mt-1.5 text-base" style={{ color: '#DCE3F2' }}>
            {paid === 'mg' ? 'Show + meet & greet. ' : ''}Give your name at the door on New Year's Eve.
            Your receipt is in your email.
          </p>
          {sessionId && <NyePremiumOptIn sessionId={sessionId} />}

          <div className="mt-6 border-t pt-4" style={{ borderColor: 'rgba(255,255,255,.15)' }}>
            <p className="text-lg font-bold" style={{ color: v3colors.white }}>
              Get the Comediq app
            </p>
            <p className="mt-1 text-base" style={{ color: '#DCE3F2' }}>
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

      <h1 className="mt-6 text-3xl font-bold" style={{ color: v3colors.white }}>
        {NYE_SHOW.title}
      </h1>
      <p className="mt-2 text-lg" style={{ color: v3colors.sky }}>
        {NYE_SHOW.when}
      </p>
      <a
        href={NYE_SHOW.mapUrl}
        target="_blank"
        rel="noreferrer"
        className="mt-1 block text-base underline"
        style={{ color: '#DCE3F2' }}
      >
        {NYE_SHOW.where}
      </a>
      <p className="mt-3 text-base" style={{ color: '#DCE3F2' }}>
        Spend the last night of 2026 laughing steps from Times Square, then walk out with time to spare
        before the ball drops. Two young Jewish comedians,{' '}
        <InstagramName name="Dovi Neuburger" handle={NYE_SHOW.comics[0].handle} /> and{' '}
        <InstagramName name="Adam Malev" handle={NYE_SHOW.comics[1].handle} />, bring their best material of the
        year, plus special guest comedians from Dovi's Comedy Jewniverse. It's a real comedy club: small room, big night. Grab
        your seats early.
      </p>

      <p className="mt-4 text-base" style={{ color: '#DCE3F2' }}>
        <span className="font-bold" style={{ color: v3colors.white }}>
          Meet &amp; greet:
        </span>{' '}
        a professional photographer will be there, so meet &amp; greet ticket holders can get pictures
        with Dovi and Adam after the show!
      </p>

      {ticketButtons}
      <p className="mt-3 text-sm" style={{ color: '#AEB9D6' }}>
        Your name goes on the list at the door.
      </p>

      <Section title="Good to know">
        <dl className="divide-y divide-white/15">
          {NYE_SHOW.facts.map(([label, value]) => (
            <div key={label} className="flex justify-between gap-6 py-2.5">
              <dt>{label}</dt>
              <dd className="text-right font-bold" style={{ color: v3colors.white }}>
                {value}
              </dd>
            </div>
          ))}
        </dl>
        <p className="mt-2">Laugh first, then you still have hours to go before midnight.</p>
      </Section>

      <Section title="Who's on stage">
        {NYE_SHOW.comics.map((comic) => (
          <div key={comic.handle} className="mb-5">
            <h3 className="text-lg font-bold" style={{ color: v3colors.white }}>
              {comic.name}
            </h3>
            <p className="mt-1">{comic.bio}</p>
            <a
              href={`https://www.instagram.com/${comic.handle}/`}
              target="_blank"
              rel="noreferrer"
              className="inline-block py-2 font-bold underline"
              style={{ color: v3colors.sky }}
            >
              @{comic.handle} on Instagram
            </a>
          </div>
        ))}
        <h3 className="text-lg font-bold" style={{ color: v3colors.white }}>
          &amp; friends
        </h3>
        <p className="mt-1">Special guest comedians from Dovi's Comedy Jewniverse.</p>
      </Section>

      <Section title="Getting there on New Year's Eve">
        <p>
          <b style={{ color: v3colors.white }}>Take the train.</b> The club is on 54th St between
          Broadway and 8th Ave. Closest stops: 50 St (C, E), 7 Av (B, D, E), 57 St-7 Av (N, Q, R, W)
          and 59 St-Columbus Circle (A, B, C, D, 1).
        </p>
        <p className="mt-3">
          <b style={{ color: v3colors.white }}>Driving?</b> Don't count on parking near the club. In
          past years the city closed streets from about 34th to 59th St between 6th and 8th Ave, and
          garages inside that area stopped taking cars at 11 AM. Book a garage well outside it, like
          the Upper West Side, and take the train or walk from there. Cars left on closed streets get
          towed.
        </p>
        <p className="mt-3">
          <b style={{ color: v3colors.white }}>Leave extra time.</b> Come from the 8th Ave side and
          keep your ticket receipt on your phone, in case police ask where you're headed. Check{' '}
          <a
            href="https://www.nyc.gov"
            target="_blank"
            rel="noreferrer"
            className="underline"
            style={{ color: v3colors.sky }}
          >
            nyc.gov
          </a>{' '}
          that day for this year's closures.
        </p>
      </Section>

      <div className="mt-10">{ticketButtons}</div>

      {buying && (
        <NyeCheckoutPopup
          tier={buying.tier}
          fallbackUrl={buying.url}
          onClose={() => setBuying(null)}
          onPaid={(paidSession) => {
            // Same address Stripe's page returns to, so the box below the flyer
            // and the Premium opt-in work the same either way.
            setBuying(null);
            setParams({ paid: buying.tier, session_id: paidSession });
            window.scrollTo(0, 0);
          }}
        />
      )}
    </div>
  );
}
