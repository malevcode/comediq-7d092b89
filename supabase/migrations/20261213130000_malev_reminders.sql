-- Reminders for Malev & Friends, to cut no-shows.
--
-- Add-only: two columns and one read-only function. Nothing is dropped,
-- renamed or edited.
--
-- NOTHING HERE SENDS ANYTHING. It records which reminders have gone out and
-- works out which are due. The sending lives in the edge function
-- supabase/functions/malev-reminders, which no-ops without RESEND_API_KEY, and
-- nothing calls it on a schedule until Adam runs the cron.schedule snippet in
-- docs/design/malev-friends-ticket/REMINDERS.md.

alter table public.show_reservations add column if not exists reminder_morning_at timestamptz;
alter table public.show_reservations add column if not exists reminder_soon_at timestamptz;

comment on column public.show_reservations.reminder_morning_at is
  'When the morning-of reminder was sent. Null means it has not gone out; the sender only ever looks at nulls, so it cannot send twice.';
comment on column public.show_reservations.reminder_soon_at is
  'When the 2-hours-before reminder was sent.';

/**
 * Who is due a reminder right now, and which one.
 *
 * Two kinds:
 *  - 'morning': the show is today and it is on or after 9am New York.
 *  - 'soon':    the show starts in the next 2 and a half hours.
 *
 * The window is wide (90 minutes to 2.5 hours) rather than exact, because the
 * sender is meant to run hourly and the show time varies by night: these rows
 * are 21:00 on most Saturdays and 21:30 on 2026-12-12. A tight "exactly 2
 * hours" test would miss a night whose time does not line up with the hour the
 * job happens to run.
 *
 * Only ever returns rows that have not had that reminder yet, are not
 * cancelled, and have an email. Service role only: it hands back guests'
 * email addresses.
 */
create or replace function public.malev_reminders_due()
returns table (
  reservation_id uuid,
  kind text,
  email text,
  name text,
  ticket_code text,
  ticket_serial integer,
  show_date text,
  show_time text,
  doors_time text,
  venue_name text,
  venue_address text
)
language sql
stable
security definer
set search_path = public
as $$
  with now_ny as (
    select (now() at time zone 'America/New_York') as ts
  ),
  joined as (
    select r.id, r.email, r.name, r.ticket_code, r.ticket_serial,
           r.reminder_morning_at, r.reminder_soon_at,
           s.show_date, s.show_time, s.doors_time, s.venue_name, s.venue_address,
           (s.show_date || ' ' || coalesce(nullif(btrim(s.show_time), ''), '21:00'))::timestamp as starts_at
    from public.show_reservations r
    join public.audience_shows s on s.id = r.show_id
    where public.is_malev_show_title(s.title)
      and coalesce(s.is_active, true) = true
      and coalesce(s.status, 'active') <> 'cancelled'
      and r.cancelled_at is null
      and nullif(btrim(coalesce(r.email, '')), '') is not null
  )
  select j.id, 'morning', j.email, j.name, j.ticket_code, j.ticket_serial,
         j.show_date, j.show_time, j.doors_time, j.venue_name, j.venue_address
  from joined j, now_ny n
  where j.reminder_morning_at is null
    and j.show_date = n.ts::date::text
    and n.ts::time >= time '09:00'
  union all
  select j.id, 'soon', j.email, j.name, j.ticket_code, j.ticket_serial,
         j.show_date, j.show_time, j.doors_time, j.venue_name, j.venue_address
  from joined j, now_ny n
  where j.reminder_soon_at is null
    and j.starts_at > n.ts
    and j.starts_at <= n.ts + interval '2 hours 30 minutes';
$$;

revoke all on function public.malev_reminders_due() from public, anon, authenticated;
grant execute on function public.malev_reminders_due() to service_role;

/** Mark one reminder as sent, so it is never sent twice. Service role only. */
create or replace function public.mark_malev_reminder_sent(p_id uuid, p_kind text)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  if p_kind = 'morning' then
    update public.show_reservations
      set reminder_morning_at = coalesce(reminder_morning_at, now())
    where id = p_id;
  elsif p_kind = 'soon' then
    update public.show_reservations
      set reminder_soon_at = coalesce(reminder_soon_at, now())
    where id = p_id;
  end if;
end $$;

revoke all on function public.mark_malev_reminder_sent(uuid, text) from public, anon, authenticated;
grant execute on function public.mark_malev_reminder_sent(uuid, text) to service_role;
