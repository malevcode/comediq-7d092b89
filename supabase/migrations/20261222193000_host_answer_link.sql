-- comediq.com/confirm/<code>: a host answers for their own mics with a tap, no login.
-- Add-only: new columns, one new table, new functions, one trigger. Nothing here removes a row.

-- A short code, separate from confirm_token on purpose. confirm_token opens a
-- page that shows the host's phone and email; this one never returns either, so
-- it is safe for any helper to paste into a DM.
alter table public.mic_host_people add column if not exists check_code text not null
  default translate(encode(extensions.gen_random_bytes(9), 'base64'), '+/', 'xy');
create unique index if not exists mic_host_people_check_code_key on public.mic_host_people (check_code);

alter table public.host_checks add column if not exists opened_at timestamptz;
alter table public.host_checks add column if not exists link_at timestamptz;
comment on column public.host_checks.link_at is 'The host answered this one themselves, on their link or their listing.';

/** The code for a host I am holding or have messaged. Capped, so nobody can collect them all. */
create or replace function public.host_check_link(p_host uuid)
returns text language plpgsql stable security definer set search_path = public as $$
begin
  if auth.uid() is null then raise exception 'Sign in first'; end if;
  if not exists (select 1 from host_checks where host_id = p_host and user_id = auth.uid() and gone_at is null
      and ((sent_at is null and released_at is null) or sent_at > now() - interval '45 days')) then
    raise exception 'You are not holding this host';
  end if;
  if (select count(distinct host_id) from host_checks where user_id = auth.uid() and claimed_at > now() - interval '1 day') > 120 then
    raise exception 'That is a lot of hosts for one day. Try again tomorrow.';
  end if;
  return (select check_code from mic_host_people where id = p_host);
end $$;

-- One row per host and mic: the last thing the host said about it on their link.
create table if not exists public.host_mic_answers (
  host_id uuid not null references public.mic_host_people(id),
  mic_id text not null references public.open_mics_historical(unique_identifier),
  answer text not null check (answer in ('on', 'some', 'skip', 'over')),
  reason text,          -- why it is over, one of the /cancelled reasons
  why text,             -- in the host's words
  first_at timestamptz not null default now(),
  answered_at timestamptz not null default now(),
  primary key (host_id, mic_id)
);
alter table public.host_mic_answers enable row level security;
revoke all on public.host_mic_answers from anon, authenticated;
-- No policies on purpose: only the functions below read or write it.

/** Answers count from the DM they reply to. No DM on file: the last 20 days. */
create or replace function public.host_link_since(p_host uuid)
returns timestamptz language sql stable security definer set search_path = public as $$
  select coalesce((select max(sent_at) from host_checks where host_id = p_host and sent_at > now() - interval '45 days'), now() - interval '20 days');
$$;

/** What the link shows. No name, phone or email. Null for a code that is not real. */
create or replace function public.host_link_load(p_code text)
returns jsonb language plpgsql security definer set search_path = public as $$
declare
  v_host mic_host_people%rowtype;
  v_today date := (now() at time zone 'America/New_York')::date;
  v_since timestamptz;
begin
  if length(coalesce(p_code, '')) <> 12 then return null; end if;
  select * into v_host from mic_host_people where check_code = p_code;
  if not found then return null; end if;
  v_since := host_link_since(v_host.id);
  update host_checks set opened_at = coalesce(opened_at, now())
  where id = (select id from host_checks where host_id = v_host.id and sent_at > now() - interval '45 days' order by sent_at desc limit 1);
  return jsonb_build_object(
    'ig', v_host.instagram, 'has_name', nullif(btrim(v_host.name), '') is not null,
    'has_phone', v_host.phone is not null, 'has_email', v_host.email is not null,
    'mics', coalesce((select jsonb_agg(jsonb_build_object(
        'id', m.unique_identifier, 'name', m.open_mic, 'day', m.day, 'time', m.start_time, 'venue', m.venue_name,
        'frequency', m.frequency, 'custom', m.frequency_custom_text,
        'done', exists (select 1 from host_mic_answers a where a.host_id = v_host.id and a.mic_id = m.unique_identifier and a.answered_at > v_since),
        'off', (select jsonb_agg(s.skip_date order by s.skip_date) from mic_skips s where s.mic_id = m.unique_identifier and s.skip_date between v_today and v_today + 45)))
      from mic_host_links l join open_mics_historical m on m.unique_identifier = l.mic_id and m.active
      where l.host_id = v_host.id), '[]'::jsonb));
end $$;

/**
 * Saves one mic or many: [{"mic","off":["2026-12-29"],"shown":6,"why","over":true,"reason"}].
 * Only this host's running mics count. A night already off stays off. "over"
 * never takes a mic down by itself: an admin sees it on /cancelled first.
 * The DM counts as answered once every mic has an answer. Returns how many are left.
 */
create or replace function public.host_link_answer(p_code text, p_answers jsonb)
returns jsonb language plpgsql security definer set search_path = public as $$
declare
  v_host uuid;
  v_row host_checks%rowtype;
  v_today date := (now() at time zone 'America/New_York')::date;
  v_since timestamptz; v_left int; v_reply text; v_mic text; a jsonb; v_off date[]; v_why text; v_answer text; v_saved int := 0;
begin
  select id into v_host from mic_host_people where check_code = p_code and length(p_code) = 12;
  if not found then raise exception 'That link does not work any more'; end if;
  if jsonb_typeof(p_answers) is distinct from 'array' or jsonb_array_length(p_answers) > 100 or length(p_answers::text) > 60000 then raise exception 'That did not save'; end if;
  v_since := host_link_since(v_host);
  select * into v_row from host_checks where host_id = v_host and sent_at > now() - interval '45 days' order by sent_at desc limit 1 for update;

  for a in select * from jsonb_array_elements(p_answers) loop
    v_mic := (select l.mic_id from mic_host_links l join open_mics_historical m on m.unique_identifier = l.mic_id and m.active
      where l.host_id = v_host and l.mic_id = a->>'mic');
    continue when v_mic is null;
    v_why := nullif(btrim(left(coalesce(a->>'why', ''), 300)), '');
    select coalesce(array_agg(distinct x.d), '{}') into v_off from (
      select o::date as d from jsonb_array_elements_text(case when jsonb_typeof(a->'off') = 'array' then a->'off' else '[]'::jsonb end) o) x
      join open_mics_historical m on m.unique_identifier = v_mic
      where x.d between v_today and v_today + 45 and trim(to_char(x.d, 'Day')) ilike trim(m.day);
    v_answer := case when (a->>'over')::boolean is true then 'over'
      when cardinality(v_off) > 0 and cardinality(v_off) >= coalesce((a->>'shown')::int, 0) then 'skip'
      when cardinality(v_off) > 0 then 'some' else 'on' end;

    insert into host_mic_answers (host_id, mic_id, answer, reason, why) values (v_host, v_mic, v_answer,
      case when v_answer = 'over' and a->>'reason' in ('host_stopped', 'cancelled_by_venue', 'venue_closed', 'low_turnout', 'moved', 'other') then a->>'reason' end, v_why)
      on conflict (host_id, mic_id) do update set answer = excluded.answer, reason = excluded.reason, why = excluded.why, answered_at = now(),
        first_at = case when host_mic_answers.answered_at > v_since then host_mic_answers.first_at else now() end;
    v_saved := v_saved + 1;
    continue when v_answer = 'over';

    insert into mic_skips (mic_id, skip_date, reason, source)
      select v_mic, d, coalesce(v_why, 'Host marked it off'), 'host' from unnest(v_off) d on conflict (mic_id, skip_date) do nothing;
    update open_mics_historical set last_confirmed_at = now() where unique_identifier = v_mic;
    if v_row.id is not null and v_answer in ('on', 'some') then
      insert into mic_confirmations (mic_unique_identifier, user_id, month) values (v_mic, v_row.user_id, to_char(now(), 'YYYY-MM'))
        on conflict (mic_unique_identifier, month) do nothing;
    end if;
  end loop;

  select count(*) filter (where h.mic_id is null),
    case when bool_and(h.answer = 'over') then 'over' when bool_and(h.answer = 'on') then 'on' when bool_and(h.answer in ('skip', 'over')) then 'skip' else 'some' end
  into v_left, v_reply
  from mic_host_links l join open_mics_historical m on m.unique_identifier = l.mic_id and m.active
  left join host_mic_answers h on h.host_id = v_host and h.mic_id = l.mic_id and h.answered_at > v_since
  where l.host_id = v_host;

  if v_row.id is not null and v_saved > 0 then
    update host_checks set opened_at = coalesce(opened_at, now()), link_at = case when v_left = 0 then now() else link_at end,
      reply = case when v_left = 0 then v_reply else reply end,
      replied_at = case when v_left = 0 then coalesce(replied_at, now()) else replied_at end,
      followup_at = case when v_left = 0 then coalesce(followup_at, now()) else followup_at end
    where id = v_row.id;
    -- The same one point the helper gets for logging an answer by hand.
    if v_left = 0 and v_row.reply is null then
      perform award_mic_point(v_row.user_id, (select min(mic_id) from host_mic_answers where host_id = v_host), 'confirm', 1);
    end if;
  end if;
  return jsonb_build_object('saved', v_saved, 'left', v_left);
end $$;

/**
 * Page two, all optional. Fills in what we are missing. A link can be forwarded,
 * so it never overwrites a name, phone or email we already have; a new one goes
 * in the note, and a person checks it on /adminconfirm.
 */
create or replace function public.host_link_extra(p_code text, p_name text default null, p_phone text default null, p_email text default null, p_note text default null)
returns void language plpgsql security definer set search_path = public as $$
declare
  v_host mic_host_people%rowtype;
  v_name text := nullif(btrim(left(coalesce(p_name, ''), 80)), '');
  v_phone text := host_phone_e164(p_phone);
  v_email text := nullif(lower(btrim(left(coalesce(p_email, ''), 200))), '');
  v_note text;
begin
  select * into v_host from mic_host_people where check_code = p_code and length(p_code) = 12;
  if not found then raise exception 'That link does not work any more'; end if;
  if btrim(coalesce(p_phone, '')) <> '' and v_phone is null then raise exception 'That phone number does not look right'; end if;
  if v_email is not null and v_email !~ '^[^@\s]+@[^@\s]+\.[a-z]{2,}$' then raise exception 'That email does not look right'; end if;
  v_note := nullif(concat_ws(' ',
    case when v_name is not null and nullif(btrim(v_host.name), '') is not null and v_name <> v_host.name then 'Name: ' || v_name || '.' end,
    case when v_phone is not null and v_host.phone is not null and v_phone <> v_host.phone then 'New phone: ' || v_phone || '.' end,
    case when v_email is not null and v_host.email is not null and v_email <> lower(v_host.email) then 'New email: ' || v_email || '.' end,
    nullif(btrim(left(coalesce(p_note, ''), 1500)), '')), '');
  update mic_host_people set
    name = case when nullif(btrim(name), '') is null then coalesce(v_name, name) else name end,
    monthly_text_ok_at = case when phone is null and v_phone is not null then now() else monthly_text_ok_at end, phone = coalesce(phone, v_phone),
    email_added_at = case when email is null and v_email is not null then now() else email_added_at end, email = coalesce(email, v_email), updated_at = now()
  where id = v_host.id and (v_name is not null or v_phone is not null or v_email is not null);
  if v_note is not null then
    update host_checks set note = left(concat_ws(' ', note, v_note), 2000), change_open_at = now(), change_done_at = null
    where id = (select id from host_checks where host_id = v_host.id and sent_at > now() - interval '45 days' order by sent_at desc limit 1);
  end if;
end $$;

/** For /cancelled: every mic a host said is over, from a DM or mic by mic on their link, with why. */
create or replace function public.admin_mics_said_over()
returns jsonb language plpgsql stable security definer set search_path = public as $$
begin
  if not (has_role(auth.uid(), 'admin'::app_role) or is_current_user_admin()) then raise exception 'Admins only'; end if;
  return coalesce((select jsonb_agg(x.r order by x.at desc) from (
    select h.answered_at as at, jsonb_build_object('id', m.unique_identifier, 'name', m.open_mic, 'venue', m.venue_name, 'day', m.day,
      'time', m.start_time, 'ig', p.instagram, 'note', h.why, 'reason', h.reason, 'at', h.answered_at) as r
    from host_mic_answers h join mic_host_people p on p.id = h.host_id join open_mics_historical m on m.unique_identifier = h.mic_id and m.active
    where h.answer = 'over' and coalesce(m.last_confirmed_at, '-infinity') < h.answered_at
    union all
    select c.replied_at, jsonb_build_object('id', m.unique_identifier, 'name', m.open_mic, 'venue', m.venue_name, 'day', m.day,
      'time', m.start_time, 'ig', p.instagram, 'note', c.note, 'at', c.replied_at)
    from host_checks c join mic_host_people p on p.id = c.host_id join mic_host_links l on l.host_id = c.host_id
    join open_mics_historical m on m.unique_identifier = l.mic_id and m.active
    where c.reply = 'over' and coalesce(m.last_confirmed_at, '-infinity') < c.replied_at
      and not exists (select 1 from host_mic_answers h where h.host_id = c.host_id and h.mic_id = l.mic_id)) x), '[]'::jsonb);
end $$;

/** A verified host confirms on their own listing: that answers the DM too, when it is their only mic. */
create or replace function public.host_listing_answers_check()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if new.kind = 'host' then
    update host_checks c set reply = case when new.outcome = 'running' then 'on' else 'over' end, replied_at = now(), link_at = now()
    where c.reply is null and c.sent_at > now() - interval '45 days'
      and c.host_id in (select l.host_id from mic_host_links l where l.mic_id = new.mic_id)
      and not exists (select 1 from mic_host_links l join open_mics_historical m on m.unique_identifier = l.mic_id and m.active
        where l.host_id = c.host_id and l.mic_id <> new.mic_id);
  end if;
  return new;
end $$;
create trigger host_listing_answers_check after insert on public.mic_confirmation_log
  for each row execute function public.host_listing_answers_check();

revoke all on function public.host_listing_answers_check() from public, anon, authenticated;
revoke all on function public.host_check_link(uuid) from public, anon;
grant execute on function public.host_check_link(uuid) to authenticated;
revoke all on function public.host_link_since(uuid) from public, anon, authenticated;
revoke all on function public.admin_mics_said_over() from public, anon;
grant execute on function public.admin_mics_said_over() to authenticated;
revoke all on function public.host_link_load(text), public.host_link_answer(text, jsonb), public.host_link_extra(text, text, text, text, text) from public;
grant execute on function public.host_link_load(text), public.host_link_answer(text, jsonb), public.host_link_extra(text, text, text, text, text) to anon, authenticated;
