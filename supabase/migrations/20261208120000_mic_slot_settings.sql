-- Spots on the list and minutes per set, set by the mic's own host.
--
-- Add-only. get_or_create_signup_event is not edited: a v2 wrapper sits beside
-- it and the clients switch to that.
--
-- ON THE OWNERSHIP RULE. The brief said to reuse "the exact check
-- host_update_mics uses: creator_id, an approved mic_claims holder, the
-- sheet's host_id, or a site admin". host_update_mics actually tests something
-- narrower: a site admin, or a *verified* mic_hosts row. Rather than pick one
-- and silently drop the other, is_mic_admin below is the union of both, so
-- everyone who can already edit a mic can also set its slots, and the four
-- signals the brief named all count. Note that approving a mic_claim sets
-- creator_id (see 20261124120000_create_mic_claims.sql), so the claim check is
-- belt and braces rather than a separate path.

alter table public.open_mics_historical
  add column if not exists default_total_spots integer;

do $$
begin
  if not exists (
    select 1 from pg_constraint where conname = 'open_mics_historical_default_total_spots_range'
  ) then
    alter table public.open_mics_historical
      add constraint open_mics_historical_default_total_spots_range
      check (default_total_spots is null or (default_total_spots between 1 and 60));
  end if;
end $$;

comment on column public.open_mics_historical.default_total_spots is
  'How many spots a new sheet starts with. Null keeps the old behaviour (15 in get_or_create_signup_event).';

-- One definition of "this mic's admin", used by the function and by the apps
-- to decide whether to show the Edit link.
create or replace function public.is_mic_admin(p_mic_id text)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select p_mic_id is not null and (
    -- a site admin
    exists (select 1 from public.profiles p where p.user_id = auth.uid() and p.isadmin is true)
    -- the person who listed it, which is also what approving a claim sets
    or exists (
      select 1 from public.open_mics_historical m
      where m.unique_identifier::text = p_mic_id and m.creator_id = auth.uid()
    )
    -- an approved claim on it
    or exists (
      select 1 from public.mic_claims c
      where c.mic_id::text = p_mic_id and c.user_id = auth.uid() and c.status = 'approved'
    )
    -- a host row, which is what host_update_mics tests, and what the sheet's
    -- host_id points at
    or exists (
      select 1 from public.mic_hosts h
      where h.mic_id::text = p_mic_id and h.user_id = auth.uid()
    )
    or exists (
      select 1
      from public.mic_signup_events e
      join public.mic_hosts h on h.id = e.host_id
      where e.mic_id::text = p_mic_id and h.user_id = auth.uid()
    )
  );
$$;

grant execute on function public.is_mic_admin(text) to authenticated;

/**
 * Set how many spots the list has and how long each set is.
 *
 * Saves both on the mic, then brings the current upcoming sheet in line. If
 * more people are already signed up than the new total, nothing is saved at
 * all: the host is told the real number and asked for at least that many.
 *
 * Returns how many picked numbers had to be cleared because they sat above the
 * new total. Those comics keep their place by check-in order.
 */
create or replace function public.host_set_mic_slots(
  p_mic_id text,
  p_total_spots integer,
  p_slot_minutes integer
)
returns integer
language plpgsql
security definer
set search_path = public
as $$
declare
  v_event uuid;
  v_confirmed integer := 0;
  v_cleared integer := 0;
  v_today text := to_char(now() at time zone 'America/New_York', 'YYYY-MM-DD');
begin
  if auth.uid() is null then
    raise exception 'Only this mic''s host can change that.';
  end if;
  if not public.is_mic_admin(p_mic_id) then
    raise exception 'Only this mic''s host can change that.';
  end if;

  if p_total_spots is null or p_total_spots < 1 or p_total_spots > 60 then
    raise exception 'Pick between 1 and 60 spots.';
  end if;
  -- Kept as a test here rather than a table constraint: slot_duration_minutes
  -- already holds older values that a constraint would reject.
  if p_slot_minutes is null or p_slot_minutes < 1 or p_slot_minutes > 30 then
    raise exception 'Pick between 1 and 30 minutes.';
  end if;

  -- The sheet people are signing up for right now.
  select e.id into v_event
  from public.mic_signup_events e
  where e.mic_id::text = p_mic_id
    and e.is_active = true
    and e.event_date::text >= v_today
  order by e.event_date asc
  limit 1;

  if v_event is not null then
    select count(*)::integer into v_confirmed
    from public.mic_signups s
    where s.event_id = v_event and s.status::text = 'confirmed';

    -- Checked before anything is written, so a refusal changes nothing.
    if p_total_spots < v_confirmed then
      raise exception '% comics are already on the list. Set at least % spots.', v_confirmed, v_confirmed;
    end if;
  end if;

  update public.open_mics_historical
  set default_total_spots = p_total_spots,
      slot_duration_minutes = p_slot_minutes
  where unique_identifier::text = p_mic_id;

  if v_event is not null then
    update public.mic_signup_events
    set total_spots = p_total_spots,
        spots_remaining = greatest(p_total_spots - v_confirmed, 0)
    where id = v_event;

    -- A number nobody can hold any more goes back to the pool. The comic keeps
    -- their place: get_event_lineup_v2 falls back to check-in order for them.
    update public.mic_signups
    set preferred_position = null
    where event_id = v_event
      and preferred_position is not null
      and preferred_position > p_total_spots;
    get diagnostics v_cleared = row_count;
  end if;

  return v_cleared;
end;
$$;

revoke all on function public.host_set_mic_slots(text, integer, integer) from public;
grant execute on function public.host_set_mic_slots(text, integer, integer) to authenticated;

/**
 * A new sheet, starting at the mic's own spot count.
 *
 * get_or_create_signup_event is left exactly as it was: it still opens the
 * sheet (and still defaults to 15). This only corrects the brand new sheet it
 * just made, when the mic says it wants a different number. An existing sheet
 * is returned untouched.
 */
create or replace function public.get_or_create_signup_event_v2(
  p_mic_id text,
  p_event_date text,
  p_event_time text default null
)
returns public.mic_signup_events
language plpgsql
security definer
set search_path = public
as $$
declare
  v_row public.mic_signup_events;
  v_default integer;
  v_signups integer;
begin
  v_row := public.get_or_create_signup_event(p_mic_id, p_event_date, p_event_time);

  select m.default_total_spots into v_default
  from public.open_mics_historical m
  where m.unique_identifier::text = p_mic_id;

  if v_default is null or v_row.id is null or v_row.total_spots = v_default then
    return v_row;
  end if;

  select count(*)::integer into v_signups
  from public.mic_signups s
  where s.event_id = v_row.id and s.status::text = 'confirmed';

  -- Never shrink a sheet under the people already on it.
  if v_default < v_signups then
    return v_row;
  end if;

  update public.mic_signup_events
  set total_spots = v_default,
      spots_remaining = greatest(v_default - v_signups, 0)
  where id = v_row.id
  returning * into v_row;

  return v_row;
end;
$$;

revoke all on function public.get_or_create_signup_event_v2(text, text, text) from public;
grant execute on function public.get_or_create_signup_event_v2(text, text, text) to authenticated;
