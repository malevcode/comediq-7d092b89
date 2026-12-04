-- Tickets for Malev & Friends: a code, a running number, and a way to put a
-- ticket on an account after the fact.
--
-- Add-only. show_reservations keeps every column, constraint and policy it
-- already had, and reserve_show_spot is not touched: reserve_show_ticket below
-- calls it rather than repeating its promo rules.

alter table public.show_reservations
  add column if not exists user_id uuid references auth.users(id),
  add column if not exists laughpass boolean not null default false,
  add column if not exists ticket_code text,
  add column if not exists ticket_no integer,
  add column if not exists claimed_at timestamptz;

create unique index if not exists show_reservations_ticket_code_key
  on public.show_reservations (ticket_code)
  where ticket_code is not null;

create index if not exists show_reservations_user_id_idx
  on public.show_reservations (user_id);

comment on column public.show_reservations.ticket_code is
  'Short URL-safe code behind the QR, at comediq.com/t/<code>.';
comment on column public.show_reservations.ticket_no is
  'Running number within one show: 1, 2, 3...';
comment on column public.show_reservations.user_id is
  'Set when a signed-in person reserves, or later when they open their QR and claim it.';

-- A signed-in person can read their own tickets. The admin select policy from
-- 20261203140000 still stands beside this one; a policy is an OR, so adding
-- this takes nothing away.
create policy show_reservations_select_own
  on public.show_reservations for select to authenticated
  using (user_id = auth.uid());

-- Which audience_shows rows are this show. One definition, used by the ticket
-- number, the show number and the website's routing.
create or replace function public.is_malev_show_title(p_title text)
returns boolean
language sql
immutable
set search_path = public
as $$
  select coalesce(p_title, '') ~* 'malev\s*(&|and)\s*friends';
$$;

grant execute on function public.is_malev_show_title(text) to anon, authenticated;

-- "Show #N": how many Malev & Friends nights have happened up to and including
-- this one. show_date is text in YYYY-MM-DD, so it compares correctly as text.
create or replace function public.show_number(p_show_id uuid)
returns integer
language sql
stable
security definer
set search_path = public
as $$
  select count(*)::integer
  from public.audience_shows s
  where public.is_malev_show_title(s.title)
    and s.show_date <= (select t.show_date from public.audience_shows t where t.id = p_show_id);
$$;

grant execute on function public.show_number(uuid) to anon, authenticated;

-- A short, URL-safe, unambiguous code. No 0/O/1/I/L, so a code read off a
-- screen and typed by hand still works.
create or replace function public.generate_ticket_code()
returns text
language plpgsql
volatile
set search_path = public
as $$
declare
  v_alphabet constant text := '23456789ABCDEFGHJKMNPQRSTUVWXYZ';
  v_code text;
  v_try integer := 0;
begin
  loop
    v_code := '';
    for i in 1..8 loop
      v_code := v_code || substr(v_alphabet, 1 + floor(random() * length(v_alphabet))::int, 1);
    end loop;

    exit when not exists (
      select 1 from public.show_reservations r where r.ticket_code = v_code
    );

    v_try := v_try + 1;
    if v_try > 20 then
      raise exception 'Could not make a ticket code. Please try again.';
    end if;
  end loop;

  return v_code;
end;
$$;

revoke all on function public.generate_ticket_code() from public;

-- Reserve, then turn the reservation into a ticket.
--
-- The promo rules (STORYTIME, the Monday deadline, the source) stay where they
-- were: this calls reserve_show_spot and then fills in the ticket fields.
create or replace function public.reserve_show_ticket(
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
  v_user uuid := auth.uid();
  v_row public.show_reservations;
  v_plan text;
  v_laughpass boolean := false;
  v_next integer;
begin
  -- LaughPass is checked before anything is written, so a non-member does not
  -- end up with a reservation they did not get to confirm.
  if coalesce(p_use_laughpass, false) then
    if v_user is null then
      raise exception 'LaughPass is for members. Reserve without it or get LaughPass.';
    end if;

    select p.subscription_plan into v_plan
    from public.profiles p
    where p.user_id = v_user;

    -- Mirrors FREE_SUBSCRIPTION_PLANS in comediq-app src/queries/profile.ts.
    if lower(btrim(coalesce(v_plan, ''))) in ('', 'basic', 'free', 'none', 'trial') then
      raise exception 'LaughPass is for members. Reserve without it or get LaughPass.';
    end if;

    v_laughpass := true;
  end if;

  v_row := public.reserve_show_spot(
    p_show_id, p_name, p_email, p_instagram_handle, p_party_size, p_promo_code
  );

  -- One writer at a time per show, so two people reserving in the same second
  -- cannot both take ticket 7.
  perform pg_advisory_xact_lock(hashtext('malev_ticket_no:' || p_show_id::text));

  select coalesce(max(r.ticket_no), 0) + 1 into v_next
  from public.show_reservations r
  where r.show_id = p_show_id;

  update public.show_reservations
  set ticket_code = public.generate_ticket_code(),
      ticket_no = v_next,
      laughpass = v_laughpass,
      user_id = coalesce(v_user, user_id),
      claimed_at = case when v_user is not null then now() else claimed_at end
  where id = v_row.id
  returning * into v_row;

  return v_row;
end;
$$;

revoke all on function public.reserve_show_ticket(uuid, text, text, text, integer, text, boolean) from public;
grant execute on function public.reserve_show_ticket(uuid, text, text, text, integer, text, boolean) to anon, authenticated;

-- Put a ticket on the signed-in account. This is what the QR link does.
--
-- No role test on purpose: a comedian, an audience member and a producer all
-- claim a ticket the same way, and the only thing that matters is who is
-- signed in.
create or replace function public.claim_ticket(p_code text)
returns public.show_reservations
language plpgsql
security definer
set search_path = public
as $$
declare
  v_user uuid := auth.uid();
  v_row public.show_reservations;
begin
  if v_user is null then
    raise exception 'Sign in to put this ticket on your account.';
  end if;

  select * into v_row
  from public.show_reservations r
  where r.ticket_code = btrim(upper(p_code));

  if v_row.id is null then
    raise exception 'We could not find that ticket.';
  end if;

  if v_row.user_id is not null and v_row.user_id <> v_user then
    raise exception 'This ticket is already on another account.';
  end if;

  if v_row.user_id is null then
    update public.show_reservations
    set user_id = v_user,
        claimed_at = now()
    where id = v_row.id
    returning * into v_row;
  end if;

  return v_row;
end;
$$;

revoke all on function public.claim_ticket(text) from public;
grant execute on function public.claim_ticket(text) to authenticated;
