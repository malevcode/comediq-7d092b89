-- Beta sign-ups, v2 (Dec 30, 2026). Add-only: a new table beside
-- app_beta_signups, because the beta form now takes comedy fans and show
-- producers too, and the stand-up numbers only apply to comedians.
create table if not exists public.app_beta_signups_v2 (
  id uuid primary key default gen_random_uuid(),
  roles text[] not null check (cardinality(roles) between 1 and 3 and roles <@ array['comedian','fan','producer']::text[]),
  email text not null check (email = lower(btrim(email)) and email like '%_@_%._%' and length(email) <= 254),
  phone text not null check (length(btrim(phone)) between 7 and 30),
  years_standup numeric(4,1) check (years_standup is null or years_standup between 0 and 80),
  sets_per_week int check (sets_per_week is null or sets_per_week between 0 and 50),
  weekly_amount_cents int check (weekly_amount_cents is null or weekly_amount_cents between 0 and 10000000),
  amount_direction text check (amount_direction is null or amount_direction in ('spent','earned')),
  shows_per_month int check (shows_per_month is null or shows_per_month between 0 and 100),
  producer_show text check (producer_show is null or length(producer_show) <= 200),
  source text not null default 'new-site' check (length(source) <= 40),
  created_at timestamptz not null default now()
);

alter table public.app_beta_signups_v2 enable row level security;
grant insert on public.app_beta_signups_v2 to anon, authenticated;
grant select on public.app_beta_signups_v2 to authenticated;

create policy "Anyone can sign up for the app beta (v2)"
on public.app_beta_signups_v2 for insert to anon, authenticated
with check (true);

create policy "Admins can read app beta sign-ups (v2)"
on public.app_beta_signups_v2 for select to authenticated
using (exists (select 1 from public.profiles where profiles.user_id = auth.uid() and profiles.isadmin = true));
