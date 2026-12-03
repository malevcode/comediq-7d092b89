-- "Let comics pick their number", a host's switch.
--
-- Some rooms want the paper sheet (tap the number you want). Some hosts run
-- strictly in arrival order and a grid of numbers only invites an argument. So
-- the host decides, per mic.
--
-- WHERE THIS LIVES. The brief suggested mic_signup_events.allow_number_picks,
-- with "or on the mic if that's where host settings live". It is the mic: the
-- only other host switch, slots_enabled, is on open_mics_historical and that is
-- what SignupSheetToggle writes. Putting it on the sheet instead would mean
-- every new weekly sheet has to inherit it (the way lineup_by_checkin does in
-- get_or_create_signup_event), and a host who turned it off in October would
-- find it back on in November. One row per mic, set once.
--
-- Default true, so every mic that has numbers today keeps them.
--
-- Add-only: nothing dropped, nothing renamed.

alter table public.open_mics_historical
  add column if not exists allow_number_picks boolean not null default true;

comment on column public.open_mics_historical.allow_number_picks is
  'Host switch. When false, comics cannot claim a number and the list runs in check-in order. The host can still place people with host_set_lineup_position.';

-- Claiming a number, now with the host's switch in front of it.
--
-- Only this function changes. get_event_lineup_v2 still honours
-- preferred_position, because the host override has to keep working when picks
-- are off: with nobody able to pick, every preferred_position is null and the
-- order is check-in order on its own, except where the host put someone.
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
  v_mic text;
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

  select e.mic_id::text into v_mic
  from public.mic_signup_events e
  where e.id = v_event;

  -- The host's switch. A mic with no row here (or a null) keeps numbers on.
  if not coalesce(
    (select m.allow_number_picks
     from public.open_mics_historical m
     where m.unique_identifier::text = v_mic),
    true
  ) then
    raise exception 'This host runs the list in check-in order.';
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
