-- Pick your preferred number.
--
-- Until now a mic's running order was purely arrival order: check in first,
-- go up first (20261112140000_checkin_lineup.sql). Comics asked for the thing
-- a paper list gives them, which is to put their name next to a number. So a
-- comic who is checked in at the venue can claim one slot, first come first
-- served, and the host can override anyone.
--
-- Add-only on purpose: nothing is dropped or renamed. get_event_lineup stays
-- exactly as it was and get_event_lineup_v2 is the new order, so an older app
-- build on a phone keeps working.

-- The pick lives on the comic's own signup row, which is what makes "picking a
-- new number releases the old one" free: there is only ever one row to write.
alter table public.mic_signups
  add column if not exists preferred_position integer;

-- One comic per number per sheet. Cancelled rows are excluded so someone who
-- drops out does not keep holding #3. The predicate casts to the enum rather
-- than to text because an index predicate has to be immutable.
create unique index if not exists mic_signups_preferred_position_unique
  on public.mic_signups (event_id, preferred_position)
  where preferred_position is not null
    and status <> 'cancelled'::public.signup_status;

-- Is this comic standing in the room tonight? This is the same check-in record
-- check_in_mic writes: a verified row in user_mic_checkins for the mic, on the
-- sheet's own date in New York time. Both lineup functions and the two claim
-- functions agree on one definition of "checked in" by sharing this.
create or replace function public.is_checked_in_for_event(p_event_id uuid, p_user_id uuid)
returns boolean
language sql
security definer
stable
set search_path = public
as $$
  select exists (
    select 1
    from public.mic_signup_events e
    join public.user_mic_checkins ck
      on ck.mic_id::text = e.mic_id::text
     and ck.user_id = p_user_id
     and ck.is_verified is true
     and (ck.checked_in_at at time zone 'America/New_York')::date::text = e.event_date::text
    where e.id = p_event_id
  );
$$;

revoke all on function public.is_checked_in_for_event(uuid, uuid) from public;
grant execute on function public.is_checked_in_for_event(uuid, uuid) to authenticated;

-- How many numbered slots a sheet has: the spots the host set, or the length
-- of the list when the sheet never set a number.
create or replace function public.lineup_slot_count(p_event_id uuid)
returns integer
language sql
security definer
stable
set search_path = public
as $$
  select coalesce(
    (select e.total_spots from public.mic_signup_events e where e.id = p_event_id),
    (select count(*)::integer
     from public.mic_signups s
     where s.event_id = p_event_id and s.status = 'confirmed'::public.signup_status)
  );
$$;

revoke all on function public.lineup_slot_count(uuid) from public;
grant execute on function public.lineup_slot_count(uuid) to authenticated;

-- Claim a number for yourself.
--
-- You have to own the signup and be checked in at the venue, which is the whole
-- point: the number is for comics who turned up, not for whoever refreshes the
-- page first from home. Raises the bare message 'taken' when someone else got
-- there first, which is what the apps match on to say "Someone just took #N".
create or replace function public.claim_lineup_position(p_signup_id uuid, p_position integer)
returns integer
language plpgsql
security definer
set search_path = public
as $$
declare
  v_user uuid := auth.uid();
  v_event uuid;
  v_owner uuid;
  v_status public.signup_status;
  v_slots integer;
begin
  if v_user is null then
    raise exception 'Sign in to pick your number.';
  end if;

  select s.event_id, s.user_id, s.status
    into v_event, v_owner, v_status
  from public.mic_signups s
  where s.id = p_signup_id;

  if v_event is null then
    raise exception 'That signup is not on a list.';
  end if;
  if v_owner is null or v_owner <> v_user then
    raise exception 'That is not your signup.';
  end if;
  if v_status = 'cancelled'::public.signup_status then
    raise exception 'That signup was cancelled.';
  end if;

  if not public.is_checked_in_for_event(v_event, v_user) then
    raise exception 'Check in at the venue to pick your number.';
  end if;

  v_slots := public.lineup_slot_count(v_event);
  if p_position is null or p_position < 1 or p_position > v_slots then
    raise exception 'Pick a number between 1 and %.', v_slots;
  end if;

  -- Two comics tapping #3 in the same second both pass the test below unless
  -- they queue up here first. The unique index is the real guarantee; this just
  -- turns a race into a wait so the loser gets 'taken' rather than a 23505.
  perform pg_advisory_xact_lock(hashtext('lineup_position:' || v_event::text || ':' || p_position::text));

  if exists (
    select 1
    from public.mic_signups s
    where s.event_id = v_event
      and s.preferred_position = p_position
      and s.status <> 'cancelled'::public.signup_status
      and s.id <> p_signup_id
  ) then
    raise exception 'taken';
  end if;

  update public.mic_signups
  set preferred_position = p_position
  where id = p_signup_id;

  return p_position;
exception
  when unique_violation then
    raise exception 'taken';
end;
$$;

revoke all on function public.claim_lineup_position(uuid, integer) from public;
grant execute on function public.claim_lineup_position(uuid, integer) to authenticated;

-- The host's version: same numbers, no check-in test, and the host wins. Pass
-- null to take a comic's number away and drop them back into arrival order.
create or replace function public.host_set_lineup_position(p_signup_id uuid, p_position integer)
returns integer
language plpgsql
security definer
set search_path = public
as $$
declare
  v_user uuid := auth.uid();
  v_event uuid;
  v_mic text;
  v_host uuid;
  v_slots integer;
begin
  if v_user is null then
    raise exception 'Sign in to set the lineup.';
  end if;

  select s.event_id into v_event
  from public.mic_signups s
  where s.id = p_signup_id;

  if v_event is null then
    raise exception 'That signup is not on a list.';
  end if;

  select e.mic_id::text, e.host_id into v_mic, v_host
  from public.mic_signup_events e
  where e.id = v_event;

  -- The mic's verified host, or whoever's host row opened this sheet.
  if not exists (
    select 1
    from public.mic_hosts h
    where h.mic_id::text = v_mic
      and h.user_id = v_user
      and (h.is_verified is true or h.id = v_host)
  ) then
    raise exception 'Only the host of this mic can set the lineup.';
  end if;

  v_slots := public.lineup_slot_count(v_event);
  if p_position is not null and (p_position < 1 or p_position > v_slots) then
    raise exception 'Pick a number between 1 and %.', v_slots;
  end if;

  if p_position is not null then
    update public.mic_signups
    set preferred_position = null
    where event_id = v_event
      and preferred_position = p_position
      and id <> p_signup_id;
  end if;

  update public.mic_signups
  set preferred_position = p_position
  where id = p_signup_id;

  return p_position;
end;
$$;

revoke all on function public.host_set_lineup_position(uuid, integer) from public;
grant execute on function public.host_set_lineup_position(uuid, integer) to authenticated;

-- The running order, now that numbers exist.
--
--   1. everyone who picked a number sits on that number
--   2. the rest of the comics who are here fill the empty numbers, in the
--      order they checked in
--   3. everyone who has not checked in follows, by when they signed up
--
-- v1 is left alone above this, so a phone running the previous build keeps the
-- order it expects.
create or replace function public.get_event_lineup_v2(p_event_id uuid)
returns table (
  signup_id uuid,
  user_id uuid,
  display_name text,
  signed_up_at timestamptz,
  checked_in_at timestamptz,
  preferred_position integer,
  lineup_position integer
)
language sql
security definer
stable
set search_path = public
as $$
  with ev as (
    select e.id, e.mic_id::text as mic_id, e.event_date::text as event_date
    from public.mic_signup_events e
    where e.id = p_event_id
  ),
  people as (
    select
      s.id as signup_id,
      s.user_id,
      coalesce(nullif(btrim(s.guest_name), ''), p.username, 'Comedian') as display_name,
      s.created_at as signed_up_at,
      c.checked_in_at,
      s.preferred_position
    from ev
    join public.mic_signups s on s.event_id = ev.id and s.status::text = 'confirmed'
    left join public.profiles p on p.user_id = s.user_id
    left join lateral (
      select ck.checked_in_at
      from public.user_mic_checkins ck
      where ck.user_id = s.user_id
        and ck.mic_id::text = ev.mic_id
        and ck.is_verified is true
        and (ck.checked_in_at at time zone 'America/New_York')::date::text = ev.event_date
      order by ck.checked_in_at asc
      limit 1
    ) c on true
  ),
  picked as (
    select signup_id, preferred_position as slot
    from people
    where preferred_position is not null
  ),
  -- Every number nobody picked, lowest first. The range runs past the list
  -- length because a pick can sit above it (#12 on a list of three).
  openings as (
    select g.slot, row_number() over (order by g.slot) as nth
    from generate_series(
      1,
      (select count(*)::integer + coalesce(max(preferred_position), 0) from people)
    ) as g(slot)
    where not exists (select 1 from picked where picked.slot = g.slot)
  ),
  filled as (
    select here.signup_id, openings.slot
    from (
      select signup_id, row_number() over (order by checked_in_at, signed_up_at) as nth
      from people
      where preferred_position is null and checked_in_at is not null
    ) here
    join openings on openings.nth = here.nth
  ),
  placed as (
    select signup_id, slot from picked
    union all
    select signup_id, slot from filled
  ),
  not_here as (
    select
      signup_id,
      (coalesce((select max(slot) from placed), 0)
        + row_number() over (order by signed_up_at))::integer as slot
    from people
    where preferred_position is null and checked_in_at is null
  ),
  order_by_slot as (
    select signup_id, slot from placed
    union all
    select signup_id, slot from not_here
  )
  select
    pe.signup_id,
    pe.user_id,
    pe.display_name,
    pe.signed_up_at,
    pe.checked_in_at,
    pe.preferred_position,
    o.slot::integer as lineup_position
  from people pe
  join order_by_slot o on o.signup_id = pe.signup_id
  order by o.slot;
$$;

revoke all on function public.get_event_lineup_v2(uuid) from public;
grant execute on function public.get_event_lineup_v2(uuid) to authenticated;
