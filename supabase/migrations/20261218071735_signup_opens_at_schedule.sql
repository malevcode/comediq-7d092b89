-- Already live: applied 2026-12-18 as version 20261218071735. This file only
-- records it in the repo. Add-only, and safe to run again.
--
-- A mic can say when its signup opens ("noon, 3 days before"). New sheets get
-- that moment stamped on them, and signups before it are refused.

alter table public.open_mics_historical
  add column if not exists signup_opens_days_before integer,
  add column if not exists signup_opens_time time;

comment on column public.open_mics_historical.signup_opens_days_before is
  'Signup opens this many days before the mic date (with signup_opens_time, New York time). Null = open as soon as the sheet exists.';
comment on column public.open_mics_historical.signup_opens_time is
  'Clock time (New York) signup opens on that day, e.g. 12:00 for noon.';

create or replace function public.signup_opens_at_for(p_mic_id text, p_event_date text)
returns timestamptz
language sql
stable
security definer
set search_path = public
as $$
  select ((p_event_date::date - m.signup_opens_days_before) + m.signup_opens_time)
           at time zone 'America/New_York'
  from public.open_mics_historical m
  where m.unique_identifier::text = p_mic_id
    and m.signup_opens_days_before is not null
    and m.signup_opens_time is not null
    and p_event_date ~ '^\d{4}-\d{2}-\d{2}$';
$$;

grant execute on function public.signup_opens_at_for(text, text) to anon, authenticated, service_role;

create or replace function public.mic_signup_events_fill_opens_at()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if new.signup_opens_at is null then
    new.signup_opens_at := public.signup_opens_at_for(new.mic_id::text, new.event_date::text);
  end if;
  return new;
end;
$$;

do $$
begin
  if not exists (select 1 from pg_trigger where tgname = 'mic_signup_events_fill_opens_at' and tgrelid = 'public.mic_signup_events'::regclass) then
    create trigger mic_signup_events_fill_opens_at
      before insert on public.mic_signup_events
      for each row execute function public.mic_signup_events_fill_opens_at();
  end if;
end
$$;

create or replace function public.mic_signups_wait_for_open()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_opens timestamptz;
  v_mic text;
begin
  select e.signup_opens_at, e.mic_id::text into v_opens, v_mic
  from public.mic_signup_events e
  where e.id = new.event_id;

  if v_opens is not null and v_opens > now() and not public.is_mic_admin(v_mic) then
    raise exception 'Signup opens %.',
      to_char(v_opens at time zone 'America/New_York', 'FMDay, Mon FMDD "at" FMHH12:MI AM')
      using errcode = 'P0001', hint = 'signup_not_open_yet';
  end if;
  return new;
end;
$$;

do $$
begin
  if not exists (select 1 from pg_trigger where tgname = 'mic_signups_wait_for_open' and tgrelid = 'public.mic_signups'::regclass) then
    create trigger mic_signups_wait_for_open
      before insert on public.mic_signups
      for each row execute function public.mic_signups_wait_for_open();
  end if;
end
$$;
