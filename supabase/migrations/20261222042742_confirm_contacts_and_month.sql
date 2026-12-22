-- /confirm: one tap sends, contacts from replies, and a page of numbers per month.
-- Add-only. host_check_board stays as it was; the page now reads host_check_board_v2.

-- Not text_consent_at: that is the WEEKLY text on the host form. A host who
-- gives a number in a DM was promised one text a month, so it is kept apart
-- and the weekly sender never picks it up.
alter table public.mic_host_people add column if not exists monthly_text_ok_at timestamptz;
alter table public.mic_host_people add column if not exists email_added_at timestamptz;
comment on column public.mic_host_people.monthly_text_ok_at is
  'Gave a number in reply to a DM that promised ONE text a month. Not consent to the weekly text.';

-- New mics are counted by submission_date, which some inserts leave empty.
create or replace function public.stamp_mic_added()
returns trigger language plpgsql set search_path = public as $$
begin
  if nullif(btrim(new.submission_date), '') is null then new.submission_date := now()::text; end if;
  return new;
end $$;
create trigger stamp_mic_added before insert on public.open_mics_historical
  for each row execute function public.stamp_mic_added();

/** The first board plus nights already known to be off, whether we hold a number, and my sends today. */
create or replace function public.host_check_board_v2()
returns jsonb language plpgsql stable security definer set search_path = public as $$
declare
  v_user uuid := auth.uid();
  v_today date := (now() at time zone 'America/New_York')::date;
begin
  if v_user is null then raise exception 'Sign in first'; end if;
  return jsonb_build_object(
    'hosts', coalesce((
      select jsonb_agg(jsonb_build_object(
        'id', h.id, 'ig', h.instagram, 'name', h.name,
        'has_phone', h.phone is not null, 'has_email', h.email is not null,
        'taken', host_check_taken(h.id, v_user),
        'backup', not exists (
          select 1 from mic_host_links l
          join open_mics_historical m on m.unique_identifier = l.mic_id and m.active and m.city = 'New York'
          where l.host_id = h.id and not exists (
            select 1 from mic_host_links o where o.mic_id = l.mic_id and o.host_id <> l.host_id
              and ((o.role = 'contact' and l.role <> 'contact') or (o.role = l.role and o.host_id < l.host_id)))),
        'mics', x.mics))
      from mic_host_people h
      join lateral (
        select jsonb_agg(jsonb_build_object(
          'id', m.unique_identifier, 'name', m.open_mic, 'day', m.day, 'time', m.start_time,
          'venue', m.venue_name, 'frequency', m.frequency, 'custom', m.frequency_custom_text,
          'off', (select jsonb_agg(s.skip_date order by s.skip_date) from mic_skips s
                  where s.mic_id = m.unique_identifier and s.skip_date between v_today and v_today + 21))) as mics
        from mic_host_links l
        join open_mics_historical m on m.unique_identifier = l.mic_id
        where l.host_id = h.id and m.active and m.city = 'New York'
      ) x on x.mics is not null
      where h.instagram is not null), '[]'::jsonb),
    'mine', coalesce((
      select jsonb_agg(to_jsonb(c) - 'user_id' order by c.sent_at desc)
      from host_checks c where c.user_id = v_user and c.sent_at > now() - interval '30 days'), '[]'::jsonb),
    'sent_today', (select count(*) from host_checks where user_id = v_user and sent_at > now() - interval '1 day'),
    'sent', (select count(distinct host_id) from host_checks where sent_at > now() - interval '21 days'),
    'answered', (select count(distinct host_id) from host_checks where sent_at > now() - interval '21 days' and reply is not null),
    'helpers', (select count(distinct user_id) from host_checks where sent_at > now() - interval '21 days'));
end $$;

/** "I did not actually send that one." Back in line, still held by me. */
create or replace function public.host_check_undo(p_host uuid)
returns boolean language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is null then raise exception 'Sign in first'; end if;
  update host_checks set sent_at = null, claimed_at = now()
  where id = (select id from host_checks where host_id = p_host and user_id = auth.uid() and reply is null
              and sent_at > now() - interval '1 day' order by sent_at desc limit 1);
  return found;
end $$;

/** A number or email the host gave me. Never replaces one on file unless an admin does it. */
create or replace function public.host_check_contact(p_host uuid, p_phone text default null, p_email text default null)
returns jsonb language plpgsql security definer set search_path = public as $$
declare
  v_admin boolean := coalesce(has_role(auth.uid(), 'admin'::app_role), false) or is_current_user_admin();
  v_phone text := host_phone_e164(p_phone);
  v_email text := nullif(lower(btrim(coalesce(p_email, ''))), '');
  v_old mic_host_people%rowtype;
  v_p boolean; v_e boolean;
begin
  if auth.uid() is null then raise exception 'Sign in first'; end if;
  if not exists (select 1 from host_checks where host_id = p_host and user_id = auth.uid() and sent_at > now() - interval '30 days') then
    raise exception 'You have not messaged this host';
  end if;
  if btrim(coalesce(p_phone, '')) <> '' and v_phone is null then raise exception 'That phone number does not look right'; end if;
  if v_email is not null and v_email !~ '^[^@\s]+@[^@\s]+\.[a-z]{2,}$' then raise exception 'That email does not look right'; end if;
  select * into v_old from mic_host_people where id = p_host for update;
  v_p := v_phone is not null and (v_old.phone is null or v_admin);
  v_e := v_email is not null and (v_old.email is null or v_admin);
  update mic_host_people set
    phone = case when v_p then v_phone else phone end,
    monthly_text_ok_at = case when v_p then now() else monthly_text_ok_at end,
    email = case when v_e then v_email else email end,
    email_added_at = case when v_e then now() else email_added_at end,
    updated_at = now()
  where id = p_host and (v_p or v_e);
  -- Now that we can reach them, the next message (signup) is due.
  if v_p or v_e then
    update host_checks set followup_at = null where host_id = p_host and user_id = auth.uid() and sent_at > now() - interval '30 days';
  end if;
  return jsonb_build_object('phone', v_p, 'email', v_e);
end $$;

/** One month in numbers, p_month 'YYYY-MM'. Answers count toward the month the message was sent. */
create or replace function public.host_check_month(p_month text)
returns jsonb language plpgsql stable security definer set search_path = public as $$
declare
  a timestamptz; b timestamptz; v_admin boolean;
begin
  if auth.uid() is null then raise exception 'Sign in first'; end if;
  if p_month !~ '^\d{4}-(0[1-9]|1[0-2])$' then raise exception 'Bad month'; end if;
  v_admin := coalesce(has_role(auth.uid(), 'admin'::app_role), false) or is_current_user_admin();
  a := (p_month || '-01')::timestamp at time zone 'America/New_York';
  b := ((p_month || '-01')::timestamp + interval '1 month') at time zone 'America/New_York';
  return (
    with asked as (
      select c.host_id, bool_or(c.reply is not null) as answered, (array_agg(c.reply order by c.replied_at desc nulls last))[1] as reply
      from host_checks c where c.sent_at >= a and c.sent_at < b group by c.host_id),
    asked_mics as (
      select l.mic_id, bool_or(k.answered) as answered from asked k join mic_host_links l on l.host_id = k.host_id
      join open_mics_historical m on m.unique_identifier = l.mic_id and m.city = 'New York'
      where m.active or m.inactive_at >= a group by l.mic_id),
    first_shows as (
      select lower(btrim(title)) t, lower(btrim(coalesce(venue_name, ''))) v, min(created_at) as at, bool_or(source is null) as ours, min(title) as title, min(venue_name) as venue
      from audience_shows group by 1, 2)
    select jsonb_build_object(
      'hosts_total', (select count(distinct l.host_id) from mic_host_links l join open_mics_historical m on m.unique_identifier = l.mic_id and m.active and m.city = 'New York'),
      'mics_total', (select count(*) from open_mics_historical where active and city = 'New York'),
      'hosts_messaged', (select count(*) from asked), 'hosts_answered', (select count(*) from asked where answered),
      'mics_messaged', (select count(*) from asked_mics), 'mics_answered', (select count(*) from asked_mics where answered),
      'replies', (select coalesce(jsonb_object_agg(reply, n), '{}'::jsonb) from (select reply, count(*) n from asked where reply is not null group by 1) r),
      'mics_confirmed', (select count(*) from mic_confirmations where month = p_month),
      'phones', (select count(*) from mic_host_people where monthly_text_ok_at >= a and monthly_text_ok_at < b),
      'emails', (select count(*) from mic_host_people where email_added_at >= a and email_added_at < b),
      'nights_off', (select count(*) from mic_skips where to_char(skip_date, 'YYYY-MM') = p_month),
      'new_mics', (select coalesce(jsonb_agg(jsonb_build_object('name', open_mic, 'venue', venue_name, 'day', day, 'slug', slug) order by submission_date desc), '[]'::jsonb)
        from open_mics_historical where active and coalesce(status::text, 'verified') <> 'pending' and left(submission_date, 7) = p_month),
      'cancelled', (select coalesce(jsonb_agg(jsonb_build_object('name', open_mic, 'venue', venue_name, 'day', day, 'note', inactive_note) order by inactive_at desc), '[]'::jsonb)
        from open_mics_historical where active is not true and inactive_at >= a and inactive_at < b and coalesce(inactive_reason, '') <> 'removed_from_list'),
      'mics_changed', (select count(distinct mic_unique_identifier) from mic_edit_history where created_at >= a and created_at < b and field_name in ('day','start_time','venue_name','location','cost')),
      'new_shows_ours', (select coalesce(jsonb_agg(jsonb_build_object('name', title, 'venue', venue) order by at desc), '[]'::jsonb) from first_shows where ours and at >= a and at < b),
      'new_shows_clubs', (select count(*) from first_shows where not ours and at >= a and at < b),
      'signups', (select count(*) from mic_signups where created_at >= a and created_at < b),
      'signup_mics', (select count(distinct e.mic_id) from mic_signups s join mic_signup_events e on e.id = s.event_id where s.created_at >= a and s.created_at < b),
      'checkins', (select count(*) from user_mic_checkins where checked_in_at >= a and checked_in_at < b),
      'mics_claimed', (select count(distinct mic_id) from mic_hosts where created_at >= a and created_at < b),
      'helpers', (select coalesce(jsonb_agg(h order by (h->>'sent')::int desc), '[]'::jsonb) from (
        select jsonb_build_object('name', coalesce(nullif(btrim(p.stage_name), ''), nullif(btrim(p.username), ''), 'A helper'), 'me', c.user_id = auth.uid(),
          'sent', count(distinct c.host_id), 'answered', count(distinct c.host_id) filter (where c.reply is not null)) h
        from host_checks c left join profiles p on p.user_id = c.user_id
        where c.sent_at >= a and c.sent_at < b group by c.user_id, p.stage_name, p.username order by count(distinct c.host_id) desc limit 10) t),
      'new_accounts', case when v_admin then (select count(*) from profiles where created_at >= a and created_at < b) end)
  );
end $$;

revoke all on function public.stamp_mic_added() from public, anon, authenticated;
revoke all on function public.host_check_board_v2(), public.host_check_undo(uuid), public.host_check_contact(uuid, text, text), public.host_check_month(text) from public, anon;
grant execute on function public.host_check_board_v2(), public.host_check_undo(uuid), public.host_check_contact(uuid, text, text), public.host_check_month(text) to authenticated;
