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
 * Prices include a 10% convenience fee (covers Stripe's cut). It is built into
 * each Stripe price, not a separate line, so it scales with the quantity.
 * The first $40 / $65 links with no fee are switched off in Stripe.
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
      price: '$44',
      fine: '$40 + $4 fee',
      url: 'https://buy.stripe.com/cNieVcgue8bf59Lf6ggbm09',
    },
    {
      label: 'Ticket + meet & greet',
      price: '$71.50',
      fine: '$65 + $6.50 fee',
      url: 'https://buy.stripe.com/14AcN4fqaezD45H4rCgbm0a',
    },
  ],
};

export default function NYE() {
  return (
    <div className="mx-auto max-w-xl px-5 pb-16 pt-8 font-dmsans">
      <SEO
        title="NYE Comedy Show: Neuberger, Malev & Friends | Comediq"
        description="New Year's Eve stand-up with Dovi Neuberger, Adam Malev and friends at the Grisly Pear Midtown. Tickets from $44."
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
            className="flex h-16 items-center justify-between rounded-full px-6 text-lg font-bold"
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
        Prices include a 10% convenience fee. Your name goes on the list at the door.
      </p>

      {/* Every ticket comes with this perk. It is granted by hand for now:
          see documentation.md, 2026-12-24 "NYE premium perk". */}
      <div
        className="mt-6 rounded-3xl p-5"
        style={{ background: 'rgba(143,194,245,.12)', border: `1px solid ${v3colors.sky}` }}
      >
        <p className="text-lg font-bold" style={{ color: v3colors.white }}>
          Bonus: 2 free months of Comediq Audience Premium
        </p>
        <p className="mt-1.5 text-base" style={{ color: '#DCE3F2' }}>
          Every ticket comes with it. Claim free tickets to independently produced comedy shows
          like this one, all over NYC. We'll email you how to turn it on.
        </p>
      </div>
    </div>
  );
}
