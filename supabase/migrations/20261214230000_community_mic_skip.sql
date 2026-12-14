-- Anyone signed in can tell Comediq "this mic is not running this week".
-- Add-only: one new column on mic_skips and two new functions.
--
-- How it works
--   * skip_mic_night(mic)        adds a skip for the mic's next night (today counts).
--   * reconfirm_mic_night(mic)   the check button: removes skips that a USER tapped.
--   * A skip also ends by itself: mic_skips rows are dated, and nothing reads a past date.
--   * Skips set by a host or an admin are left alone by the check button.

alter table public.mic_skips
  add column if not exists source text not null default 'host';

comment on column public.mic_skips.source is
  'host = added by the mic creator, an admin or an import (the default). user_report = tapped by a signed-in comic.';

create or replace function public.skip_mic_night(p_mic_id text)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_user uuid := auth.uid();
  v_day text;
  v_dow int;
  v_today date := (now() at time zone 'America/New_York')::date;
  v_date date;
  v_id uuid;
  v_recent int;
begin
  if v_user is null then
    raise exception 'Authentication required';
  end if;

  select day into v_day
  from public.open_mics_historical
  where unique_identifier = p_mic_id and active;
  if not found then
    raise exception 'Mic not found';
  end if;

  v_dow := case lower(trim(v_day))
    when 'sunday' then 0 when 'monday' then 1 when 'tuesday' then 2
    when 'wednesday' then 3 when 'thursday' then 4 when 'friday' then 5
    when 'saturday' then 6 else null end;
  if v_dow is null then
    raise exception 'This mic has no weekday';
  end if;

  -- The next night this mic happens, counting today.
  v_date := v_today + ((v_dow - extract(dow from v_today)::int + 7) % 7);

  -- A simple brake so one account cannot blank out the whole list.
  select count(*) into v_recent
  from public.mic_skips
  where created_by = v_user and source = 'user_report'
    and created_at > now() - interval '1 day';
  if v_recent >= 10 then
    raise exception 'Too many skip reports today';
  end if;

  insert into public.mic_skips (mic_id, skip_date, reason, created_by, source)
  values (p_mic_id, v_date, 'Reported by a Comediq user', v_user, 'user_report')
  on conflict (mic_id, skip_date) do nothing
  returning id into v_id;

  return jsonb_build_object(
    'status', case when v_id is null then 'already_skipped' else 'skipped' end,
    'skip_date', v_date
  );
end;
$$;

create or replace function public.reconfirm_mic_night(p_mic_id text)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_user uuid := auth.uid();
  v_today date := (now() at time zone 'America/New_York')::date;
  v_cleared int;
begin
  if v_user is null then
    raise exception 'Authentication required';
  end if;

  delete from public.mic_skips
  where mic_id = p_mic_id
    and source = 'user_report'
    and skip_date >= v_today;
  get diagnostics v_cleared = row_count;

  return jsonb_build_object('status', 'reconfirmed', 'cleared', v_cleared);
end;
$$;

revoke all on function public.skip_mic_night(text) from public, anon;
revoke all on function public.reconfirm_mic_night(text) from public, anon;
grant execute on function public.skip_mic_night(text) to authenticated;
grant execute on function public.reconfirm_mic_night(text) to authenticated;
