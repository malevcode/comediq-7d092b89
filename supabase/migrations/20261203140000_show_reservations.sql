-- Free ticket reservations for Malev & Friends (/MalevAndFriends).
--
-- WHY A NEW TABLE, when the brief said to reuse an existing one if there is
-- one. There are two candidates and neither fits:
--
--   show_rsvps       user_id is NOT NULL and the flow behind it
--                    (rsvpForShow in src/api/audienceShows.ts) refuses anyone
--                    who is not signed in. This page has to take a reservation
--                    from a StoryTime viewer with no account, so reusing it
--                    would mean dropping that NOT NULL, which is not an
--                    add-only change, and opening an anonymous insert policy
--                    on the table the signed-in RSVP feature also uses.
--
--   ticket_purchases shaped for Stripe: total_cents NOT NULL,
--                    stripe_checkout_id, user_id NOT NULL. Reservations are
--                    free and there is no payment yet.
--
-- Both are left exactly as they are. Nothing is dropped or renamed.
--
-- Inserts do NOT come straight from the browser. reserve_show_spot below is
-- security definer and works out `source` and `story_due_at` itself, so a
-- visitor cannot claim the StoryTime deadline without typing the code, and the
-- Monday maths never depends on the clock or the time zone of the device.

create table if not exists public.show_reservations (
  id uuid primary key default gen_random_uuid(),
  -- Null for an email left while no show is on sale ("Next show date coming soon").
  show_id uuid references public.audience_shows(id),
  name text,
  email text not null,
  instagram_handle text,
  party_size integer not null default 1,
  promo_code text,
  source text not null default 'direct',
  story_due_at timestamptz,
  story_posted boolean not null default false,
  created_at timestamptz not null default now(),
  constraint show_reservations_party_size_range check (party_size between 1 and 4),
  constraint show_reservations_source_known check (source in ('direct', 'promo', 'storytime', 'waitlist'))
);

create index if not exists show_reservations_show_id_idx on public.show_reservations (show_id);
create index if not exists show_reservations_source_idx on public.show_reservations (source);

comment on table public.show_reservations is
  'Free reservations taken on /MalevAndFriends. Written only through reserve_show_spot / join_show_waitlist; readable by admins.';
comment on column public.show_reservations.source is
  'direct (no code), promo (any other code), storytime (code STORYTIME), waitlist (email left with no show on sale).';
comment on column public.show_reservations.story_due_at is
  '11:59pm America/New_York on the Monday after the show, for storytime reservations.';

alter table public.show_reservations enable row level security;

-- Emails and Instagram handles: admins only, the same test mic_claims uses.
create policy show_reservations_select_admin
  on public.show_reservations for select to authenticated
  using (has_role(auth.uid(), 'admin'::app_role) or public.is_current_user_admin());

-- Ticking "story posted" is an admin action.
create policy show_reservations_update_admin
  on public.show_reservations for update to authenticated
  using (has_role(auth.uid(), 'admin'::app_role) or public.is_current_user_admin());

-- Deliberately no insert policy: reserve_show_spot and join_show_waitlist are
-- security definer and are the only way in.

-- 11:59pm New York on the Monday after a date.
--
-- "The Monday after" is the next Monday strictly after the date given, so a
-- show that happens to fall on a Monday gets the following week, not the same
-- night. isodow is 1 for Monday and 7 for Sunday: a Saturday show (6) adds 2
-- days, and a Monday show (1) would add 0, which is bumped to 7.
create or replace function public.storytime_due_at(p_date date)
returns timestamptz
language sql
immutable
set search_path = public
as $$
  select ((p_date + (case ((8 - extract(isodow from p_date)::int) % 7)
                       when 0 then 7
                       else ((8 - extract(isodow from p_date)::int) % 7)
                     end))::text || ' 23:59:00')::timestamp
         at time zone 'America/New_York';
$$;

revoke all on function public.storytime_due_at(date) from public;
grant execute on function public.storytime_due_at(date) to anon, authenticated;

-- Take a free reservation.
create or replace function public.reserve_show_spot(
  p_show_id uuid,
  p_name text,
  p_email text,
  p_instagram_handle text default null,
  p_party_size integer default 1,
  p_promo_code text default null
)
returns public.show_reservations
language plpgsql
security definer
set search_path = public
as $$
declare
  v_code text := nullif(btrim(coalesce(p_promo_code, '')), '');
  v_source text;
  v_show_date date;
  v_due timestamptz;
  v_row public.show_reservations;
begin
  if nullif(btrim(coalesce(p_email, '')), '') is null or position('@' in p_email) = 0 then
    raise exception 'Enter the email you want your confirmation sent to.';
  end if;
  if nullif(btrim(coalesce(p_name, '')), '') is null then
    raise exception 'Enter the name on the reservation.';
  end if;
  if p_show_id is null then
    raise exception 'That show is no longer on sale.';
  end if;

  -- The code decides the source, here rather than in the browser.
  if v_code is null then
    v_source := 'direct';
  elsif upper(v_code) = 'STORYTIME' then
    v_source := 'storytime';
  else
    v_source := 'promo';
  end if;

  if v_source = 'storytime' then
    -- show_date is text on audience_shows, so a row that is not a plain
    -- YYYY-MM-DD falls back to the "no show date" rule rather than failing.
    begin
      select s.show_date::date into v_show_date
      from public.audience_shows s
      where s.id = p_show_id;
    exception
      when others then
        v_show_date := null;
    end;

    if v_show_date is null then
      -- No usable show date: 7 days after the reservation, read in New York.
      -- The Monday rule is not applied to it; the brief says 7 days.
      v_due := (((now() at time zone 'America/New_York')::date + 7)::text || ' 23:59:00')::timestamp
               at time zone 'America/New_York';
    else
      v_due := public.storytime_due_at(v_show_date);
    end if;
  end if;

  insert into public.show_reservations
    (show_id, name, email, instagram_handle, party_size, promo_code, source, story_due_at)
  values (
    p_show_id,
    btrim(p_name),
    lower(btrim(p_email)),
    nullif(btrim(regexp_replace(coalesce(p_instagram_handle, ''), '^@+', '')), ''),
    least(greatest(coalesce(p_party_size, 1), 1), 4),
    v_code,
    v_source,
    v_due
  )
  returning * into v_row;

  return v_row;
end;
$$;

revoke all on function public.reserve_show_spot(uuid, text, text, text, integer, text) from public;
grant execute on function public.reserve_show_spot(uuid, text, text, text, integer, text) to anon, authenticated;

-- An email left while no show is on sale.
create or replace function public.join_show_waitlist(p_email text)
returns public.show_reservations
language plpgsql
security definer
set search_path = public
as $$
declare
  v_row public.show_reservations;
begin
  if nullif(btrim(coalesce(p_email, '')), '') is null or position('@' in p_email) = 0 then
    raise exception 'Enter an email we can tell about the next show.';
  end if;

  insert into public.show_reservations (email, source)
  values (lower(btrim(p_email)), 'waitlist')
  returning * into v_row;

  return v_row;
end;
$$;

revoke all on function public.join_show_waitlist(text) from public;
grant execute on function public.join_show_waitlist(text) to anon, authenticated;
