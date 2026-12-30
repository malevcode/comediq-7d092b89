import Stripe from 'npm:stripe@17.7.0'

/**
 * NiceStrangers ticket sales for nicestrangers.com/sales. Read only, no login.
 * The caller sends the secret from the link. Only its SHA-256 is kept here.
 * To shut off an old link, replace KEY_HASH and redeploy.
 */
const KEY_HASH = '748cb7ba0877ba8cf01d7fc10ba7bed66d913cd5a2f6518f034abc10b6775383'

const cors = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'content-type',
}

const sha256 = async (text: string) =>
  [...new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text)))]
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('')

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors })
  const json = (body: unknown, status = 200) =>
    Response.json(body, { status, headers: { ...cors, 'Cache-Control': 'no-store' } })

  try {
    const { key } = await req.json().catch(() => ({ key: '' }))
    if (typeof key !== 'string' || (await sha256(key)) !== KEY_HASH) return json({ error: 'Wrong link' }, 403)

    const secret = Deno.env.get('STRIPE_KEY_NICESTRANGERS')
    if (!secret) return json({ error: 'Stripe is not connected yet (STRIPE_KEY_NICESTRANGERS is missing).' }, 503)
    const stripe = new Stripe(secret)

    const orders = []
    for await (const s of stripe.checkout.sessions.list({
      status: 'complete',
      limit: 100,
      expand: ['data.line_items', 'data.payment_intent.latest_charge'],
    })) {
      if (s.mode !== 'payment') continue
      const pi = s.payment_intent as Stripe.PaymentIntent | null
      const charge = (pi?.latest_charge ?? null) as Stripe.Charge | null

      let status = 'free'
      let amount = 0
      if (pi) {
        if (pi.status === 'requires_capture') {
          status = 'held'
          amount = pi.amount_capturable
        } else if (pi.status === 'canceled') status = 'released'
        else if (charge?.refunded) status = 'refunded'
        else {
          status = 'paid'
          amount = (charge?.amount_captured ?? 0) - (charge?.amount_refunded ?? 0)
        }
      }

      const items = s.line_items?.data ?? []
      orders.push({
        id: s.id,
        created: s.created,
        event: s.metadata?.event || pi?.metadata?.event || items[0]?.description || 'Unknown',
        ticket: items.map((li) => li.description).join(', '),
        name: s.customer_details?.name ?? '',
        email: s.customer_details?.email ?? '',
        phone: s.customer_details?.phone ?? '',
        instagram: s.custom_fields?.find((f) => f.key.includes('instagram'))?.text?.value ?? '',
        tickets: items.reduce((n, li) => n + (li.quantity ?? 0), 0) || 1,
        amount: amount / 100,
        status,
      })
    }
    return json({ orders })
  } catch (error) {
    console.error('nice-sales failed', error)
    return json({ error: 'Could not load sales. Try again in a minute.' }, 500)
  }
})
