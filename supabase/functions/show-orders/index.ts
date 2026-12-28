import Stripe from 'npm:stripe@17.7.0'
import { createClient } from 'npm:@supabase/supabase-js@2'

/**
 * Ticket buyers for one show, for its producers only. Read only.
 * The show's Stripe tag lives in show_bts.stripe_event.
 */
const cors = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors })
  const json = (body: unknown, status = 200) => Response.json(body, { status, headers: cors })

  try {
    const auth = req.headers.get('Authorization') ?? ''
    const supabase = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_ANON_KEY')!, {
      global: { headers: { Authorization: auth } },
    })
    const { data: who } = await supabase.auth.getUser(auth.replace(/^Bearer /, ''))
    if (!who.user) return json({ error: 'Sign in first' }, 401)

    const { show_id } = await req.json()
    const { data: role } = await supabase.rpc('show_role', { p_show_id: show_id })
    if (role !== 'producer') return json({ error: 'Producers only' }, 403)

    const { data: bts } = await supabase.from('show_bts').select('stripe_event').eq('show_id', show_id).single()
    if (!bts?.stripe_event) return json({ orders: [], connected: false })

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
          created: s.created,
          name: s.custom_fields?.find((f) => f.key === 'door_name')?.text?.value || s.customer_details?.name || '',
          card_name: s.customer_details?.name ?? '',
          email: s.customer_details?.email ?? '',
          tickets: items.reduce((n, li) => n + (li.quantity ?? 0), 0) || 1,
          tier: s.metadata?.tier === 'mg' ? 'Meet & greet' : s.metadata?.tier === 'ga' ? 'General' : items[0]?.description ?? '',
          paid: ((charge?.amount_captured ?? 0) - (charge?.amount_refunded ?? 0)) / 100,
          refunded: Boolean(charge?.refunded),
        })
      }
    }
    return json({ orders, connected: true })
  } catch (error) {
    console.error('show-orders failed', error)
    return json({ error: 'Could not load ticket sales. Try again in a minute.' }, 500)
  }
})
