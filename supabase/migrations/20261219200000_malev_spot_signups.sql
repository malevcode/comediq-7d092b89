-- malev_spot_signups: comedians who want a 1 minute spot in the last 20
-- minutes of a Malev & Friends night (/MalevAndFriends).
--
-- Add-only. New table and new function. Nothing existing is changed.
--
-- Written only through join_malev_spot (security definer), the same way
-- show_reservations works. There is no insert policy on purpose. Nobody reads
-- this table from the browser, so there is no select policy either. Adam reads
-- the list in the Supabase dashboard.

create table if not exists public.malev_spot_signups (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  show_date date not null,
  name text not null check (char_length(btrim(name)) between 1 and 80),
  instagram text not null default '',
  email text not null default '',
  constraint malev_spot_signups_contact_present
    check (btrim(instagram) <> '' or btrim(email) <> '')
);

create index if not exists malev_spot_signups_show_date_idx
  on public.malev_spot_signups (show_date, created_at);

alter table public.malev_spot_signups enable row level security;

comment on table public.malev_spot_signups is
  'Comedians who signed up for a 1 minute spot at a Malev & Friends night. Written only through join_malev_spot.';

create or replace function public.join_malev_spot(
  p_show_date date,
  p_name text,
  p_instagram text,
  p_email text
)
returns public.malev_spot_signups
language plpgsql
security definer
set search_path = public
as $$
declare
  v_row public.malev_spot_signups;
begin
  if nullif(btrim(coalesce(p_name, '')), '') is null then
    raise exception 'Add your name so we can call you up.';
  end if;

  if nullif(btrim(coalesce(p_instagram, '')), '') is null
     and nullif(btrim(coalesce(p_email, '')), '') is null then
    raise exception 'Add an Instagram handle or an email so we can reach you.';
  end if;

  insert into public.malev_spot_signups (show_date, name, instagram, email)
  values (
    p_show_date,
    btrim(p_name),
    btrim(coalesce(p_instagram, '')),
    lower(btrim(coalesce(p_email, '')))
  )
  returning * into v_row;

  return v_row;
end;
$$;

revoke all on function public.join_malev_spot(date, text, text, text) from public;
grant execute on function public.join_malev_spot(date, text, text, text) to anon, authenticated;
