import Stripe from 'npm:stripe@17.7.0'

/**
 * 1-click Audience Premium trial for NYE ticket buyers.
 *
 * POST { session_id, plan }  (plan = p20 | p30 | p40 | p50)
 *
 * The buyer just paid through nye-checkout, which saved their card on a
 * Stripe customer. This starts a subscription on that same card with a 60 day
 * free trial: $0 today, then the plan price every month unless they cancel.
 * The checkout session id is the proof they bought a ticket: it only reaches
 * the browser on Stripe's redirect after payment.
 *
 * Safe to tap twice: if this checkout already started a trial, that trial is
 * returned instead of making a second one.
 */

const stripe = new Stripe(Deno.env.get('STRIPE_SECRET_KEY') ?? '', { apiVersion: '2024-06-20' })

const EVENT = 'nye-2026-grisly-pear'
const TRIAL_DAYS = 60

const PLANS: Record<string, { name: string; cents: number }> = {
  p20: { name: 'Comediq Audience Premium: 1 show a month', cents: 2000 },
  p30: { name: 'Comediq Audience Premium: 1 show a month + up to 3 guests', cents: 3000 },
  p40: { name: 'Comediq Audience Premium: Unlimited shows', cents: 4000 },
  p50: { name: 'Comediq Audience Premium: Unlimited shows + up to 3 guests', cents: 5000 },
}

const cors = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
}

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...cors, 'Content-Type': 'application/json' } })

/** One monthly Price per plan, found by lookup key or made the first time. */
async function priceFor(planKey: string) {
  const lookup = `audience_premium_${planKey}_monthly`
  const found = await stripe.prices.list({ lookup_keys: [lookup], active: true, limit: 1 })
  if (found.data[0]) return found.data[0].id
  const plan = PLANS[planKey]
  const price = await stripe.prices.create({
    currency: 'usd',
    unit_amount: plan.cents,
    recurring: { interval: 'month' },
    lookup_key: lookup,
    product_data: { name: plan.name },
  })
  return price.id
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors })
  if (req.method !== 'POST') return json({ error: 'POST only' }, 405)

  try {
    const { session_id: sessionId, plan: planKey } = await req.json()
    const plan = PLANS[planKey]
    if (!plan || typeof sessionId !== 'string' || !sessionId.startsWith('cs_')) {
      return json({ error: 'Pick a plan and try again.' }, 400)
    }

    const session = await stripe.checkout.sessions.retrieve(sessionId, { expand: ['payment_intent'] })
    if (session.metadata?.event !== EVENT || session.payment_status !== 'paid') {
      return json({ error: 'We could not find your ticket purchase.' }, 403)
    }
    const customerId = typeof session.customer === 'string' ? session.customer : null
    const pi = session.payment_intent as Stripe.PaymentIntent | null
    const paymentMethod = typeof pi?.payment_method === 'string' ? pi.payment_method : null
    if (!customerId || !paymentMethod) {
      return json({ error: 'Your card was not saved on this purchase.' }, 409)
    }

    // Already started from this checkout? Hand back the same trial.
    const existing = await stripe.subscriptions.list({ customer: customerId, status: 'all', limit: 20 })
    const prior = existing.data.find((s) => s.metadata?.nye_checkout === sessionId)
    if (prior) {
      return json({ ok: true, already: true, trial_end: prior.trial_end, cents: prior.items.data[0]?.price?.unit_amount })
    }

    const sub = await stripe.subscriptions.create(
      {
        customer: customerId,
        items: [{ price: await priceFor(planKey) }],
        default_payment_method: paymentMethod,
        trial_period_days: TRIAL_DAYS,
        // Safety net: if no card is on file when the trial ends, cancel it.
        trial_settings: { end_behavior: { missing_payment_method: 'cancel' } },
        metadata: { source: EVENT, plan: planKey, nye_checkout: sessionId },
      },
      { idempotencyKey: `nye-optin-${sessionId}` },
    )

    return json({ ok: true, trial_end: sub.trial_end, cents: plan.cents })
  } catch (error) {
    console.error('nye-premium-optin failed', error)
    return json({ error: 'Something went wrong. Nothing was charged. Please try again.' }, 500)
  }
})
