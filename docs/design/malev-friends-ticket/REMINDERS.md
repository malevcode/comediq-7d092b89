# Malev & Friends reminders: what is built, and what you still have to do

**Nothing sends today.** The function is deployed and the database knows who is
due, but no email will go out until the two steps below are done. That is
deliberate: a reminder that goes to the wrong list is worse than no reminder.

## What is built

| Piece | Where | State |
| --- | --- | --- |
| Who is due a reminder | `malev_reminders_due()` | live, tested |
| Marking one as sent | `mark_malev_reminder_sent()` | live, tested |
| The two emails | `supabase/functions/malev-reminders` | deployed, no-ops without a key |
| One-tap cancel | `/t/<code>?cancel=1` | live |

The function runs **hourly** and works out what is due itself, so a night at
21:30 and a night at 21:00 both get their 2-hour reminder without separate
schedules. It only ever looks at reminders that have **not** gone out, so
running it twice in an hour sends nothing twice, and a row is marked sent only
**after** the provider accepts it, so an outage retries rather than silently
skipping somebody.

## Step 1: the sender

Comediq already has one email sender: **Resend**, used by
`supabase/functions/motd-notify`. This reuses it, so there is no new service and
nothing new to pay for.

**But no email has ever actually been sent from this project.** Every
`mic_of_the_day_entries.notified_at` is null, which means `RESEND_API_KEY` has
almost certainly never been set. So:

```
# Supabase dashboard > Edge Functions > Secrets
RESEND_API_KEY=re_...            # resend.com, free tier
MALEV_FROM_EMAIL=Comediq <hello@comediq.us>   # optional, this is the default
```

Resend's free tier is **3,000 emails a month and 100 a day**, which is far more
than this needs (see the cost note below). The sending domain has to be verified
in Resend first, or mail from `@comediq.us` will be rejected.

## Step 2: the schedule

`pg_cron` is already installed on this database, so no GitHub workflow is
needed. Run this **once**, in the Supabase SQL editor, with your own service
role key in it:

```sql
select cron.schedule(
  'malev-reminders-hourly',
  '7 * * * *',
  $$
  select net.http_post(
    url     := 'https://wwqoztrqprqksdubjwgj.supabase.co/functions/v1/malev-reminders',
    headers := '{"Content-Type":"application/json","Authorization":"Bearer <SERVICE_ROLE_KEY>"}'::jsonb
  );
  $$
);
```

It is not in a migration on purpose: the statement contains a service role key,
and migrations are in git.

Minute 7 rather than 0 so it does not pile up with everything else that runs on
the hour.

To check it afterwards:

```sql
select * from cron.job where jobname = 'malev-reminders-hourly';
select * from cron.job_run_details order by start_time desc limit 5;
```

## Proving it before any email goes out

With no `RESEND_API_KEY` set, calling the function returns what it *would* have
sent, with addresses masked:

```json
{ "ok": true, "sent": 0, "due": 2,
  "would_send": [{ "kind": "morning", "to": "r***@example.com" }],
  "note": "RESEND_API_KEY is not set, so nothing was sent" }
```

So the right order is: schedule it, watch a Saturday go by with `sent: 0` and a
sensible `would_send`, then add the key.

## What it costs

**Nothing, at this size.** Resend's free tier covers 3,000 emails a month.

```
guests per show   ~30 (a full Brooklyn Art Haus)
emails per guest  2 (morning, and 2 hours before)
shows per month   ~4.3
emails per month  30 × 2 × 4.3 = 258
```

258 against a 3,000 free allowance, and against the 100-a-day cap the worst day
is ~60. The show would have to grow four times over before the free tier is
even a question, and the paid tier starts at $20 a month for 50,000.

**No SMS.** Text messages would cost real money per message and need carrier
registration (the host-texting plan in `docs/HOST_TEXT_CONFIRMATION_PLAN.md`
works through all of that). Email covers the no-show problem for free, so that
is what this uses. Every reservation already has an email address, because the
reserve form requires one; almost none has a phone number.

## The two emails

**Morning of**, from 9am New York:

> **Tonight: Malev & Friends at 9:30 PM, Brooklyn Art Haus.** Doors 8:30 PM.
> Your ticket (no. 0091)
> 24 Marcy Avenue, Brooklyn, NY 11211
> Can't make it? Give up your spot so somebody else can have it.

**Two hours before**, short:

> **Malev & Friends at 9:30 PM.**
> 24 Marcy Avenue, Brooklyn, NY 11211 (a map link)
> Your ticket
> Can't make it? Give up your spot.

"Give up your spot" is `/t/<code>?cancel=1`, which cancels on arrival and shows
the cancelled ticket. It needs no sign-in, because the code in the link is the
secret. Cancelling never deletes the row, so at the door a cancellation and a
no-show still look different.
