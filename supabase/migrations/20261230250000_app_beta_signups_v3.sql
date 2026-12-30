-- Beta sign-ups, v3 (Dec 30, 2026). Add-only, beside v1 and v2.
-- Everyone gives name, email, phone. Each role's own answers live in
-- answers jsonb: { comedian: {...}, fan: {...}, producer: {...} }.
create table if not exists public.app_beta_signups_v3 (
  id uuid primary key default gen_random_uuid(),
  roles text[] not null check (cardinality(roles) between 1 and 3 and roles <@ array['comedian','fan','producer']::text[]),
  name text not null check (length(btrim(name)) between 1 and 120),
  email text not null check (email = lower(btrim(email)) and email like '%_@_%._%' and length(email) <= 254),
  phone text not null check (length(btrim(phone)) between 7 and 30),
  answers jsonb not null default '{}'::jsonb check (jsonb_typeof(answers) = 'object' and pg_column_size(answers) <= 20000),
  source text not null default 'new-site' check (length(source) <= 40),
  created_at timestamptz not null default now()
);

alter table public.app_beta_signups_v3 enable row level security;
grant insert on public.app_beta_signups_v3 to anon, authenticated;
grant select on public.app_beta_signups_v3 to authenticated;

create policy "Anyone can sign up for the app beta (v3)"
on public.app_beta_signups_v3 for insert to anon, authenticated
with check (true);

create policy "Admins can read app beta sign-ups (v3)"
on public.app_beta_signups_v3 for select to authenticated
using (exists (select 1 from public.profiles where profiles.user_id = auth.uid() and profiles.isadmin = true));
