-- Paid placement on the map.
--
-- A mic can be bought to the top of the map for a date range. While a
-- promotion is running the mic draws as a featured bubble for everyone,
-- including audience members who would not otherwise see mics at all.
--
-- Add-only: a new table, nothing existing touched.

create table if not exists public.mic_map_promotions (
  id uuid primary key default gen_random_uuid(),
  mic_id text not null,
  starts_on date not null,
  ends_on date not null,
  active boolean not null default true,
  note text,
  created_by uuid default auth.uid(),
  created_at timestamptz not null default now(),
  constraint mic_map_promotions_window check (ends_on >= starts_on)
);

create index if not exists mic_map_promotions_mic_idx on public.mic_map_promotions (mic_id);
create index if not exists mic_map_promotions_window_idx on public.mic_map_promotions (starts_on, ends_on);

comment on table public.mic_map_promotions is
  'Paid map placement. A row is live when active and today falls inside its window. Rows are never deleted; switch active off.';

alter table public.mic_map_promotions enable row level security;

-- Anyone may read the promotions running today, because the map draws them for
-- logged-out visitors too. Rows outside their window, or switched off, are
-- admin-only.
create policy mic_map_promotions_select_live
  on public.mic_map_promotions for select to anon, authenticated
  using (
    active is true
    and starts_on <= (now() at time zone 'America/New_York')::date
    and ends_on >= (now() at time zone 'America/New_York')::date
  );

create policy mic_map_promotions_select_admin
  on public.mic_map_promotions for select to authenticated
  using (has_role(auth.uid(), 'admin'::app_role) or public.is_current_user_admin());

create policy mic_map_promotions_insert_admin
  on public.mic_map_promotions for insert to authenticated
  with check (has_role(auth.uid(), 'admin'::app_role) or public.is_current_user_admin());

create policy mic_map_promotions_update_admin
  on public.mic_map_promotions for update to authenticated
  using (has_role(auth.uid(), 'admin'::app_role) or public.is_current_user_admin());

-- No delete policy on purpose.

/**
 * The mic ids with a placement running today.
 *
 * A function as well as the policy, so the map can ask one short question
 * rather than reading the table and filtering in the client.
 */
create or replace function public.live_map_promotions()
returns table (mic_id text)
language sql
stable
security definer
set search_path = public
as $$
  select distinct p.mic_id
  from public.mic_map_promotions p
  where p.active is true
    and p.starts_on <= (now() at time zone 'America/New_York')::date
    and p.ends_on >= (now() at time zone 'America/New_York')::date;
$$;

grant execute on function public.live_map_promotions() to anon, authenticated;
