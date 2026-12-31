import Stripe from 'npm:stripe@17.7.0'

/**
 * NYE ticket checkout on Comediq's own Stripe account.
 *
 * GET /functions/v1/nye-checkout?tier=ga   -> General admission
 * GET /functions/v1/nye-checkout?tier=mg   -> Ticket + meet & greet
 *
 * Add &embed=1 to get { clientSecret } back instead, so /NYE can show the same
 * checkout inside the page. Same price, fields and receipt either way.
 *
 * Opens a Stripe Checkout Session with the STRIPE_SECRET_KEY the rest of the
 * Comediq checkout already uses, then sends the buyer straight to it (303).
 * The /NYE buttons are plain links to this function, so no page code is
 * involved. Nothing is written to the database: Stripe is the ticket list.
 *
 * Prices are $40 / $65 plus a 10% processing fee (Stripe + venue), charged as
 * one line so the fee scales with quantity.
 */

const stripe = new Stripe(Deno.env.get('STRIPE_SECRET_KEY') ?? '', { apiVersion: '2024-06-20' })
const siteUrl = Deno.env.get('SITE_URL') ?? 'https://comediq.com'

const EVENT = 'nye-2026-grisly-pear'
const WHERE = 'New Year\'s Eve, Thu 12/31/26, 7 PM (arrive by 6:45) at the Grisly Pear Midtown, 243 W 54th St. 21+, 2 drink/item minimum per guest.'

const TIERS: Record<string, { name: string; cents: number; base: string; fee: string }> = {
  ga: {
    name: 'NYE: Neuburger, Malev, & Friends: General Admission ($40 + $4 processing fee)',
    cents: 4400,
    base: '$40',
    fee: '$4',
  },
  mg: {
    name: 'NYE: Neuburger, Malev, & Friends: Ticket + Meet & Greet ($65 + $6.50 processing fee)',
    cents: 7150,
    base: '$65',
    fee: '$6.50',
  },
}

// Promo codes buyers can type at checkout. Each is made on Stripe the first
// time it is needed (a coupon plus its code), so adding one is one line here.
const PROMOS: Record<string, number> = { ADAM10: 10 } // code -> percent off

// Comps: a fixed amount off, usable a set number of times. Never 100% off,
// because a buyer can raise the quantity to 10 and get them all free.
const COMPS: Record<string, { cents: number; uses: number }> = {
  DOVICOMP: { cents: TIERS.ga.cents, uses: 1 }, // one free general ticket
}

async function ensurePromos() {
  for (const [code, { cents, uses }] of Object.entries(COMPS)) {
    // No `active` filter: a used-up code must not be made again.
    const found = await stripe.promotionCodes.list({ code, limit: 1 })
    if (found.data[0]) continue
    const coupon = await stripe.coupons.create({ amount_off: cents, currency: 'usd', duration: 'once', name: `${code} (comp)` })
    await stripe.promotionCodes.create({ coupon: coupon.id, code, max_redemptions: uses, metadata: { event: EVENT } })
  }
  for (const [code, pct] of Object.entries(PROMOS)) {
    const found = await stripe.promotionCodes.list({ code, active: true, limit: 1 })
    if (found.data[0]) continue
    const coupon = await stripe.coupons.create({ percent_off: pct, duration: 'once', name: `${code} (${pct}% off)` })
    await stripe.promotionCodes.create({ coupon: coupon.id, code, metadata: { event: EVENT } })
  }
}

const cors = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response(null, { headers: cors })
  const url = new URL(req.url)
  const tierKey = url.searchParams.get('tier') ?? 'ga'
  const tier = TIERS[tierKey]
  const embed = url.searchParams.get('embed') === '1'
  if (!tier) return new Response('Unknown ticket type', { status: 400 })

  try {
    await ensurePromos()
    const session = await stripe.checkout.sessions.create({
      mode: 'payment',
      allow_promotion_codes: true,
      line_items: [
        {
          quantity: 1,
          adjustable_quantity: { enabled: true, minimum: 1, maximum: 10 },
          price_data: {
            currency: 'usd',
            unit_amount: tier.cents,
            product_data: {
              name: tier.name,
              description: `${WHERE} Includes a 10% processing fee (Stripe + venue).`,
            },
          },
        },
      ],
      custom_fields: [
        {
          key: 'door_name',
          label: { type: 'custom', custom: 'Name for the door list' },
          type: 'text',
        },
      ],
      custom_text: {
        submit: { message: 'Your name goes on the list at the door. See the lineup at comediq.com/playbill' },
      },
      metadata: { event: EVENT, tier: tierKey },
      // Save the card on a Stripe customer so the post-checkout Audience
      // Premium trial can be started later with one click and no re-entry.
      customer_creation: 'always',
      payment_intent_data: {
        setup_future_usage: 'off_session',
        description: `${tier.name}. ${WHERE} Lineup: comediq.com/playbill`, // shows on the Stripe receipt
        metadata: { event: EVENT, tier: tierKey },
      },
      ...(embed
        ? {
            ui_mode: 'embedded' as const,
            return_url: `${siteUrl}/NYE?paid=${tierKey}&session_id={CHECKOUT_SESSION_ID}`,
          }
        : {
      // session_id lets the later 1-click Premium opt-in find the saved card.
      success_url: `${siteUrl}/NYE?paid=${tierKey}&session_id={CHECKOUT_SESSION_ID}`,
      cancel_url: `${siteUrl}/NYE`,
          }),
    })

    if (embed) return Response.json({ clientSecret: session.client_secret }, { headers: cors })
    return Response.redirect(session.url!, 303)
  } catch (error) {
    console.error('nye-checkout failed', error)
    return new Response('Checkout is not available right now. Please try again in a minute.', {
      status: 500,
      headers: cors,
    })
  }
})
