import Stripe from 'npm:stripe@17.7.0'

/**
 * NYE ticket checkout that stays on comediq.com (Stripe embedded checkout).
 *
 * POST { tier: 'ga' | 'mg' } -> { clientSecret, sessionId, publishableKey }
 *
 * Sits beside `nye-checkout`, which sends buyers to Stripe's own page and stays
 * as the fallback. If a price, name or detail changes there, change it here
 * too. Promo codes (ADAM10) are made by `nye-checkout`; they work here as is.
 *
 * The same metadata, door_name field and saved card are used, so the ticket
 * emails, the sales dashboard and the Premium opt-in treat both the same.
 */

const stripe = new Stripe(Deno.env.get('STRIPE_SECRET_KEY') ?? '', { apiVersion: '2024-06-20' })
// Public by design (pk_live_...), kept next to the secret key so both always
// come from the same Stripe account.
const publishableKey = Deno.env.get('STRIPE_PUBLISHABLE_KEY') ?? ''

const EVENT = 'nye-2026-grisly-pear'
const WHERE = 'New Year\'s Eve, Thu 12/31/26, 7 PM (arrive by 6:45) at the Grisly Pear Midtown, 243 W 54th St. 21+, 2 drink/item minimum per guest.'

const TIERS: Record<string, { name: string; cents: number }> = {
  ga: { name: 'NYE: Neuberger, Malev, & Friends: General Admission ($40 + $4 processing fee)', cents: 4400 },
  mg: { name: 'NYE: Neuberger, Malev, & Friends: Ticket + Meet & Greet ($65 + $6.50 processing fee)', cents: 7150 },
}

const cors = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
}

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...cors, 'Content-Type': 'application/json' } })

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors })
  if (req.method !== 'POST') return json({ error: 'POST only' }, 405)
  if (!publishableKey) return json({ error: 'On-site checkout is not set up yet.' }, 503)

  try {
    const { tier: tierKey } = await req.json()
    const tier = Object.hasOwn(TIERS, tierKey) ? TIERS[tierKey] : null
    if (!tier) return json({ error: 'Unknown ticket type' }, 400)

    const session = await stripe.checkout.sessions.create({
      ui_mode: 'embedded',
      // Never leave the page. This also drops pay methods that need a redirect
      // (Klarna, Cash App); those buyers can use the hosted checkout link.
      redirect_on_completion: 'never',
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
        { key: 'door_name', label: { type: 'custom', custom: 'Name for the door list' }, type: 'text' },
      ],
      custom_text: { submit: { message: 'Your name goes on the list at the door.' } },
      metadata: { event: EVENT, tier: tierKey, checkout: 'onsite' },
      customer_creation: 'always',
      payment_intent_data: {
        setup_future_usage: 'off_session',
        description: `${tier.name}. ${WHERE}`,
        metadata: { event: EVENT, tier: tierKey, checkout: 'onsite' },
      },
    })

    return json({ clientSecret: session.client_secret, sessionId: session.id, publishableKey })
  } catch (error) {
    console.error('nye-checkout-embed failed', error)
    return json({ error: 'Checkout is not available right now.' }, 500)
  }
})
