-- Promo codes a host can manage, and Partiful-style editing of your own show.
--
-- Add-only. Nothing is dropped or renamed, no existing function or policy is
-- touched: reserve_show_ticket, reserve_show_spot and publish_show all stay
-- exactly as they are, and the new work sits beside them.
--
--   show_promo_codes        the codes, per series or per single date
--   reserve_show_ticket_v2  reserve, with the code looked up in that table
--                           instead of the hardcoded 'STORYTIME'
--   update_own_show         edit your own show, live, with no approval

-- ---------------------------------------------------------------------------
-- 1. The codes
-- ---------------------------------------------------------------------------

create table if not exists public.show_promo_codes (
  id uuid primary key default gen_random_uuid(),
  -- A code belongs to a whole series (an audience_shows parent) or to one
  -- date. At least one of these is set.
  series_id uuid references public.audience_shows(id),
  show_id uuid references public.audience_shows(id),
  code text not null,
  kind text not null default 'promo',
  active boolean not null default true,
  max_uses integer,
  expires_at timestamptz,
  note text,
  created_by uuid not null default auth.uid(),
  created_at timestamptz not null default now(),
  constraint show_promo_codes_target check (series_id is not null or show_id is not null),
  constraint show_promo_codes_kind check (kind in ('promo', 'storytime')),
  constraint show_promo_codes_code_shape check (code = upper(btrim(code)) and length(btrim(code)) > 0)
);

-- One code per series (or per single date). coalesce picks whichever this row
-- is scoped to, so a series code and a one-night code never collide.
create unique index if not exists show_promo_codes_target_code_key
  on public.show_promo_codes (coalesce(series_id, show_id), code);

create index if not exists show_promo_codes_series_idx on public.show_promo_codes (series_id);
create index if not exists show_promo_codes_show_idx on public.show_promo_codes (show_id);

comment on table public.show_promo_codes is
  'Codes a host can hand out for their own show. Replaces the hardcoded STORYTIME going forward.';
comment on column public.show_promo_codes.kind is
  'promo = a plain code. storytime = the reservation owes a StoryTime post, so it gets a Monday deadline.';
comment on column public.show_promo_codes.active is
  'Turning a code off means setting this false. Codes are never deleted.';

alter table public.show_promo_codes enable row level security;

-- Does the signed-in person own the show (or the series) this code is for?
-- Security definer so the policy does not re-enter audience_shows RLS.
create or replace function public.owns_show(p_show_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select p_show_id is not null and (
    has_role(auth.uid(), 'admin'::app_role)
    or public.is_current_user_admin()
    or exists (
      select 1 from public.audience_shows s
      where s.id = p_show_id and s.submitted_by = auth.uid()
    )
    -- Owning the parent is owning the date.
    or exists (
      select 1 from public.audience_shows s
      join public.audience_shows parent on parent.id = s.parent_show_id
      where s.id = p_show_id and parent.submitted_by = auth.uid()
    )
  );
$$;

grant execute on function public.owns_show(uuid) to authenticated;

create policy show_promo_codes_select_owner
  on public.show_promo_codes for select to authenticated
  using (public.owns_show(coalesce(series_id, show_id)));

create policy show_promo_codes_insert_owner
  on public.show_promo_codes for insert to authenticated
  with check (public.owns_show(coalesce(series_id, show_id)));

create policy show_promo_codes_update_owner
  on public.show_promo_codes for update to authenticated
  using (public.owns_show(coalesce(series_id, show_id)));

-- No delete policy on purpose: a spent code stays on the record.

-- The STORYTIME code that used to be hardcoded in reserve_show_spot, now a row
-- on the Malev & Friends series. The old function still knows the word, so
-- nothing breaks while both exist.
insert into public.show_promo_codes (series_id, code, kind, note, created_by)
select '15a72b89-3ea6-4ad3-ab4e-922782c35f14', 'STORYTIME', 'storytime',
       'Seeded 2026-12-06: was hardcoded in reserve_show_spot.',
       '4e092019-f3ed-4120-a4ff-41d2aa02f83e'
where not exists (
  select 1 from public.show_promo_codes
  where coalesce(series_id, show_id) = '15a72b89-3ea6-4ad3-ab4e-922782c35f14'
    and code = 'STORYTIME'
);

-- ---------------------------------------------------------------------------
-- 2. Looking a code up, and counting its uses
-- ---------------------------------------------------------------------------

/** How many reservations have been taken on one code row. */
create or replace function public.promo_code_uses(p_code_id uuid)
returns integer
language sql
stable
security definer
set search_path = public
as $$
  select count(*)::integer
  from public.show_promo_codes c
  join public.show_reservations r
    on upper(btrim(coalesce(r.promo_code, ''))) = c.code
  join public.audience_shows s on s.id = r.show_id
  where c.id = p_code_id
    and (
      (c.show_id is not null and r.show_id = c.show_id)
      or (c.series_id is not null and coalesce(s.parent_show_id, s.id) = c.series_id)
    );
$$;

grant execute on function public.promo_code_uses(uuid) to authenticated;

/**
 * The live code for a show, or null.
 *
 * Looks for a code on the show itself first, then on its series. Only returns
 * one that is active, unexpired and still under max_uses.
 */
create or replace function public.find_show_promo_code(p_show_id uuid, p_code text)
returns public.show_promo_codes
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  v_code text := upper(btrim(coalesce(p_code, '')));
  v_series uuid;
  v_row public.show_promo_codes;
begin
  if v_code = '' then
    return v_row;
  end if;

  select coalesce(s.parent_show_id, s.id) into v_series
  from public.audience_shows s where s.id = p_show_id;

  select * into v_row
  from public.show_promo_codes c
  where c.code = v_code
    and c.active is true
    and (c.expires_at is null or c.expires_at > now())
    and (c.show_id = p_show_id or (c.series_id is not null and c.series_id = v_series))
  -- A code set on the single date beats the same word set on the series.
  order by (c.show_id is not null) desc
  limit 1;

  if v_row.id is null then
    return v_row;
  end if;

  if v_row.max_uses is not null and public.promo_code_uses(v_row.id) >= v_row.max_uses then
    return null;
  end if;

  return v_row;
end;
$$;

grant execute on function public.find_show_promo_code(uuid, text) to anon, authenticated;

-- ---------------------------------------------------------------------------
-- 3. Reserving, with the code looked up rather than hardcoded
-- ---------------------------------------------------------------------------

create or replace function public.reserve_show_ticket_v2(
  p_show_id uuid,
  p_name text,
  p_email text,
  p_instagram_handle text default null,
  p_party_size integer default 1,
  p_promo_code text default null,
  p_use_laughpass boolean default false
)
returns public.show_reservations
language plpgsql
security definer
set search_path = public
as $$
declare
  v_typed text := nullif(btrim(coalesce(p_promo_code, '')), '');
  v_code public.show_promo_codes;
  v_row public.show_reservations;
  v_show_date date;
begin
  -- Check the code before anything is written, so a bad one leaves no row.
  if v_typed is not null then
    v_code := public.find_show_promo_code(p_show_id, v_typed);
    if v_code.id is null then
      raise exception 'That code isn''t active for this show.';
    end if;
  end if;

  v_row := public.reserve_show_ticket(
    p_show_id, p_name, p_email, p_instagram_handle, p_party_size, p_promo_code, p_use_laughpass
  );

  -- The code row decides what the reservation owes, not the word itself. The
  -- old function keys off the literal 'STORYTIME', so this corrects it for any
  -- other code a host invents.
  if v_code.id is not null then
    if v_code.kind = 'storytime' then
      begin
        select s.show_date::date into v_show_date
        from public.audience_shows s where s.id = p_show_id;
      exception
        when others then v_show_date := null;
      end;

      update public.show_reservations
      set source = 'storytime',
          story_due_at = case
            when v_show_date is null
              then (((now() at time zone 'America/New_York')::date + 7)::text || ' 23:59:00')::timestamp
                   at time zone 'America/New_York'
            else public.storytime_due_at(v_show_date)
          end
      where id = v_row.id
      returning * into v_row;
    else
      update public.show_reservations
      set source = 'promo',
          story_due_at = null
      where id = v_row.id
      returning * into v_row;
    end if;
  end if;

  return v_row;
end;
$$;

revoke all on function public.reserve_show_ticket_v2(uuid, text, text, text, integer, text, boolean) from public;
grant execute on function public.reserve_show_ticket_v2(uuid, text, text, text, integer, text, boolean) to anon, authenticated;

-- ---------------------------------------------------------------------------
-- 4. Editing your own show
-- ---------------------------------------------------------------------------

/**
 * Edit a show you listed. Live straight away, no approval step.
 *
 * p_scope 'this' touches the one row. 'upcoming' applies every field except
 * show_date to the future dates in the same series that you also own, because
 * moving every date to one date is never what anybody means.
 */
create or replace function public.update_own_show(
  p_show_id uuid,
  p jsonb,
  p_scope text default 'this'
)
returns public.audience_shows
language plpgsql
security definer
set search_path = public
as $$
declare
  v_user uuid := auth.uid();
  v_row public.audience_shows;
  v_series uuid;
  v_today date := (now() at time zone 'America/New_York')::date;
begin
  if v_user is null then
    raise exception 'Sign in to edit this show.';
  end if;

  select * into v_row from public.audience_shows s where s.id = p_show_id;
  if v_row.id is null then
    raise exception 'We could not find that show.';
  end if;

  if v_row.submitted_by is distinct from v_user
     and not (has_role(v_user, 'admin'::app_role) or public.is_current_user_admin()) then
    raise exception 'That show is not yours to edit.';
  end if;

  update public.audience_shows s
  set
    title = case when p ? 'title' then nullif(btrim(p->>'title'), '') else s.title end,
    venue_name = case when p ? 'venue_name' then nullif(btrim(p->>'venue_name'), '') else s.venue_name end,
    venue_address = case when p ? 'venue_address' then nullif(btrim(p->>'venue_address'), '') else s.venue_address end,
    show_date = case when p ? 'show_date' then nullif(btrim(p->>'show_date'), '') else s.show_date end,
    show_time = case when p ? 'show_time' then nullif(btrim(p->>'show_time'), '') else s.show_time end,
    doors_time = case when p ? 'doors_time' then nullif(btrim(p->>'doors_time'), '') else s.doors_time end,
    ticket_url = case when p ? 'ticket_url' then nullif(btrim(p->>'ticket_url'), '') else s.ticket_url end,
    ticket_price = case when p ? 'ticket_price' then nullif(btrim(p->>'ticket_price'), '') else s.ticket_price end,
    description = case when p ? 'description' then nullif(btrim(p->>'description'), '') else s.description end,
    image_url = case when p ? 'image_url' then nullif(btrim(p->>'image_url'), '') else s.image_url end,
    instagram_handle = case when p ? 'instagram_handle'
      then nullif(btrim(regexp_replace(coalesce(p->>'instagram_handle', ''), '^@+', '')), '')
      else s.instagram_handle end,
    laughpass_free_ticket = case when p ? 'laughpass_free_ticket'
      then coalesce((p->>'laughpass_free_ticket')::boolean, s.laughpass_free_ticket)
      else s.laughpass_free_ticket end,
    laughpass_ticket_limit = case when p ? 'laughpass_ticket_limit'
      then nullif(btrim(coalesce(p->>'laughpass_ticket_limit', '')), '')::integer
      else s.laughpass_ticket_limit end,
    is_active = case when p ? 'is_active'
      then coalesce((p->>'is_active')::boolean, s.is_active)
      else s.is_active end,
    updated_at = now()
  where s.id = p_show_id
  returning * into v_row;

  if coalesce(p_scope, 'this') = 'upcoming' then
    v_series := coalesce(v_row.parent_show_id, v_row.id);

    update public.audience_shows s
    set
      title = case when p ? 'title' then v_row.title else s.title end,
      venue_name = case when p ? 'venue_name' then v_row.venue_name else s.venue_name end,
      venue_address = case when p ? 'venue_address' then v_row.venue_address else s.venue_address end,
      show_time = case when p ? 'show_time' then v_row.show_time else s.show_time end,
      doors_time = case when p ? 'doors_time' then v_row.doors_time else s.doors_time end,
      ticket_url = case when p ? 'ticket_url' then v_row.ticket_url else s.ticket_url end,
      ticket_price = case when p ? 'ticket_price' then v_row.ticket_price else s.ticket_price end,
      description = case when p ? 'description' then v_row.description else s.description end,
      image_url = case when p ? 'image_url' then v_row.image_url else s.image_url end,
      instagram_handle = case when p ? 'instagram_handle' then v_row.instagram_handle else s.instagram_handle end,
      laughpass_free_ticket = case when p ? 'laughpass_free_ticket' then v_row.laughpass_free_ticket else s.laughpass_free_ticket end,
      laughpass_ticket_limit = case when p ? 'laughpass_ticket_limit' then v_row.laughpass_ticket_limit else s.laughpass_ticket_limit end,
      is_active = case when p ? 'is_active' then v_row.is_active else s.is_active end,
      updated_at = now()
    where s.id <> p_show_id
      -- show_date is deliberately never carried across.
      and coalesce(s.parent_show_id, s.id) = v_series
      and s.show_date >= v_today::text
      and s.submitted_by = v_row.submitted_by;
  end if;

  return v_row;
end;
$$;

revoke all on function public.update_own_show(uuid, jsonb, text) from public;
grant execute on function public.update_own_show(uuid, jsonb, text) to authenticated;
