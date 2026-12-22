-- /cancelled, deepened: skipping, unconfirmed, cancelled, and what comics remember.
-- Add-only: new functions, triggers and one table. No existing row, function,
-- view or policy is changed.

-- 1. Every mic is kept. A delete becomes an archive.
create or replace function public.keep_mic_on_delete()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  update open_mics_historical
  set active = false, signup_enabled = false,
      inactive_at = coalesce(inactive_at, now()),
      inactive_reason = coalesce(inactive_reason, 'removed_from_list')
  where unique_identifier = old.unique_identifier;
  return null;
end $$;
create trigger keep_mic_on_delete before delete on public.open_mics_historical
  for each row execute function public.keep_mic_on_delete();

-- 2. Whoever switches a mic off, however they do it, the date is remembered.
create or replace function public.stamp_mic_inactive()
returns trigger language plpgsql set search_path = public as $$
begin
  if old.active is true and new.active is not true and new.inactive_at is not distinct from old.inactive_at then
    new.inactive_at := now();
  end if;
  return new;
end $$;
create trigger stamp_mic_inactive before update of active on public.open_mics_historical
  for each row execute function public.stamp_mic_inactive();

-- 3. What comics remember about a mic that ended.
create table if not exists public.mic_memories (
  id uuid primary key default gen_random_uuid(),
  mic_id text not null references public.open_mics_historical(unique_identifier),
  user_id uuid not null references auth.users(id),
  kind text not null check (kind in ('good', 'bad', 'why')),
  body text not null check (length(btrim(body)) between 3 and 400),
  created_at timestamptz not null default now(),
  hidden_at timestamptz,
  reported_at timestamptz
);
create index if not exists mic_memories_mic_idx on public.mic_memories (mic_id, created_at desc);
alter table public.mic_memories enable row level security;
revoke all on public.mic_memories from anon, authenticated;
comment on table public.mic_memories is
  'What was good, what was bad, why it ended. Read and written only through functions, so no user id is ever public.';

create or replace function public.add_mic_memory(p_mic text, p_kind text, p_body text)
returns void language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is null then raise exception 'Sign in first'; end if;
  if not exists (select 1 from open_mics_historical where unique_identifier = p_mic and active is not true) then
    raise exception 'That mic is still running';
  end if;
  if (select count(*) from mic_memories where user_id = auth.uid() and created_at > now() - interval '1 hour') >= 10 then
    raise exception 'That is a lot in one hour. Try again later.';
  end if;
  insert into mic_memories (mic_id, user_id, kind, body) values (p_mic, auth.uid(), p_kind, btrim(p_body));
end $$;

/** Yours comes down at once. Anybody else's is flagged; an admin's tap hides it. */
create or replace function public.flag_mic_memory(p_id uuid)
returns text language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is null then raise exception 'Sign in first'; end if;
  update mic_memories set hidden_at = coalesce(hidden_at, now())
  where id = p_id and (user_id = auth.uid() or is_current_user_admin());
  if found then return 'hidden'; end if;
  update mic_memories set reported_at = coalesce(reported_at, now()) where id = p_id;
  return 'reported';
end $$;

-- 4. The public face of one mic that is off.
create or replace function public.mic_public_row(m public.open_mics_historical)
returns jsonb language sql stable security definer set search_path = public as $$
  select jsonb_strip_nulls(jsonb_build_object(
    'id', m.unique_identifier, 'name', m.open_mic, 'venue', m.venue_name, 'venue_slug', m.venue_slug,
    'neighborhood', m.neighborhood, 'city', m.city, 'slug', m.slug, 'day', m.day, 'time', m.start_time,
    'cost', m.cost,
    'ended', coalesce(m.inactive_at, (select max(h.created_at) from mic_edit_history h
      where h.mic_unique_identifier = m.unique_identifier and h.field_name = 'active' and lower(h.new_value) = 'false')),
    'reason', m.inactive_reason, 'note', m.inactive_note, 'last_checked', m.last_verified_at,
    'likes', (select t.likes from mic_rating_totals t where t.mic_unique_identifier = m.unique_identifier),
    'dislikes', (select t.dislikes from mic_rating_totals t where t.mic_unique_identifier = m.unique_identifier),
    'memories', (select jsonb_agg(jsonb_build_object('id', c.id, 'kind', c.kind, 'body', c.body, 'at', c.created_at,
        'mine', c.user_id = auth.uid()) order by c.created_at desc)
      from mic_memories c where c.mic_id = m.unique_identifier and c.hidden_at is null)));
$$;

-- 5. Mics that are off. p_venue null: every one with no known end date.
create or replace function public.mic_graveyard(p_venue text default null)
returns jsonb language sql stable security definer set search_path = public as $$
  select coalesce(jsonb_agg(r order by r->>'ended' desc nulls last, r->>'last_checked' desc nulls last, r->>'name'), '[]'::jsonb)
  from (
    select distinct on (lower(btrim(m.open_mic)), m.day, m.start_time, lower(m.venue_name)) mic_public_row(m) as r
    from open_mics_historical m
    where m.active is not true
      and coalesce(m.status::text, 'verified') <> 'pending'
      and coalesce(m.inactive_reason, '') <> 'removed_from_list'
      and coalesce(m.frequency::text, 'weekly') <> 'one_off'
      and btrim(coalesce(m.venue_name, '')) not in ('', 'inactive')
      and (p_venue is null or m.venue_slug = p_venue)
      -- An old copy of a mic that is still on is not a dead mic.
      and not exists (select 1 from open_mics_historical a where a.active and a.day = m.day
        and a.start_time = m.start_time and (a.venue_slug = m.venue_slug or lower(btrim(a.open_mic)) = lower(btrim(m.open_mic))))
    order by lower(btrim(m.open_mic)), m.day, m.start_time, lower(m.venue_name), m.inactive_at desc nulls last, m.last_verified_at desc nulls last
  ) x
  where p_venue is not null or not (r ? 'ended') or r->>'reason' = 'no_response';
$$;

-- 6. Everything /cancelled shows on load.
create or replace function public.mic_status_board()
returns jsonb language sql stable security definer set search_path = public as $$
  with t as (select (now() at time zone 'America/New_York')::date as today),
  asks as (
    select l.mic_id, c.sent_at from host_checks c join mic_host_links l on l.host_id = c.host_id where c.sent_at is not null
  ),
  open_asks as (   -- asked, and nothing since: no reply, no confirm, no check-in at the venue
    select a.mic_id, max(a.sent_at) filter (where a.sent_at < now() - interval '14 days') as asked_long_ago
    from asks a join open_mics_historical m on m.unique_identifier = a.mic_id and m.active
    where greatest(coalesce(m.last_confirmed_at, '-infinity'), coalesce(m.last_verified_at, '-infinity')) < a.sent_at
      and not exists (select 1 from host_checks c join mic_host_links l on l.host_id = c.host_id
        where l.mic_id = a.mic_id and c.replied_at > a.sent_at)
      and not exists (select 1 from user_mic_checkins k where k.mic_id = a.mic_id and k.is_verified and k.checked_in_at > a.sent_at)
    group by a.mic_id
  )
  select jsonb_build_object(
    'skipping', coalesce((select jsonb_agg(jsonb_build_object(
        'id', m.unique_identifier, 'name', m.open_mic, 'venue', m.venue_name, 'neighborhood', m.neighborhood, 'city', m.city,
        'slug', m.slug, 'day', m.day, 'time', m.start_time, 'date', s.skip_date, 'reason', s.reason,
        'by_host', coalesce(s.source, 'host') <> 'user_report') order by s.skip_date, m.open_mic)
      from mic_skips s join open_mics_historical m on m.unique_identifier = s.mic_id, t
      where m.active and coalesce(m.status::text, 'verified') <> 'pending' and s.skip_date between t.today and t.today + 14), '[]'::jsonb),
    'unconfirmed', coalesce((select jsonb_agg(jsonb_build_object(
        'id', m.unique_identifier, 'name', m.open_mic, 'venue', m.venue_name, 'neighborhood', m.neighborhood, 'city', m.city,
        'slug', m.slug, 'day', m.day, 'time', m.start_time, 'asked', o.asked_long_ago,
        'last_confirmed', greatest(m.last_confirmed_at, m.last_verified_at)) order by o.asked_long_ago, m.open_mic)
      from open_asks o join open_mics_historical m on m.unique_identifier = o.mic_id
      where o.asked_long_ago is not null and coalesce(m.status::text, 'verified') <> 'pending'), '[]'::jsonb),
    'waiting', (select count(*) from open_asks where asked_long_ago is null),
    'cancelled', coalesce((select jsonb_agg(r order by r->>'ended' desc) from (
        select mic_public_row(m) as r from open_mics_historical m
        where m.active is not true and coalesce(m.status::text, 'verified') <> 'pending'
          and coalesce(m.inactive_reason, '') not in ('removed_from_list', 'no_response')
          and (m.inactive_at is not null or exists (select 1 from mic_edit_history h
            where h.mic_unique_identifier = m.unique_identifier and h.field_name = 'active' and lower(h.new_value) = 'false'))
      ) c), '[]'::jsonb),
    'changed', coalesce((select jsonb_agg(to_jsonb(c) order by c.on_date desc) from mic_changes() c where c.kind = 'changed'), '[]'::jsonb));
$$;

-- 7. Admin: hosts who told a helper on /confirm that the mic is over, and the official cancel.
create or replace function public.mics_reported_over()
returns jsonb language plpgsql stable security definer set search_path = public as $$
begin
  if not is_current_user_admin() then raise exception 'Admins only'; end if;
  return coalesce((select jsonb_agg(jsonb_build_object('id', m.unique_identifier, 'name', m.open_mic, 'venue', m.venue_name,
      'day', m.day, 'time', m.start_time, 'ig', p.instagram, 'note', c.note, 'at', c.replied_at) order by c.replied_at desc)
    from host_checks c join mic_host_people p on p.id = c.host_id join mic_host_links l on l.host_id = c.host_id
    join open_mics_historical m on m.unique_identifier = l.mic_id and m.active
    where c.reply = 'over' and coalesce(m.last_confirmed_at, '-infinity') < c.replied_at), '[]'::jsonb);
end $$;

/** Cancels a running mic, or fixes the reason on one already off. Never deletes. */
create or replace function public.cancel_mic(p_mic text, p_reason text, p_note text default null)
returns void language plpgsql security definer set search_path = public as $$
begin
  if not is_current_user_admin() then raise exception 'Admins only'; end if;
  if p_reason is null or p_reason not in ('host_stopped', 'cancelled_by_venue', 'venue_closed', 'low_turnout', 'moved', 'no_response', 'other') then
    raise exception 'Pick a reason';
  end if;
  update open_mics_historical set active = false, signup_enabled = false,
    inactive_reason = p_reason, inactive_note = nullif(btrim(left(p_note, 400)), '')
  where unique_identifier = p_mic;
  if not found then raise exception 'Mic not found'; end if;
end $$;

revoke all on function public.keep_mic_on_delete(), public.stamp_mic_inactive(), public.mic_public_row(public.open_mics_historical) from public, anon, authenticated;
revoke all on function public.add_mic_memory(text, text, text), public.flag_mic_memory(uuid), public.mics_reported_over(), public.cancel_mic(text, text, text) from public, anon;
grant execute on function public.add_mic_memory(text, text, text), public.flag_mic_memory(uuid), public.mics_reported_over(), public.cancel_mic(text, text, text) to authenticated;
revoke all on function public.mic_graveyard(text), public.mic_status_board() from public;
grant execute on function public.mic_graveyard(text), public.mic_status_board() to anon, authenticated;
