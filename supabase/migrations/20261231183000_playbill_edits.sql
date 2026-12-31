-- Comedians edit their own playbill page. Add-only. Applied Dec 31, 2026.
create table public.playbill_edits (
  slug text primary key check (slug in ('ari-shield','liz-glazer','ami-kozak','eitan-levine','adam-malev','dovi-neuburger')),
  owner uuid not null,
  name text check (char_length(name) <= 40),
  bio text check (char_length(bio) <= 600),
  instagram text check (instagram ~ '^[A-Za-z0-9._]{0,30}$'),
  photo_url text check (photo_url like 'https://wwqoztrqprqksdubjwgj.supabase.co/storage/v1/object/public/headshots/%'),
  links jsonb not null default '[]'::jsonb check (jsonb_typeof(links) = 'array' and jsonb_array_length(links) <= 4 and pg_column_size(links) < 2000),
  hidden boolean not null default false,
  updated_at timestamptz not null default now()
);
alter table public.playbill_edits enable row level security;

create function public.playbill_name_matches(p_slug text) returns boolean
language sql stable security invoker set search_path = public as $$
  select p_slug in (
    select trim(both '-' from regexp_replace(lower(trim(n)), '[^a-z]+', '-', 'g'))
    from unnest(array[
      auth.jwt() -> 'user_metadata' ->> 'full_name',
      auth.jwt() -> 'user_metadata' ->> 'name',
      (select stage_name from public.profiles where user_id = auth.uid())
    ]) n where n is not null
  )
$$;

create policy playbill_edits_read on public.playbill_edits for select
  using (not hidden or owner = auth.uid());
create policy playbill_edits_insert on public.playbill_edits for insert to authenticated
  with check (owner = auth.uid() and not hidden and public.playbill_name_matches(slug));
create policy playbill_edits_update on public.playbill_edits for update to authenticated
  using ((owner = auth.uid() or hidden) and public.playbill_name_matches(slug))
  with check (owner = auth.uid() and public.playbill_name_matches(slug));
