-- One column for a comic's number.
--
-- Two versions of "pick your number" landed a day apart:
--
--   20261201120000_pick_lineup_slot.sql  kept the number in mic_signups.signup_order,
--                                        reached through pick_lineup_slot and
--                                        get_event_slots, shown by SlotBoard.tsx
--                                        on mics whose signup_method is 'comediq_slots'.
--
--   20261202120000_preferred_lineup_position.sql
--                                        keeps it in mic_signups.preferred_position,
--                                        with a unique index per sheet, a host
--                                        override, and the same grid on the
--                                        website and in the phone app.
--
-- Two columns holding the same fact is how a host ends up with two comics on
-- #3. preferred_position wins, because it is the one with the unique index
-- behind it and the one both apps now read and write.
--
-- Add-only, as ever: nothing is dropped or renamed. The two older functions
-- stay, and they now read and write preferred_position themselves, so a browser
-- tab still running yesterday's build takes a number everybody else can see.

-- Anything already picked through the old path moves across. distinct on keeps
-- the unique index happy if the same number was somehow held twice on a sheet:
-- the earliest signup keeps it, and the other comic simply has no number and
-- falls back into check-in order.
update public.mic_signups s
set preferred_position = pick.signup_order
from (
  select distinct on (event_id, signup_order) id, event_id, signup_order
  from public.mic_signups
  where signup_order is not null
    and preferred_position is null
    and status <> 'cancelled'::public.signup_status
  order by event_id, signup_order, created_at asc
) pick
where s.id = pick.id;

-- The old reader, pointed at the new column.
create or replace function public.get_event_slots(p_event_id uuid)
returns table(slot_number integer, signup_id uuid, user_id uuid, display_name text, checked_in boolean)
language sql
stable
security definer
set search_path to 'public'
as $$
  select
    s.preferred_position::integer as slot_number,
    s.id as signup_id,
    s.user_id,
    coalesce(nullif(btrim(s.guest_name), ''), p.username, 'Comedian') as display_name,
    public.is_checked_in_for_event(e.id, s.user_id) as checked_in
  from public.mic_signup_events e
  join public.mic_signups s
    on s.event_id = e.id
   and s.status::text = 'confirmed'
   and s.preferred_position is not null
  left join public.profiles p on p.user_id = s.user_id
  where e.id = p_event_id
  order by s.preferred_position;
$$;

grant execute on function public.get_event_slots(uuid) to anon, authenticated;

-- The old writer, pointed at the new column. It keeps its own jsonb answers so
-- an older client still understands them, but the rule it enforces is now
-- claim_lineup_position's, which means one definition of "taken" and one
-- definition of "checked in".
create or replace function public.pick_lineup_slot(p_event_id uuid, p_slot integer)
returns jsonb
language plpgsql
security definer
set search_path to 'public'
as $$
declare
  v_user uuid := auth.uid();
  v_signup_id uuid;
begin
  if v_user is null then
    raise exception 'Must be authenticated';
  end if;

  if not exists (select 1 from public.mic_signup_events e where e.id = p_event_id and e.is_active = true) then
    return jsonb_build_object('status', 'no_event');
  end if;

  select s.id into v_signup_id
  from public.mic_signups s
  where s.event_id = p_event_id
    and s.user_id::text = v_user::text
    and s.status::text = 'confirmed'
  limit 1;
  if v_signup_id is null then
    return jsonb_build_object('status', 'not_signed_up');
  end if;

  if p_slot is null or p_slot < 1 or p_slot > public.lineup_slot_count(p_event_id) then
    return jsonb_build_object('status', 'bad_slot');
  end if;

  if not public.is_checked_in_for_event(p_event_id, v_user) then
    return jsonb_build_object('status', 'not_checked_in');
  end if;

  begin
    perform public.claim_lineup_position(v_signup_id, p_slot);
  exception
    when others then
      if sqlerrm = 'taken' then
        return jsonb_build_object('status', 'taken');
      end if;
      raise;
  end;

  return jsonb_build_object('status', 'ok', 'slot', p_slot);
end;
$$;

grant execute on function public.pick_lineup_slot(uuid, integer) to authenticated;

comment on function public.pick_lineup_slot(uuid, integer) is
  'Superseded by claim_lineup_position. Kept for clients on the 2026-12-01 build; writes mic_signups.preferred_position.';
comment on function public.get_event_slots(uuid) is
  'Superseded by get_event_lineup_v2, which returns preferred_position with the lineup. Kept for clients on the 2026-12-01 build.';
comment on column public.mic_signups.signup_order is
  'Legacy. A comic''s chosen number lives in preferred_position (unique per sheet). Left in place; nothing writes it.';
