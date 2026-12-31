import Stripe from 'npm:stripe@17.7.0'

/**
 * NYE ticket confirmation emails.
 *
 * Stripe Checkout was not sending receipts, so buyers got no email. This
 * function finds every paid NYE checkout on Comediq's Stripe and emails each
 * buyer once (through Resend, like the other Comediq emails). It marks the
 * payment in Stripe (payment intent metadata `confirm_email_sent`) so nobody
 * is ever emailed twice. pg_cron calls it every 5 minutes, which covers both
 * everyone who already bought and everyone who buys from now on.
 *
 * If Resend fails, it falls back to Stripe's own receipt email instead
 * (receipt_email on the payment), so a buyer always gets something.
 *
 * Waitlist card holds (metadata.waitlist) get their own email once, marked
 * `waitlist_email_sent`. Resend only: Stripe sends no receipt for a hold.
 *
 * GET ?dry=1 lists who would be emailed (no emails sent).
 * GET ?rules=1 emails every buyer who has not had the version with the Grisly
 * Pear house rules. Resend only (no Stripe receipt fallback), marked
 * `rules_email_sent`.
 * GET ?resend=1 sends once more to buyers who never got the version with the
 * show details (time, 21+, drink minimum). Marked `details_email_sent`.
 */

const stripe = new Stripe(Deno.env.get('STRIPE_SECRET_KEY') ?? '', { apiVersion: '2024-06-20' })
const resendKey = Deno.env.get('RESEND_API_KEY') ?? ''
const fromEmail = Deno.env.get('MALEV_FROM_EMAIL') ?? 'Comediq <hello@comediq.us>'
const siteUrl = Deno.env.get('SITE_URL') ?? 'https://comediq.com'

const EVENT = 'nye-2026-grisly-pear'
const RECEIPT_DETAILS =
  "NYE: Neuburger, Malev, & Friends. Thu 12/31/26, 7 PM (arrive by 6:45) at the Grisly Pear Midtown, 243 W 54th St. 21+, 2 drink/item minimum per guest. Give your name at the door. Lineup: comediq.com/playbill"
const TIER_LABEL: Record<string, string> = {
  ga: 'General admission',
  mg: 'Ticket + meet & greet',
}

const esc = (s: string) =>
  s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;')

function emailHtml(o: { name: string; tier: string; qty: number; total: string; link: string }) {
  return `<div style="font-family:system-ui,-apple-system,sans-serif;max-width:520px;margin:0 auto;color:#111">
  <img src="${siteUrl}/events/nye-2026-poster-v2.jpg" alt="Neuburger, Malev, &amp; Friends NYE poster" width="520" style="width:100%;border-radius:16px" />
  <h1 style="font-size:24px;margin:20px 0 8px">You're on the list!</h1>
  <p style="font-size:16px;line-height:1.5;margin:0 0 16px">Thanks for getting tickets to <b>Neuburger, Malev, &amp; Friends</b>, our Times Square New Year's Eve comedy show.</p>
  <table style="font-size:16px;line-height:1.6;border-collapse:collapse">
    <tr><td style="padding-right:16px;color:#555">When</td><td>New Year's Eve, Thursday, Dec 31, 2026, 7 PM (arrive by 6:45 PM)</td></tr>
    <tr><td style="padding-right:16px;color:#555">Where</td><td>The Grisly Pear Midtown, 243 W 54th St, New York</td></tr>
    <tr><td style="padding-right:16px;color:#555">Good to know</td><td>21+ only. 2 drink/item minimum per guest.</td></tr>
    <tr><td style="padding-right:16px;color:#555">Name on the list</td><td>${esc(o.name)}</td></tr>
    <tr><td style="padding-right:16px;color:#555">Tickets</td><td>${o.qty} x ${esc(o.tier)}</td></tr>
    <tr><td style="padding-right:16px;color:#555">Paid</td><td>${esc(o.total)}</td></tr>
  </table>
  <p style="font-size:16px;line-height:1.5;margin:16px 0">Just give your name at the door. No printout needed.</p>
  <p style="font-size:16px;line-height:1.5;margin:16px 0"><b>The lineup:</b> meet the comedians in the playbill at <a href="${siteUrl}/playbill">comediq.com/playbill</a>.</p>
  <p style="font-size:16px;line-height:1.5;margin:16px 0 4px"><b>House rules from the Grisly Pear</b></p>
  <ul style="font-size:15px;line-height:1.6;margin:0;padding-left:20px">
    <li>The show is at the Grisly Pear <b>MIDTOWN</b>.</li>
    <li>Arrive 15 minutes before show time or you risk losing your seats with no refund. Weekend shows typically sell out.</li>
    <li>No refunds or exchanges.</li>
    <li>The show goes on in bad weather unless it is dangerous to do so.</li>
    <li>Lineup subject to change without notice.</li>
  </ul>
  <p style="font-size:16px;line-height:1.5;margin:16px 0"><b>Bonus:</b> your ticket comes with 2 free months of Comediq Audience Premium, free tickets to independently produced comedy shows all over NYC. <a href="${o.link}">Turn it on here</a>.</p>
  <p style="font-size:14px;color:#555;margin-top:24px">Questions? Just reply to this email. See you on New Year's Eve!<br/>Comediq</p>
</div>`
}

Deno.serve(async (req) => {
  const params = new URL(req.url).searchParams
  const dry = params.get('dry') === '1'
  const resend = params.get('resend') === '1'
  const rules = params.get('rules') === '1'
  const since = Math.floor(Date.UTC(2026, 11, 20) / 1000) // tickets went on sale 12/24
  const results: Array<{ session: string; status: string }> = []

  try {
    for await (const s of stripe.checkout.sessions.list({ created: { gte: since }, limit: 100 })) {
      if (s.metadata?.event !== EVENT) continue
      if (s.metadata?.waitlist) {
        const to = s.customer_details?.email
        if (rules || resend || s.status !== 'complete' || !to || typeof s.payment_intent !== 'string') continue
        const held = await stripe.paymentIntents.retrieve(s.payment_intent)
        if (held.status !== 'requires_capture' || held.metadata?.waitlist_email_sent) continue
        if (dry) {
          results.push({ session: s.id, status: 'would send waitlist email' })
          continue
        }
        const sent = await fetch('https://api.resend.com/emails', {
          method: 'POST',
          headers: { Authorization: `Bearer ${resendKey}`, 'Content-Type': 'application/json' },
          body: JSON.stringify({
            from: fromEmail,
            to,
            subject: "You're on the NYE waitlist",
            html: `<p>The 7 PM show is sold out, so you are on the waitlist. Your card has a hold, not a charge.</p><p>We might add a 9 PM show we can fit you into. If we do, we will announce it the day of.</p><p>No seat, no charge.</p><p>Comediq</p>`,
          }),
        })
        if (!sent.ok) {
          console.error('resend waitlist email failed', s.id, sent.status, await sent.text())
          results.push({ session: s.id, status: 'waitlist email not sent' })
          continue
        }
        await stripe.paymentIntents.update(held.id, { metadata: { ...held.metadata, waitlist_email_sent: new Date().toISOString() } })
        results.push({ session: s.id, status: 'sent (waitlist)' })
        continue
      }
      if (s.payment_status !== 'paid') continue
      const email = s.customer_details?.email
      const piId = typeof s.payment_intent === 'string' ? s.payment_intent : null
      if (!email || !piId) {
        results.push({ session: s.id, status: 'skipped: no email or payment' })
        continue
      }
      const pi = await stripe.paymentIntents.retrieve(piId)
      const sentKey = rules ? 'rules_email_sent' : resend ? 'details_email_sent' : 'confirm_email_sent'
      if (pi.metadata?.[sentKey]) {
        results.push({ session: s.id, status: 'already sent' })
        continue
      }

      const items = await stripe.checkout.sessions.listLineItems(s.id, { limit: 5 })
      const qty = items.data.reduce((n, li) => n + (li.quantity ?? 0), 0) || 1
      const tierKey = s.metadata?.tier ?? 'ga'
      const doorName =
        s.custom_fields?.find((f) => f.key === 'door_name')?.text?.value?.trim() ||
        s.customer_details?.name ||
        email
      const total = `$${((s.amount_total ?? 0) / 100).toFixed(2)}`
      const link = `${siteUrl}/NYE?paid=${encodeURIComponent(tierKey)}&session_id=${encodeURIComponent(s.id)}`

      if (dry) {
        results.push({ session: s.id, status: `would send (${qty} x ${tierKey})` })
        continue
      }

      const res = await fetch('https://api.resend.com/emails', {
        method: 'POST',
        headers: { Authorization: `Bearer ${resendKey}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({
          from: fromEmail,
          to: email,
          subject: "You're on the list: NYE with Neuburger, Malev, & Friends",
          html: emailHtml({ name: doorName, tier: TIER_LABEL[tierKey] ?? tierKey, qty, total, link }),
        }),
      })
      let method = 'resend'
      if (!res.ok && rules) {
        const why = `${res.status} ${await res.text()}`
        console.error('rules email not sent', s.id, why)
        results.push({ session: s.id, status: `not sent: ${why}` })
        continue
      }
      if (!res.ok) {
        // Resend not working (e.g. bad key): fall back to Stripe's own receipt.
        // Setting receipt_email on a live payment makes Stripe email a receipt
        // right away, whatever the dashboard's receipt setting is.
        console.error('resend failed, using Stripe receipt', s.id, res.status, await res.text())
        method = 'stripe_receipt'
      }
      const stamp = `${new Date().toISOString()} ${method}`
      if (method === 'stripe_receipt') {
        // The description prints on Stripe's receipt, so put the show details in it
        // first. Stripe emails a receipt when receipt_email is set, so clear it,
        // then set it, to make it send again for buyers who already had one.
        await stripe.paymentIntents.update(piId, { description: RECEIPT_DETAILS })
        if (pi.receipt_email) await stripe.paymentIntents.update(piId, { receipt_email: '' })
        await stripe.paymentIntents.update(piId, { receipt_email: email })
      }
      await stripe.paymentIntents.update(piId, {
        metadata: {
          ...pi.metadata,
          confirm_email_sent: pi.metadata?.confirm_email_sent || stamp,
          details_email_sent: stamp,
          // Only the branded email carries the house rules.
          ...(method === 'resend' ? { rules_email_sent: stamp } : {}),
        },
      })
      results.push({ session: s.id, status: `sent (${method})` })
    }
    return Response.json({ dry, count: results.length, results })
  } catch (error) {
    console.error('nye-confirm-emails failed', error)
    return Response.json({ error: String(error) }, { status: 500 })
  }
})
