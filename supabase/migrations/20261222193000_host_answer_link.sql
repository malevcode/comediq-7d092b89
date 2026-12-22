-- comediq.com/c/<code>: a host answers for their own mics with a tap, no login.
-- Add-only: new columns, new functions, one trigger. Nothing here removes a row.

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

/** What the link shows. No phone, no email. Null for a code that is not real. */
create or replace function public.host_link_load(p_code text)
returns jsonb language plpgsql security definer set search_path = public as $$
declare
  v_host mic_host_people%rowtype;
  v_today date := (now() at time zone 'America/New_York')::date;
begin
  if length(coalesce(p_code, '')) <> 12 then return null; end if;
  select * into v_host from mic_host_people where check_code = p_code;
  if not found then return null; end if;
  update host_checks set opened_at = coalesce(opened_at, now())
  where id = (select id from host_checks where host_id = v_host.id and sent_at > now() - interval '45 days' order by sent_at desc limit 1);
  return jsonb_build_object(
    'ig', v_host.instagram, 'has_phone', v_host.phone is not null, 'has_email', v_host.email is not null,
    'mics', coalesce((select jsonb_agg(jsonb_build_object(
        'id', m.unique_identifier, 'name', m.open_mic, 'day', m.day, 'time', m.start_time, 'venue', m.venue_name,
        'frequency', m.frequency, 'custom', m.frequency_custom_text,
        'off', (select jsonb_agg(s.skip_date order by s.skip_date) from mic_skips s where s.mic_id = m.unique_identifier and s.skip_date between v_today and v_today + 21)))
      from mic_host_links l join open_mics_historical m on m.unique_identifier = l.mic_id and m.active
      where l.host_id = v_host.id), '[]'::jsonb));
end $$;

/**
 * The host's answer. p_shown: how many nights they were asked about.
 * p_off: the ones they said are off, [{"mic","date"}]. A night already marked
 * off stays off; to bring one back the host writes a note.
 */
create or replace function public.host_link_answer(p_code text, p_shown int, p_off jsonb default '[]'::jsonb, p_over boolean default false)
returns jsonb language plpgsql security definer set search_path = public as $$
declare
  v_host uuid;
  v_row host_checks%rowtype;
  v_today date := (now() at time zone 'America/New_York')::date;
  v_off int; v_reply text; v_mic text;
begin
  select id into v_host from mic_host_people where check_code = p_code and length(p_code) = 12;
  if not found then raise exception 'That link does not work any more'; end if;
  if jsonb_typeof(p_off) <> 'array' or jsonb_array_length(p_off) > 300 then raise exception 'That did not save'; end if;

  select count(*) into v_off from (
    select distinct l.mic_id, o->>'date' from jsonb_array_elements(p_off) o
    join mic_host_links l on l.host_id = v_host and l.mic_id = o->>'mic'
    join open_mics_historical m on m.unique_identifier = l.mic_id and m.active
    where (o->>'date')::date between v_today and v_today + 21 and trim(to_char((o->>'date')::date, 'Day')) ilike trim(m.day)) x;
  v_reply := case when p_over then 'over' when v_off > 0 and v_off >= coalesce(p_shown, 0) then 'skip' when v_off > 0 then 'some' else 'on' end;

  if not p_over then
    insert into mic_skips (mic_id, skip_date, reason, source)
      select distinct l.mic_id, (o->>'date')::date, 'Host marked it off', 'host' from jsonb_array_elements(p_off) o
      join mic_host_links l on l.host_id = v_host and l.mic_id = o->>'mic'
      join open_mics_historical m on m.unique_identifier = l.mic_id and m.active
      where (o->>'date')::date between v_today and v_today + 21 and trim(to_char((o->>'date')::date, 'Day')) ilike trim(m.day)
      on conflict (mic_id, skip_date) do nothing;
    update open_mics_historical m set last_confirmed_at = now()
    where m.active and m.unique_identifier in (select l.mic_id from mic_host_links l where l.host_id = v_host);
  end if;

  select * into v_row from host_checks where host_id = v_host and sent_at > now() - interval '45 days' order by sent_at desc limit 1 for update;
  if found then
    update host_checks set reply = v_reply, replied_at = coalesce(replied_at, now()), link_at = now(),
      opened_at = coalesce(opened_at, now()), followup_at = coalesce(followup_at, now())
    where id = v_row.id;
    if v_reply in ('on', 'some') then
      insert into mic_confirmations (mic_unique_identifier, user_id, month)
      select l.mic_id, v_row.user_id, to_char(now(), 'YYYY-MM') from mic_host_links l
      join open_mics_historical m on m.unique_identifier = l.mic_id and m.active where l.host_id = v_host
      on conflict (mic_unique_identifier, month) do nothing;
    end if;
    -- The same one point the helper gets for logging an answer by hand.
    if v_row.reply is null then
      select mic_id into v_mic from mic_host_links where host_id = v_host limit 1;
      if v_mic is not null then perform award_mic_point(v_row.user_id, v_mic, 'confirm', 1); end if;
    end if;
  end if;
  return jsonb_build_object('reply', v_reply, 'off', v_off);
end $$;

/** After the answer, all optional: how to reach them, and anything wrong on the listing. */
create or replace function public.host_link_extra(p_code text, p_phone text default null, p_email text default null, p_note text default null)
returns void language plpgsql security definer set search_path = public as $$
declare
  v_host uuid;
  v_phone text := host_phone_e164(p_phone);
  v_email text := nullif(lower(btrim(coalesce(p_email, ''))), '');
  v_note text := nullif(btrim(left(coalesce(p_note, ''), 1000)), '');
begin
  select id into v_host from mic_host_people where check_code = p_code and length(p_code) = 12;
  if not found then raise exception 'That link does not work any more'; end if;
  if btrim(coalesce(p_phone, '')) <> '' and v_phone is null then raise exception 'That phone number does not look right'; end if;
  if v_email is not null and v_email !~ '^[^@\s]+@[^@\s]+\.[a-z]{2,}$' then raise exception 'That email does not look right'; end if;
  update mic_host_people set
    phone = coalesce(v_phone, phone), monthly_text_ok_at = case when v_phone is not null then now() else monthly_text_ok_at end,
    email = coalesce(v_email, email), email_added_at = case when v_email is not null then now() else email_added_at end, updated_at = now()
  where id = v_host and (v_phone is not null or v_email is not null);
  if v_note is not null then
    update host_checks set note = v_note, change_open_at = now(), change_done_at = null
    where id = (select id from host_checks where host_id = v_host and sent_at > now() - interval '45 days' order by sent_at desc limit 1);
  end if;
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
revoke all on function public.host_link_load(text), public.host_link_answer(text, int, jsonb, boolean), public.host_link_extra(text, text, text, text) from public;
grant execute on function public.host_link_load(text), public.host_link_answer(text, int, jsonb, boolean), public.host_link_extra(text, text, text, text) to anon, authenticated;
