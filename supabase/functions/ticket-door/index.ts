import Stripe from 'npm:stripe@17.7.0'
import { createClient } from 'npm:@supabase/supabase-js@2'

/**
 * The door list for one show, unlocked with a shared password instead of a
 * login. Used by /admin/tickets. Read only.
 *
 * POST { password, slug? }   slug defaults to "nye"
 *
 * Two passwords (case and spaces don't matter):
 *   "nye"  names, ticket count, ticket type, promo code, refunded, and total
 *          ticket revenue WITHOUT the 10% processing fee. No emails, no fees.
 *   "eps"  everything: what each order paid, fees, Stripe's cut, and emails.
 * Override with the Supabase secrets TICKET_DOOR_PASSWORD / TICKET_MONEY_PASSWORD.
 * A wrong password waits a second before answering.
 *
 * A three letter password is easy to guess, so emails stop being sent after
 * EMAILS_UNTIL. Signed-in admins still see them.
 */
const cors = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
}

const DEFAULT_HASH = '94be861f636938ad0aa7ced4fc4562c7f8389a06d917d1f5b1be614678a638ae'
const MONEY_HASH = 'c769ea32e57f7d992dcae0cf676669bdf253e3ef985c83bf6ca0ab38f2497cdd'
const EMAILS_UNTIL = Date.parse('2027-01-03T00:00:00-05:00')
// Ticket prices are charged with a 10% processing fee on top.
const FEE_RATE = 1.1

async function sha256(text: string) {
  const bytes = new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text)))
  return Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('')
}

function same(a: string, b: string) {
  if (a.length !== b.length) return false
  let diff = 0
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i)
  return diff === 0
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

  try {
    const { password, slug = 'nye' } = await req.json().catch(() => ({}))
    const given = String(password ?? '').trim().toLowerCase()
    const hash = given ? await sha256(given) : ''
    const matches = async (secret: string, fallback: string) => {
      const custom = Deno.env.get(secret)
      return same(hash, custom ? await sha256(custom.trim().toLowerCase()) : fallback)
    }
    const full = await matches('TICKET_MONEY_PASSWORD', MONEY_HASH)
    if (!full && !(await matches('TICKET_DOOR_PASSWORD', DEFAULT_HASH))) {
      await new Promise((r) => setTimeout(r, 1000))
      return json({ error: 'Wrong password' }, 401)
    }

    const admin = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!)
    const { data: bts } = await admin
      .from('show_bts')
      .select('stripe_event, show_id, audience_shows(title)')
      .eq('slug', String(slug))
      .maybeSingle()
    if (!bts?.stripe_event) return json({ title: null, orders: [], connected: false })

    const orders = []
    let revenue = 0
    for (const name of ['STRIPE_SECRET_KEY', 'STRIPE_KEY_NICESTRANGERS']) {
      const key = Deno.env.get(name)
      if (!key) continue
      const stripe = new Stripe(key)
      const codes: Record<string, string> = {}
      for await (const p of stripe.promotionCodes.list({ limit: 100 })) codes[p.id] = p.code
      for await (const s of stripe.checkout.sessions.list({
        status: 'complete',
        limit: 100,
        expand: [
          'data.line_items',
          'data.payment_intent.latest_charge.balance_transaction',
          'data.total_details.breakdown',
        ],
      })) {
        const pi = s.payment_intent as Stripe.PaymentIntent | null
        if ((s.metadata?.event || pi?.metadata?.event) !== bts.stripe_event) continue
        if (pi?.status === 'canceled') continue // a released card hold
        const charge = (pi?.latest_charge ?? null) as Stripe.Charge | null
        const items = s.line_items?.data ?? []
        const paid = ((charge?.amount_captured ?? 0) - (charge?.amount_refunded ?? 0)) / 100
        revenue += paid / FEE_RATE
        const balance = (charge?.balance_transaction ?? null) as Stripe.BalanceTransaction | null
        const code = await ticketCode(s.id)
        orders.push({
          number: code.slice(0, 6).toUpperCase(),
          ticket: full ? code : '',
          id: s.id,
          name: s.custom_fields?.find((f) => f.key === 'door_name')?.text?.value || s.customer_details?.name || '',
          card_name: s.customer_details?.name ?? '',
          tickets: items.reduce((n, li) => n + (li.quantity ?? 0), 0) || 1,
          tier: s.metadata?.tier === 'mg' ? 'Meet & greet' : s.metadata?.tier === 'ga' ? 'General' : items[0]?.description ?? '',
          promo: (s.total_details?.breakdown?.discounts ?? [])
            .map((d) => {
              const id = d.discount.promotion_code
              return typeof id === 'string' ? codes[id] ?? id : id?.code ?? ''
            })
            .join(', '),
          // 0 rather than missing, so an older copy of the page does not crash.
          paid: full ? paid : 0,
          stripe_fee: full ? (balance?.fee ?? 0) / 100 : 0,
          email: full && Date.now() < EMAILS_UNTIL ? s.customer_details?.email ?? '' : '',
          refunded: Boolean(charge?.refunded),
          waitlist: pi?.status === 'requires_capture' || Boolean(s.metadata?.waitlist),
        })
      }
    }
    const title = (bts as { audience_shows?: { title?: string } | null }).audience_shows?.title ?? null
    return json({ title, orders, full, revenue: Math.round(revenue * 100) / 100, connected: true })
  } catch (error) {
    console.error('ticket-door failed', error)
    return json({ error: 'Could not load the door list. Try again in a minute.' }, 500)
  }
})
