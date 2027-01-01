-- Show mics: a show that becomes an open mic when it ends (1 hour recommended). Add-only.

alter table public.audience_shows add column if not exists show_mic_id text;
alter table public.open_mics_historical add column if not exists show_id uuid;
comment on column public.open_mics_historical.show_id is 'Set on show mics: the audience_shows row this mic follows.';

-- One tap: list (or re-time) the mic that follows a show. p_end is when the show ends,
-- p_minutes is how long the mic runs.
create or replace function public.make_show_mic(p_show_id uuid, p_end time, p_minutes integer default 60)
returns text
language plpgsql
security definer
set search_path = public
as $$
declare
  s public.audience_shows;
  near public.open_mics_historical;  -- another mic at the same venue, for area and map pin
  v_id text;
  v_date date;
  v_start text := to_char(p_end, 'FMHH12:MI AM');
  v_end text := to_char(p_end + make_interval(mins => p_minutes), 'FMHH12:MI AM');
  v_name text;
  v_weekly boolean;
begin
  select * into s from public.audience_shows where id = p_show_id for update;
  if not found or auth.uid() is null or (s.submitted_by is distinct from auth.uid() and not public.motd_is_admin()) then
    raise exception 'Only the person who listed this show can make it a show mic.';
  end if;
  if p_end is null then raise exception 'Add the time the show ends.'; end if;
  if p_minutes is null or p_minutes < 15 or p_minutes > 240 then
    raise exception 'The mic can run from 15 minutes to 4 hours.';
  end if;

  v_date := s.show_date::date;
  v_weekly := coalesce(s.is_recurring, false) and coalesce(s.recurrence_pattern, '') ilike 'weekly';
  v_name := regexp_replace(to_char(p_end, 'FMHH12:MI'), ':00$', '') || ' ' || s.venue_name || ' Show Mic';

  select m.unique_identifier into v_id from public.open_mics_historical m
   where m.unique_identifier = s.show_mic_id;
  if v_id is not null then
    update public.open_mics_historical
       set open_mic = v_name, start_time = v_start, latest_end_time = v_end,
           default_total_spots = p_minutes / 5, active = true
     where unique_identifier = v_id;
    return v_id;
  end if;

  select * into near from public.open_mics_historical m
   where lower(trim(m.venue_name)) = lower(trim(s.venue_name)) order by m.active desc limit 1;

  v_id := gen_random_uuid()::text;
  insert into public.open_mics_historical
    (unique_identifier, show_id, creator_id, status, active, open_mic, day, start_time, latest_end_time,
     venue_name, location, borough, neighborhood, city, latitude, longitude,
     frequency, frequency_custom_text, signup_method, signup_enabled, slots_enabled,
     slot_duration_minutes, default_total_spots, stage_time, sign_up_instructions, hosts_organizers)
  values
    (v_id, s.id, coalesce(s.submitted_by, auth.uid()), 'trial', true, v_name, to_char(v_date, 'FMDay'), v_start, v_end,
     s.venue_name, coalesce(s.venue_address, near.location), coalesce(s.borough, near.borough), near.neighborhood,
     coalesce(near.city, 'New York'), coalesce(s.latitude, near.latitude), coalesce(s.longitude, near.longitude),
     (case when v_weekly then 'weekly' else 'one_off' end)::public.mic_frequency,
     case when v_weekly then null else 'dates ' || v_date end,
     'comediq_slots', true, true, 5, p_minutes / 5, '5 minutes',
     'Show mic: this show becomes an open mic. Sign up on Comediq.', s.host_name);

  insert into public.mic_hosts (user_id, mic_id, is_verified)
  values (coalesce(s.submitted_by, auth.uid()), v_id, true);

  update public.audience_shows set show_mic_id = v_id where id = s.id;
  return v_id;
end;
$$;

-- Show mics get Mic of the Day free when nobody else holds that date.
create or replace function public.show_mic_of_the_day(p_show_id uuid)
returns date
language plpgsql
security definer
set search_path = public
as $$
declare
  s public.audience_shows;
  r record;
  c public.mic_of_the_day_config;
  v_date date;
begin
  select * into s from public.audience_shows where id = p_show_id;
  if not found or auth.uid() is null or (s.submitted_by is distinct from auth.uid() and not public.motd_is_admin()) then
    raise exception 'Only the person who listed this show can do that.';
  end if;
  if s.show_mic_id is null then raise exception 'Make it a show mic first.'; end if;

  v_date := s.show_date::date;
  select * into c from public.mic_of_the_day_config limit 1;
  if v_date < public.motd_today() or v_date > public.motd_today() + c.days_ahead then
    raise exception 'Mic of the Day opens % days before the show.', c.days_ahead;
  end if;

  perform pg_advisory_xact_lock(8675309, (v_date - date '2000-01-01'));
  select * into r from public.motd_resolve(v_date);
  if r.mic_id = s.show_mic_id then return v_date; end if;
  if r.state is distinct from 'open' then
    raise exception 'Mic of the Day is already taken for that date. Your show mic is still listed.';
  end if;

  insert into public.mic_of_the_day_entries
    (target_date, mic_id, host_user_id, status, source, price_paid_cents, live_from)
  values (v_date, s.show_mic_id, auth.uid(), 'won', 'free', 0, now());
  return v_date;
end;
$$;

revoke all on function public.make_show_mic(uuid, time, integer) from public, anon;
revoke all on function public.show_mic_of_the_day(uuid) from public, anon;
grant execute on function public.make_show_mic(uuid, time, integer) to authenticated;
grant execute on function public.show_mic_of_the_day(uuid) to authenticated;
