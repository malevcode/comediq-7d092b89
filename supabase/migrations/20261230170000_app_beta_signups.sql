-- Beta tester sign-ups for the Comediq app (from "Get the app" on /new). Add-only.
create table if not exists public.app_beta_signups (
  id uuid primary key default gen_random_uuid(),
  email text not null check (email = lower(btrim(email)) and email like '%_@_%._%' and length(email) <= 254),
  phone text not null check (length(btrim(phone)) between 7 and 30),
  years_standup numeric(4,1) not null check (years_standup between 0 and 80),
  sets_per_week int not null check (sets_per_week between 0 and 50),
  weekly_amount_cents int not null check (weekly_amount_cents between 0 and 10000000),
  amount_direction text not null default 'spent' check (amount_direction in ('spent','earned')),
  source text not null default 'new-site' check (length(source) <= 40),
  created_at timestamptz not null default now()
);

alter table public.app_beta_signups enable row level security;
grant insert on public.app_beta_signups to anon, authenticated;
grant select on public.app_beta_signups to authenticated;

create policy "Anyone can sign up for the app beta"
on public.app_beta_signups for insert to anon, authenticated
with check (true);

create policy "Admins can read app beta sign-ups"
on public.app_beta_signups for select to authenticated
using (exists (select 1 from public.profiles where profiles.user_id = auth.uid() and profiles.isadmin = true));
