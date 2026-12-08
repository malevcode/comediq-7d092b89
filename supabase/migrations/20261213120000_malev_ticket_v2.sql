-- The Malev & Friends ticket: show numbers from a base, cancelling, check-in.
--
-- Add-only. Every column is `add column if not exists`, every function is new
-- and sits beside the old one rather than replacing it. Nothing is dropped,
-- renamed or deleted, and no existing function or policy is edited.
--
-- What was already there (2026-12-04, migration 20261204120000_malev_tickets):
-- show_reservations.ticket_code, ticket_no, user_id, laughpass, claimed_at,
-- reserve_show_ticket_v2, claim_ticket, show_number. All kept.

-- ---------------------------------------------------------------------------
-- 1. Where the show number comes from
-- ---------------------------------------------------------------------------
-- The old show_number() counts every Malev row with an earlier date. That
-- over-counts: the series has a recurring PARENT row sharing a date with its
-- first instance, and it counts nights that were cancelled. Adam sets a base
-- instead, and the number is counted in Saturdays from there.

alter table public.audience_shows add column if not exists show_number_base integer;
alter table public.audience_shows add column if not exists show_number_base_date date;

comment on column public.audience_shows.show_number_base is
  'The show number on show_number_base_date. Set it on the recurring parent row and every instance inherits it.';
comment on column public.audience_shows.show_number_base_date is
  'The date show_number_base refers to. Numbers are counted in whole weeks from here.';

-- ---------------------------------------------------------------------------
-- 2. Cancelling, checking in, and a ticket number that is unique site-wide
-- ---------------------------------------------------------------------------

alter table public.show_reservations add column if not exists cancelled_at timestamptz;
alter table public.show_reservations add column if not exists checked_in_at timestamptz;

comment on column public.show_reservations.cancelled_at is
  'Set by cancel_show_reservation. The row is never deleted, so a no-show and a cancellation stay tellable apart.';
comment on column public.show_reservations.checked_in_at is
  'Set by check_in_show_reservation at the door, by an admin.';

-- ticket_no is sequential PER SHOW, so ticket 7 exists for every night and is
-- not a usable link on its own. This one is sequential site-wide.
create sequence if not exists public.ticket_serial_seq;

alter table public.show_reservations
  add column if not exists ticket_serial integer unique default nextval('public.ticket_serial_seq');

comment on column public.show_reservations.ticket_serial is
  'The number printed on the ticket. Unique site-wide, unlike ticket_no which restarts at 1 each show.';

-- ---------------------------------------------------------------------------
-- 3. The number on the ticket
-- ---------------------------------------------------------------------------

/**
 * "Show #14" for one night.
 *
 * base + the number of whole weeks from the base date to this show's date, so
 * a cancelled night still consumes its number (the 15th Saturday is show #15
 * whether or not #14 happened). The base is read from the show's own row first,
 * then its recurring parent, so Adam sets it once on the parent.
 *
 * Falls back to the old show_number() when no base is set anywhere, so this is
 * safe to ship before Adam fills the column in.
 */
create or replace function public.malev_show_number(p_show_id uuid)
returns integer
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  v_date date;
  v_base integer;
  v_base_date date;
begin
  select s.show_date::date,
         coalesce(s.show_number_base, p.show_number_base),
         coalesce(s.show_number_base_date, p.show_number_base_date)
    into v_date, v_base, v_base_date
  from public.audience_shows s
  left join public.audience_shows p on p.id = s.parent_show_id
  where s.id = p_show_id;

  if v_date is null then
    return null;
  end if;

  if v_base is null or v_base_date is null then
    return public.show_number(p_show_id);
  end if;

  return v_base + floor((v_date - v_base_date) / 7.0)::integer;
end $$;

grant execute on function public.malev_show_number(uuid) to anon, authenticated;

/**
 * The next Malev & Friends night that is actually happening.
 *
 * Skips the two kinds of row the old query picked up by mistake:
 *  - the recurring PARENT row, which shares its date with the first instance
 *  - a skipped night, which is `is_active = false` and `status = 'cancelled'`
 *    (2026-10-24 and 2026-10-31 are both stored that way)
 *
 * Deliberately NOT filtered to Saturdays. The series runs every Saturday, so
 * for all current data this IS the next Saturday, but if a night ever moves to
 * a Friday, the ticket should follow it rather than advertise a Saturday that
 * is not happening.
 */
create or replace function public.next_malev_show()
returns public.audience_shows
language sql
stable
security definer
set search_path = public
as $$
  select s.*
  from public.audience_shows s
  where public.is_malev_show_title(s.title)
    and coalesce(s.is_recurring, false) = false
    and coalesce(s.is_active, true) = true
    and coalesce(s.status, 'active') <> 'cancelled'
    and s.show_date >= (now() at time zone 'America/New_York')::date::text
  order by s.show_date
  limit 1;
$$;

grant execute on function public.next_malev_show() to anon, authenticated;

-- ---------------------------------------------------------------------------
-- 4. Opening a ticket again, by code or by number
-- ---------------------------------------------------------------------------

/**
 * One ticket plus its show, for /t/<key>.
 *
 * `p_key` is either the 8-character ticket_code from the QR, or the printed
 * ticket number.
 *
 * The code is a secret and opens the ticket for anybody holding it, which is
 * what makes the QR work while signed out. A **number is not a secret**, they
 * run 1, 2, 3, so a numeric key only resolves for the person the ticket
 * belongs to. Without that, walking /t/1../t/500 would list every guest's name.
 */
create or replace function public.show_ticket_for_key(p_key text)
returns table (
  id uuid,
  name text,
  party_size integer,
  ticket_code text,
  ticket_no integer,
  ticket_serial integer,
  source text,
  laughpass boolean,
  cancelled_at timestamptz,
  checked_in_at timestamptz,
  user_id uuid,
  show_id uuid,
  show_title text,
  show_date text,
  show_time text,
  doors_time text,
  venue_name text,
  venue_address text,
  show_number integer
)
language sql
stable
security definer
set search_path = public
as $$
  select r.id, r.name, r.party_size, r.ticket_code, r.ticket_no, r.ticket_serial,
         r.source, r.laughpass, r.cancelled_at, r.checked_in_at, r.user_id,
         s.id, s.title, s.show_date, s.show_time, s.doors_time,
         s.venue_name, s.venue_address,
         public.malev_show_number(s.id)
  from public.show_reservations r
  join public.audience_shows s on s.id = r.show_id
  where
    case
      when p_key ~ '^[0-9]+$'
        then r.ticket_serial = p_key::integer
             and r.user_id is not null
             and r.user_id = auth.uid()
      else upper(r.ticket_code) = upper(btrim(p_key))
    end
  limit 1;
$$;

grant execute on function public.show_ticket_for_key(text) to anon, authenticated;

/**
 * "Can't make it?", one tap, from the reminder email or the ticket.
 *
 * Keyed on the ticket code, which is the secret in the link, so it works
 * without signing in. Idempotent: cancelling twice is not an error, and the
 * row is never deleted so the door still knows somebody cancelled rather than
 * simply never showing up.
 *
 * Nothing numeric is decremented. audience_shows.rsvp_count is not maintained
 * by reserve_show_spot in the first place, so there is no counter to put back;
 * every view of who is coming filters on cancelled_at instead.
 */
create or replace function public.cancel_show_reservation(p_code text)
returns text
language plpgsql
security definer
set search_path = public
as $$
declare
  v_row public.show_reservations;
begin
  if length(coalesce(btrim(p_code), '')) < 6 then
    return 'unknown';
  end if;

  select * into v_row from public.show_reservations
  where upper(ticket_code) = upper(btrim(p_code));

  if not found then
    return 'unknown';
  end if;
  if v_row.cancelled_at is not null then
    return 'already';
  end if;

  update public.show_reservations
    set cancelled_at = now()
  where id = v_row.id;

  return 'cancelled';
end $$;

grant execute on function public.cancel_show_reservation(text) to anon, authenticated;

/** The door marks somebody in. Admins only. */
create or replace function public.check_in_show_reservation(p_id uuid, p_in boolean default true)
returns timestamptz
language plpgsql
security definer
set search_path = public
as $$
declare
  v_at timestamptz;
begin
  if not (has_role(auth.uid(), 'admin'::app_role) or public.is_current_user_admin()) then
    raise exception 'Admins only';
  end if;

  update public.show_reservations
    set checked_in_at = case when p_in then coalesce(checked_in_at, now()) else null end
  where id = p_id
  returning checked_in_at into v_at;

  return v_at;
end $$;

revoke all on function public.check_in_show_reservation(uuid, boolean) from public, anon;
grant execute on function public.check_in_show_reservation(uuid, boolean) to authenticated;
