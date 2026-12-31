import Stripe from 'npm:stripe@17.7.0'

/**
 * One buyer's NYE ticket for comediq.com/myticket. Read only.
 *
 * GET ?t=<code>   the code from the buyer's email link.
 *
 * The code is an HMAC of the Stripe checkout session id, so it cannot be
 * guessed and nothing has to be stored. ticket-door makes the same code.
 */
const EVENT = 'nye-2026-grisly-pear'
const cors = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
}

async function ticketCode(sessionId: string) {
  const enc = new TextEncoder()
  const key = await crypto.subtle.importKey(
    'raw', enc.encode(Deno.env.get('STRIPE_SECRET_KEY') ?? ''), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign'],
  )
  const bytes = new Uint8Array(await crypto.subtle.sign('HMAC', key, enc.encode(`ticket:${sessionId}`)))
  return Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('').slice(0, 24)
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors })
  const json = (body: unknown, status = 200) => Response.json(body, { status, headers: cors })
  const code = (new URL(req.url).searchParams.get('t') ?? '').toLowerCase()
  if (!/^[0-9a-f]{24}$/.test(code)) return json({ error: 'No ticket' }, 404)

  try {
    for (const name of ['STRIPE_SECRET_KEY', 'STRIPE_KEY_NICESTRANGERS']) {
      const key = Deno.env.get(name)
      if (!key) continue
      for await (const s of new Stripe(key).checkout.sessions.list({
        status: 'complete',
        limit: 100,
        expand: ['data.line_items', 'data.payment_intent.latest_charge'],
      })) {
        if ((await ticketCode(s.id)) !== code) continue
        const pi = s.payment_intent as Stripe.PaymentIntent | null
        if ((s.metadata?.event || pi?.metadata?.event) !== EVENT) break
        const charge = (pi?.latest_charge ?? null) as Stripe.Charge | null
        const status = charge?.refunded || pi?.status === 'canceled' ? 'refunded'
          : pi?.status === 'requires_capture' || s.metadata?.waitlist ? 'waitlist' : 'valid'
        return json({
          name: s.custom_fields?.find((f) => f.key === 'door_name')?.text?.value || s.customer_details?.name || '',
          tickets: (s.line_items?.data ?? []).reduce((n, li) => n + (li.quantity ?? 0), 0) || 1,
          tier: s.metadata?.tier === 'mg' ? 'Meet & greet' : 'General admission',
          number: code.slice(0, 6).toUpperCase(),
          status,
        })
      }
    }
    return json({ error: 'No ticket' }, 404)
  } catch (error) {
    console.error('my-ticket failed', error)
    return json({ error: 'Could not load your ticket. Try again in a minute.' }, 500)
  }
})
