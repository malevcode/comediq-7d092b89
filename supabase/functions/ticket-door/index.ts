import Stripe from 'npm:stripe@17.7.0'
import { createClient } from 'npm:@supabase/supabase-js@2'

/**
 * The door list for one show, unlocked with a door password instead of a
 * login (Dec 30, 2026). Used by /admin/tickets so door staff can check
 * people in without an admin account. Read only.
 *
 * POST { password, slug?, money? }   slug defaults to "nye"
 *
 * Money needs money: true and the money password (TICKET_MONEY_PASSWORD, or
 * "epstein"). Without it every `paid` comes back as 0, never the real amount.
 *
 * Password: TICKET_DOOR_PASSWORD (Supabase secret) if set, otherwise the
 * SHA-256 below, which is "nye" lowercased. Case and spaces don't matter.
 * A wrong password waits a second before answering, to slow down guessing.
 *
 * Only what the door needs comes back: name on the list, name on the card,
 * ticket count, ticket type and whether it was refunded.
 * No emails: a short shared password should not hand out contact details.
 * Admins see everything (emails included) on the signed-in view.
 */
const cors = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
}

const DEFAULT_HASH = '94be861f636938ad0aa7ced4fc4562c7f8389a06d917d1f5b1be614678a638ae'
const MONEY_HASH = '21b5d62444736672de7530a48155d19d8d2eb2406f168dc9c31afe4058d85b99'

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

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors })
  const json = (body: unknown, status = 200) => Response.json(body, { status, headers: cors })

  try {
    const { password, slug = 'nye', money = false } = await req.json().catch(() => ({}))
    const given = String(password ?? '').trim().toLowerCase()
    const custom = Deno.env.get(money ? 'TICKET_MONEY_PASSWORD' : 'TICKET_DOOR_PASSWORD')
    const fallback = money ? MONEY_HASH : DEFAULT_HASH
    const expected = custom ? await sha256(custom.trim().toLowerCase()) : fallback
    if (!given || !same(await sha256(given), expected)) {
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
    for (const name of ['STRIPE_SECRET_KEY', 'STRIPE_KEY_NICESTRANGERS']) {
      const key = Deno.env.get(name)
      if (!key) continue
      const stripe = new Stripe(key)
      for await (const s of stripe.checkout.sessions.list({
        status: 'complete',
        limit: 100,
        expand: ['data.line_items', 'data.payment_intent.latest_charge'],
      })) {
        const pi = s.payment_intent as Stripe.PaymentIntent | null
        if ((s.metadata?.event || pi?.metadata?.event) !== bts.stripe_event) continue
        const charge = (pi?.latest_charge ?? null) as Stripe.Charge | null
        const items = s.line_items?.data ?? []
        orders.push({
          id: s.id,
          name: s.custom_fields?.find((f) => f.key === 'door_name')?.text?.value || s.customer_details?.name || '',
          card_name: s.customer_details?.name ?? '',
          tickets: items.reduce((n, li) => n + (li.quantity ?? 0), 0) || 1,
          tier: s.metadata?.tier === 'mg' ? 'Meet & greet' : s.metadata?.tier === 'ga' ? 'General' : items[0]?.description ?? '',
          // 0 rather than missing, so an older copy of the page does not crash.
          paid: money ? ((charge?.amount_captured ?? 0) - (charge?.amount_refunded ?? 0)) / 100 : 0,
          refunded: Boolean(charge?.refunded),
        })
      }
    }
    const title = (bts as { audience_shows?: { title?: string } | null }).audience_shows?.title ?? null
    return json({ title, orders, connected: true })
  } catch (error) {
    console.error('ticket-door failed', error)
    return json({ error: 'Could not load the door list. Try again in a minute.' }, 500)
  }
})
