-- Pick-your-slot lineups for Comediq sign-up mics.
--
-- Flow: sign up in advance, check in at the venue (GPS, verified), then tap an
-- open numbered slot. Only people who are signed up AND verified checked in at
-- the venue today can pick, and one slot holds one person.
--
-- The chosen number lives in mic_signups.signup_order (an unused integer).
-- Everything is SECURITY DEFINER with text casts, the same pattern as the other
-- signup functions, because the live columns drifted from the migrations.

create or replace function public.get_event_slots(p_event_id uuid)
returns table(slot_number integer, signup_id uuid, user_id uuid, display_name text, checked_in boolean)
language sql
stable
security definer
set search_path to 'public'
as $function$
  select
    s.signup_order::integer as slot_number,
    s.id as signup_id,
    s.user_id,
    coalesce(nullif(btrim(s.guest_name), ''), p.username, 'Comedian') as display_name,
    exists (
      select 1 from public.user_mic_checkins ck
      where ck.user_id = s.user_id
        and ck.mic_id::text = e.mic_id::text
        and ck.is_verified is true
        and (ck.checked_in_at at time zone 'America/New_York')::date::text = e.event_date::text
    ) as checked_in
  from public.mic_signup_events e
  join public.mic_signups s on s.event_id = e.id and s.status::text = 'confirmed' and s.signup_order is not null
  left join public.profiles p on p.user_id = s.user_id
  where e.id = p_event_id
  order by s.signup_order;
$function$;

grant execute on function public.get_event_slots(uuid) to anon, authenticated;

create or replace function public.pick_lineup_slot(p_event_id uuid, p_slot integer)
returns jsonb
language plpgsql
security definer
set search_path to 'public'
as $function$
declare
  v_user uuid := auth.uid();
  v_event public.mic_signup_events;
  v_signup_id uuid;
  v_checked_in boolean;
begin
  if v_user is null then
    raise exception 'Must be authenticated';
  end if;

  perform pg_advisory_xact_lock(hashtext('slot:' || p_event_id::text));

  select * into v_event from public.mic_signup_events e where e.id = p_event_id and e.is_active = true;
  if v_event.id is null then
    return jsonb_build_object('status', 'no_event');
  end if;

  if p_slot is null or p_slot < 1 or p_slot > coalesce(v_event.total_spots, 15) then
    return jsonb_build_object('status', 'bad_slot');
  end if;

  select s.id into v_signup_id
  from public.mic_signups s
  where s.event_id = p_event_id and s.user_id::text = v_user::text and s.status::text = 'confirmed'
  limit 1;
  if v_signup_id is null then
    return jsonb_build_object('status', 'not_signed_up');
  end if;

  select exists (
    select 1 from public.user_mic_checkins ck
    where ck.user_id::text = v_user::text
      and ck.mic_id::text = v_event.mic_id::text
      and ck.is_verified is true
      and (ck.checked_in_at at time zone 'America/New_York')::date::text = v_event.event_date::text
  ) into v_checked_in;
  if not v_checked_in then
    return jsonb_build_object('status', 'not_checked_in');
  end if;

  if exists (
    select 1 from public.mic_signups s
    where s.event_id = p_event_id and s.status::text = 'confirmed'
      and s.signup_order = p_slot and s.id <> v_signup_id
  ) then
    return jsonb_build_object('status', 'taken');
  end if;

  update public.mic_signups set signup_order = p_slot where id = v_signup_id;
  return jsonb_build_object('status', 'ok', 'slot', p_slot);
end;
$function$;

grant execute on function public.pick_lineup_slot(uuid, integer) to authenticated;

-- A chosen slot decides the running order; people without one follow, checked in first.
create or replace function public.get_event_lineup(p_event_id uuid)
returns table(signup_id uuid, user_id uuid, display_name text, signed_up_at timestamp with time zone, checked_in_at timestamp with time zone, lineup_position integer)
language sql
stable
security definer
set search_path to 'public'
as $function$
  with ev as (
    select e.id, e.mic_id::text as mic_id, e.event_date::text as event_date
    from public.mic_signup_events e
    where e.id = p_event_id
  ),
  rows as (
    select
      s.id as signup_id,
      s.user_id,
      s.signup_order,
      coalesce(nullif(btrim(s.guest_name), ''), p.username, 'Comedian') as display_name,
      s.created_at as signed_up_at,
      c.checked_in_at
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
  )
  select
    r.signup_id, r.user_id, r.display_name, r.signed_up_at, r.checked_in_at,
    (row_number() over (order by (r.signup_order is null), r.signup_order, (r.checked_in_at is null), r.checked_in_at, r.signed_up_at))::integer as lineup_position
  from rows r
  order by lineup_position;
$function$;
