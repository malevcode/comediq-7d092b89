-- 1. A report can say what is wrong and why. Signed-in only.
-- 2. Anybody can confirm a mic, signed in or not.
-- 3. Every signed-in confirm and every report earns that person 1 point, once per
--    mic per month for each, so the same tap cannot be farmed.
-- Add-only: two new tables and five new functions. report_mic, confirm_mic and
-- mic_confirmed_by are untouched.

create table if not exists public.mic_reports (
  id uuid primary key default gen_random_uuid(),
  mic_id text not null references public.open_mics_historical(unique_identifier),
  user_id uuid not null references auth.users(id),
  kind text not null check (kind in ('not_running', 'wrong_info', 'other')),
  message text,
  created_at timestamptz not null default now(),
  handled_at timestamptz,
  handled_by uuid
);
create index if not exists mic_reports_open_idx on public.mic_reports (created_at desc) where handled_at is null;
alter table public.mic_reports enable row level security;
revoke all on public.mic_reports from anon, authenticated;

-- One row per person per mic per month. mic_confirmations keeps only the first
-- person each month, so it could not say who else confirmed.
create table if not exists public.mic_confirm_taps (
  id uuid primary key default gen_random_uuid(),
  mic_id text not null references public.open_mics_historical(unique_identifier),
  month text not null,
  user_id uuid references auth.users(id),
  visitor text,               -- no account: a hash of the day and their network address, only for the daily limit
  counted boolean not null,   -- false when the host had told us it is over
  created_at timestamptz not null default now(),
  check ((user_id is null) <> (visitor is null)),
  unique (mic_id, month, user_id),
  unique (mic_id, visitor)
);
create index if not exists mic_confirm_taps_user_idx on public.mic_confirm_taps (user_id, created_at);
create index if not exists mic_confirm_taps_visitor_idx on public.mic_confirm_taps (visitor);
alter table public.mic_confirm_taps enable row level security;
revoke all on public.mic_confirm_taps from anon, authenticated;
grant select on public.mic_confirm_taps to authenticated;
create policy mic_confirm_taps_select_own on public.mic_confirm_taps for select to authenticated using (user_id = auth.uid());
-- People can see their own taps. Everything else goes through the functions below.

/**
 * Two people saying "not_running" in a month take a mic off the list, as before.
 * "wrong_info" and "other" just reach an admin. 1 point per mic per month.
 */
create or replace function public.report_mic_with_message(p_mic text, p_kind text, p_message text default null)
returns jsonb language plpgsql security definer set search_path = public as $$
declare
  v_user uuid := auth.uid();
  v_month text := to_char(now(), 'YYYY-MM');
  v_message text := nullif(btrim(left(coalesce(p_message, ''), 1000)), '');
  v_points int := 0; v_flag uuid; v_count int; v_status text := 'sent';
begin
  if v_user is null then raise exception 'Sign in to report a mic'; end if;
  if p_kind is null or p_kind not in ('not_running', 'wrong_info', 'other') then raise exception 'Pick what is wrong'; end if;
  if p_kind <> 'not_running' and v_message is null then raise exception 'Tell us what is wrong'; end if;
  if not exists (select 1 from open_mics_historical where unique_identifier = p_mic) then raise exception 'Mic not found'; end if;
  perform pg_advisory_xact_lock(hashtext('mic_report' || v_user::text));  -- a double tap waits its turn
  if (select count(*) from mic_reports where user_id = v_user and created_at > now() - interval '1 day') >= 20 then
    raise exception 'That is a lot of reports for one day. Try again tomorrow.';
  end if;
  if not exists (select 1 from point_transactions where user_id = v_user and mic_unique_identifier = p_mic and type = 'report' and to_char(created_at, 'YYYY-MM') = v_month) then
    v_points := 1;
    perform award_mic_point(v_user, p_mic, 'report', 1);
  end if;
  insert into mic_reports (mic_id, user_id, kind, message) values (p_mic, v_user, p_kind, v_message);
  if p_kind = 'not_running' then
    insert into mic_flags (mic_unique_identifier, user_id, month) values (p_mic, v_user, v_month)
      on conflict (mic_unique_identifier, user_id, month) do nothing returning id into v_flag;
    select count(distinct user_id) into v_count from mic_flags where mic_unique_identifier = p_mic and month = v_month;
    if v_flag is not null and v_count >= 2 then
      update open_mics_historical set active = false where unique_identifier = p_mic;
      v_status := 'deactivated';
    end if;
  end if;
  return jsonb_build_object('status', v_status, 'points', v_points);
end $$;

/**
 * Anybody can confirm. Signed in: 1 point, once per mic per month, even if
 * somebody else got there first. No account: it still counts, with no points.
 */
create or replace function public.confirm_mic_anyone(p_mic text)
returns jsonb language plpgsql security definer set search_path = public as $$
declare
  v_user uuid := auth.uid();
  v_month text := to_char(now(), 'YYYY-MM');
  v_headers jsonb := coalesce(nullif(current_setting('request.headers', true), ''), '{}')::jsonb;
  v_visitor text; v_last timestamptz; v_over boolean; v_tap uuid;
begin
  select last_confirmed_at into v_last from open_mics_historical where unique_identifier = p_mic and active;
  if not found then raise exception 'Mic not found'; end if;

  if v_user is null then
    v_visitor := md5(current_date::text || coalesce(v_headers->>'cf-connecting-ip', split_part(v_headers->>'x-forwarded-for', ',', 1), 'unknown'));
    if (select count(*) from mic_confirm_taps where visitor = v_visitor) >= 15
       or (select count(*) from mic_confirm_taps where visitor is not null and created_at > now() - interval '1 day') >= 300 then
      raise exception 'That is a lot of mics for one day. Sign in to confirm more.';
    end if;
  else
    if exists (select 1 from mic_confirm_taps where mic_id = p_mic and month = v_month and user_id = v_user)
       or exists (select 1 from point_transactions where user_id = v_user and mic_unique_identifier = p_mic and type = 'confirm' and to_char(created_at, 'YYYY-MM') = v_month) then
      return jsonb_build_object('status', 'already_confirmed', 'points', 0);
    end if;
    if (select count(*) from mic_confirm_taps where user_id = v_user and created_at > now() - interval '1 day') >= 30 then
      raise exception 'That is a lot of mics for one day. Try again tomorrow.';
    end if;
  end if;

  -- A comic does not outrank the host.
  v_over := exists (select 1 from host_mic_answers a where a.mic_id = p_mic and a.answer = 'over' and a.answered_at > coalesce(v_last, '-infinity'))
    or exists (select 1 from host_checks c join mic_host_links l on l.host_id = c.host_id
      where l.mic_id = p_mic and c.reply = 'over' and c.replied_at > coalesce(v_last, '-infinity')
        and not exists (select 1 from host_mic_answers a where a.mic_id = p_mic and a.host_id = c.host_id));
  insert into mic_confirm_taps (mic_id, month, user_id, visitor, counted) values (p_mic, v_month, v_user, v_visitor, not v_over)
    on conflict do nothing returning id into v_tap;
  if v_tap is null then return jsonb_build_object('status', 'already_confirmed', 'points', 0); end if;

  if not v_over then
    update open_mics_historical set last_confirmed_at = now() where unique_identifier = p_mic;
    if v_user is not null then
      insert into mic_confirmations (mic_unique_identifier, user_id, month) values (p_mic, v_user, v_month) on conflict (mic_unique_identifier, month) do nothing;
    end if;
  end if;
  if v_user is not null then perform award_mic_point(v_user, p_mic, 'confirm', 1); end if;
  return jsonb_build_object('status', case when v_over then 'host_said_over' else 'confirmed' end, 'points', case when v_user is null then 0 else 1 end);
end $$;

/** mic_confirmed_by, plus everyone after the first each month, and people with no account ("guest"). */
create or replace function public.mic_confirmed_by_v2(p_mic text)
returns jsonb language sql stable security definer set search_path = public as $$
  with said as (
    select x->>'who' as who, x->>'name' as name, (x->>'at')::timestamptz as at from jsonb_array_elements(mic_confirmed_by(p_mic)) x
    union all
    select case when t.user_id is null then 'guest' else 'comic' end,
      (select nullif(btrim(p.stage_name), '') from profiles p where p.user_id::text = t.user_id::text limit 1), t.created_at
    from mic_confirm_taps t where t.mic_id = p_mic and t.counted
      and not exists (select 1 from mic_hosts h where h.mic_id::text = p_mic and h.user_id::text = t.user_id::text and h.is_verified)
  ), latest as (select distinct on (who = 'host') who, name, at from said order by who = 'host', at desc)
  select coalesce(jsonb_agg(jsonb_build_object('who', who, 'name', name, 'at', at) order by at desc), '[]'::jsonb) from latest;
$$;

/** Reports nobody has dealt with yet, newest first. */
create or replace function public.admin_mic_reports()
returns jsonb language plpgsql stable security definer set search_path = public as $$
begin
  if not (has_role(auth.uid(), 'admin'::app_role) or is_current_user_admin()) then raise exception 'Admins only'; end if;
  return coalesce((select jsonb_agg(jsonb_build_object('id', r.id, 'kind', r.kind, 'message', r.message, 'at', r.created_at,
      'mic', m.unique_identifier, 'name', m.open_mic, 'venue', m.venue_name, 'day', m.day, 'time', m.start_time, 'active', m.active,
      'by', (select nullif(btrim(p.stage_name), '') from profiles p where p.user_id::text = r.user_id::text limit 1)) order by r.created_at desc)
    from mic_reports r join open_mics_historical m on m.unique_identifier = r.mic_id where r.handled_at is null), '[]'::jsonb);
end $$;

create or replace function public.admin_handle_mic_report(p_id uuid)
returns void language plpgsql security definer set search_path = public as $$
begin
  if not (has_role(auth.uid(), 'admin'::app_role) or is_current_user_admin()) then raise exception 'Admins only'; end if;
  update mic_reports set handled_at = coalesce(handled_at, now()), handled_by = coalesce(handled_by, auth.uid()) where id = p_id;
end $$;

revoke all on function public.report_mic_with_message(text, text, text), public.admin_mic_reports(), public.admin_handle_mic_report(uuid) from public, anon;
grant execute on function public.report_mic_with_message(text, text, text), public.admin_mic_reports(), public.admin_handle_mic_report(uuid) to authenticated;
revoke all on function public.confirm_mic_anyone(text), public.mic_confirmed_by_v2(text) from public;
grant execute on function public.confirm_mic_anyone(text), public.mic_confirmed_by_v2(text) to anon, authenticated;
