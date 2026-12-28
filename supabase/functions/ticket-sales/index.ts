import Stripe from 'npm:stripe@17.7.0'
import { createClient } from 'npm:@supabase/supabase-js@2'

/**
 * Every Stripe ticket order, for the admin page at /admin/tickets. Read only.
 *
 * STRIPE_SECRET_KEY        Comediq's account (already set)
 * STRIPE_KEY_NICESTRANGERS NiceStrangers' account (optional, a read-only restricted key)
 *
 * Admins only: the caller needs the admin role in user_roles. profiles.isadmin is
 * not trusted here, because a user can currently edit their own profile row.
 * Subscriptions are not tickets, so only one-time payments are listed.
 */

const cors = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
}

const ACCOUNTS = [
  { brand: 'Comediq', secret: 'STRIPE_SECRET_KEY' },
  { brand: 'NiceStrangers', secret: 'STRIPE_KEY_NICESTRANGERS' },
]

async function orders(brand: string, key: string) {
  const stripe = new Stripe(key)

  const codes: Record<string, string> = {}
  for await (const p of stripe.promotionCodes.list({ limit: 100 })) codes[p.id] = p.code

  const rows = []
  for await (const s of stripe.checkout.sessions.list({
    status: 'complete',
    limit: 100,
    expand: ['data.line_items', 'data.payment_intent.latest_charge', 'data.total_details.breakdown'],
  })) {
    if (s.mode !== 'payment') continue
    const pi = s.payment_intent as Stripe.PaymentIntent | null
    const charge = (pi?.latest_charge ?? null) as Stripe.Charge | null

    let status = 'free'
    let paid = 0
    if (pi) {
      if (pi.status === 'requires_capture') status = 'held'
      else if (pi.status === 'canceled') status = 'released'
      else if (charge?.refunded) status = 'refunded'
      else {
        status = 'paid'
        paid = (charge?.amount_captured ?? 0) - (charge?.amount_refunded ?? 0)
      }
    }

    const items = s.line_items?.data ?? []
    const found = s.custom_fields?.find((f) => f.key === 'found')
    const foundLabel = found?.dropdown?.options.find((o) => o.value === found.dropdown?.value)?.label

    rows.push({
      id: s.id,
      brand,
      created: s.created,
      event: s.metadata?.event || pi?.metadata?.event || items[0]?.description || 'Unknown',
      name: s.customer_details?.name ?? '',
      email: s.customer_details?.email ?? '',
      tickets: items.reduce((n, li) => n + (li.quantity ?? 0), 0) || 1,
      paid: paid / 100,
      status,
      promo: (s.total_details?.breakdown?.discounts ?? [])
        .map((d) => {
          const id = d.discount.promotion_code
          return typeof id === 'string' ? codes[id] ?? id : id?.code ?? ''
        })
        .join(', '),
      found: foundLabel || pi?.metadata?.how_found || '',
    })
  }
  return rows
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors })
  const json = (body: unknown, status = 200) => Response.json(body, { status, headers: cors })

  const supabase = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_ANON_KEY')!, {
    global: { headers: { Authorization: req.headers.get('Authorization') ?? '' } },
  })
  const token = (req.headers.get('Authorization') ?? '').replace(/^Bearer /, '')
  const { data: auth } = await supabase.auth.getUser(token)
  if (!auth.user) return json({ error: 'Sign in first' }, 401)
  const { data: isAdmin } = await supabase.rpc('has_role', { _user_id: auth.user.id, _role: 'admin' })
  if (isAdmin !== true) return json({ error: 'Admins only' }, 403)

  const all = []
  const problems: string[] = []
  for (const { brand, secret } of ACCOUNTS) {
    const key = Deno.env.get(secret)
    if (!key) {
      problems.push(`${brand} is not connected yet (add the ${secret} secret in Supabase).`)
      continue
    }
    try {
      all.push(...(await orders(brand, key)))
    } catch (error) {
      console.error('ticket-sales failed', brand, error)
      problems.push(`${brand} could not be loaded: ${(error as Error).message}`)
    }
  }
  all.sort((a, b) => b.created - a.created)
  return json({ orders: all, problems })
})
