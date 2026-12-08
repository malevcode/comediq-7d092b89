// Reminds people about Malev & Friends on the day, to cut no-shows.
//
// Two emails per guest per show:
//   morning  "Tonight: Malev & Friends at 9:30 PM, Brooklyn Art Haus"
//   soon     a short one 2 hours before, with the address and a map link
// Both carry the ticket link and a one-tap "Can't make it?" that cancels.
//
// Meant to run HOURLY. It works out what is due itself (malev_reminders_due),
// so the varying show time does not need its own schedule, and it only ever
// looks at reminders that have not gone out, so running it twice in an hour
// sends nothing twice.
//
// Sending needs ONE secret, RESEND_API_KEY (resend.com, free tier), the same
// sender motd-notify already uses. Without it this function does nothing and
// says so, which is the state today: no email has ever been sent from this
// project. MALEV_FROM_EMAIL sets the from address.
//
// Nothing schedules this yet. See docs/design/malev-friends-ticket/REMINDERS.md.
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2?target=deno'

const supabaseUrl = Deno.env.get('SUPABASE_URL') ?? ''
const serviceRoleKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? ''
const resendKey = Deno.env.get('RESEND_API_KEY') ?? ''
const fromEmail = Deno.env.get('MALEV_FROM_EMAIL') ?? 'Comediq <hello@comediq.us>'
const siteUrl = Deno.env.get('SITE_URL') ?? 'https://comediq.com'

const json = (body: Record<string, unknown>, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } })

interface Due {
  reservation_id: string
  kind: 'morning' | 'soon'
  email: string
  name: string | null
  ticket_code: string | null
  ticket_serial: number | null
  show_date: string
  show_time: string | null
  doors_time: string | null
  venue_name: string | null
  venue_address: string | null
}

/** "21:30" -> "9:30 PM". */
function clock(value?: string | null): string {
  const match = (value ?? '').trim().match(/^(\d{1,2}):(\d{2})/)
  if (!match) return ''
  const hours = Number(match[1])
  const meridiem = hours >= 12 ? 'PM' : 'AM'
  const hour12 = hours % 12 === 0 ? 12 : hours % 12
  return `${hour12}:${match[2]} ${meridiem}`
}

function body(due: Due) {
  const time = clock(due.show_time)
  const venue = due.venue_name ?? 'Brooklyn Art Haus'
  const ticketUrl = due.ticket_code ? `${siteUrl}/t/${due.ticket_code}` : `${siteUrl}/MalevAndFriends`
  const cancelUrl = due.ticket_code ? `${ticketUrl}?cancel=1` : ticketUrl
  const where = [venue, due.venue_address].filter(Boolean).join(', ')
  const map = `https://maps.google.com/?q=${encodeURIComponent(where)}`
  const first = (due.name ?? '').trim().split(/\s+/)[0] || 'there'

  if (due.kind === 'morning') {
    return {
      subject: `Tonight: Malev & Friends at ${time}, ${venue}`,
      html: `<p>Hi ${first},</p>
<p><strong>Tonight: Malev &amp; Friends at ${time}, ${venue}.</strong>${
        due.doors_time ? ` Doors ${clock(due.doors_time)}.` : ''
      }</p>
<p><a href="${ticketUrl}">Your ticket</a>${
        due.ticket_serial ? ` (no. ${String(due.ticket_serial).padStart(4, '0')})` : ''
      }</p>
<p><a href="${map}">${where}</a></p>
<p style="color:#5F6675">Can't make it? <a href="${cancelUrl}">Give up your spot</a> so somebody else can have it.</p>`,
    }
  }

  return {
    subject: `Malev & Friends in 2 hours`,
    html: `<p><strong>Malev &amp; Friends at ${time}.</strong></p>
<p><a href="${map}">${where}</a></p>
<p><a href="${ticketUrl}">Your ticket</a></p>
<p style="color:#5F6675">Can't make it? <a href="${cancelUrl}">Give up your spot</a>.</p>`,
  }
}

Deno.serve(async () => {
  if (!supabaseUrl || !serviceRoleKey) return json({ error: 'Not configured' }, 500)

  const admin = createClient(supabaseUrl, serviceRoleKey, {
    auth: { autoRefreshToken: false, persistSession: false },
  })

  const { data, error } = await admin.rpc('malev_reminders_due')
  if (error) return json({ error: error.message }, 500)
  const due = (data ?? []) as Due[]

  if (!resendKey) {
    // Deliberately reports what it WOULD have sent, so the schedule can be
    // proved before any email goes out.
    return json({
      ok: true,
      sent: 0,
      due: due.length,
      would_send: due.map((d) => ({ kind: d.kind, to: d.email.replace(/^(.).*@/, '$1***@') })),
      note: 'RESEND_API_KEY is not set, so nothing was sent',
    })
  }

  let sent = 0
  const failed: string[] = []

  for (const row of due) {
    const { subject, html } = body(row)
    const response = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: { Authorization: `Bearer ${resendKey}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ from: fromEmail, to: row.email, subject, html }),
    })

    if (!response.ok) {
      console.error('Malev reminder failed', row.reservation_id, await response.text())
      failed.push(row.reservation_id)
      continue
    }

    // Marked only after the send really succeeded, so a provider outage means
    // the next hourly run tries again rather than silently skipping somebody.
    await admin.rpc('mark_malev_reminder_sent', { p_id: row.reservation_id, p_kind: row.kind })
    sent += 1
  }

  return json({ ok: true, sent, due: due.length, failed: failed.length })
})
