import SEO from '@/components/SEO';
import { v3colors } from '@/theme/v3';

/**
 * New Year's Eve show page, served at /NYE (React Router matches any casing,
 * so /nye works too). The flyer says "Get tickets at Comediq.com/NYE".
 *
 * Tickets are Stripe Payment Links, so nothing is stored here. They currently
 * live on the NiceStrangers Stripe account (same LLC) because that is the only
 * account the Stripe connector can reach. To move them to Comediq's own Stripe,
 * make two new links there and swap the two URLs below.
 *
 * Shown as $40 / $65 plus a 10% processing fee (Stripe + venue). Checkout
 * charges $44 / $71.50: the fee is built into each Stripe price, not a separate
 * line, so it scales with the quantity.
 * The 2 free months of Audience Premium bonus is only mentioned on Stripe's
 * confirmation screen after checkout, not on this page (Adam's call).
 */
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
      url: 'https://buy.stripe.com/cNieVcgue8bf59Lf6ggbm09',
    },
    {
      label: 'Ticket + meet & greet',
      price: '$65',
      fine: '+ $6.50 fee',
      url: 'https://buy.stripe.com/14AcN4fqaezD45H4rCgbm0a',
    },
  ],
};

export default function NYE() {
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
