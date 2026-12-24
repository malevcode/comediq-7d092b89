import { useSearchParams } from 'react-router-dom';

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
 * Shown as $40 / $65 plus a 10% processing fee (Stripe + venue). Checkout
 * charges $44 / $71.50: the fee is built into each Stripe price, not a separate
 * line, so it scales with the quantity.
 * The 2 free months of Audience Premium bonus is only shown after checkout,
 * in the "you're in" box, never before (Adam's call).
 */
const CHECKOUT_BASE = `${
  import.meta.env.VITE_SUPABASE_URL || 'https://wwqoztrqprqksdubjwgj.supabase.co'
}/functions/v1/nye-checkout`;

const NYE_SHOW = {
  title: "Neuberger, Malev & Friends Comedy Show",
  when: "New Year's Eve, Thursday, Dec 31, 2026",
  where: 'The Grisly Pear Midtown, 243 W 54th St',
  mapUrl: 'https://maps.google.com/?q=Grisly+Pear+Midtown+243+W+54th+St+New+York',
  flyer: '/events/nye-2026.jpg',
  tickets: [
    {
      label: 'General admission',
      price: '$40',
      fine: '+ $4 fee',
      url: `${CHECKOUT_BASE}?tier=ga`,
    },
    {
      label: 'Ticket + meet & greet',
      price: '$65',
      fine: '+ $6.50 fee',
      url: `${CHECKOUT_BASE}?tier=mg`,
    },
  ],
};

export default function NYE() {
  const [params] = useSearchParams();
  const paid = params.get('paid');

  return (
    <div className="mx-auto max-w-xl px-5 pb-16 pt-8 font-dmsans">
      <SEO
        title="NYE Comedy Show: Neuberger, Malev & Friends | Comediq"
        description="New Year's Eve stand-up with Dovi Neuberger, Adam Malev and friends at the Grisly Pear Midtown. Tickets from $40."
      />

      <img
        src={NYE_SHOW.flyer}
        alt="New Year's Eve: Neuberger, Malev & Friends Comedy Show, 12/31/26 at the Grisly Pear Midtown"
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
          <p className="mt-4 text-lg font-bold" style={{ color: v3colors.white }}>
            Bonus: 2 free months of Comediq Audience Premium
          </p>
          <p className="mt-1 text-base" style={{ color: '#DCE3F2' }}>
            Free tickets to independently produced comedy shows all over NYC. We'll email you how
            to turn it on.
          </p>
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
        Dovi Neuberger, Adam Malev &amp; friends ring in the new year.
      </p>

      <div className="mt-6 flex flex-col gap-3">
        {NYE_SHOW.tickets.map((ticket) => (
          <a
            key={ticket.url}
            href={ticket.url}
            className="flex h-16 items-center justify-between gap-3 whitespace-nowrap rounded-full px-6 text-lg font-bold"
            style={{ background: v3colors.white, color: v3colors.royal }}
          >
            <span>{ticket.label}</span>
            <span className="text-right leading-tight">
              {ticket.price}
              <span className="block text-xs font-semibold opacity-70">{ticket.fine}</span>
            </span>
          </a>
        ))}
      </div>
      <p className="mt-3 text-sm" style={{ color: '#AEB9D6' }}>
        A 10% processing fee (Stripe + venue) is added at checkout. Your name goes on the list at the door.
      </p>
    </div>
  );
}
