-- Counting visitors, and keeping track of which hosts we have asked.
--
-- Add-only. Nothing existing is edited or dropped.
--
-- No paid service anywhere in here: the visitor count is our own table, so
-- there is nothing to buy and nothing leaves the project.

-- ---------------------------------------------------------------------------
-- 1. Daily unique visitors
-- ---------------------------------------------------------------------------

create table if not exists public.daily_visitors (
  day date not null,
  visitor_id text not null,
  source text not null default 'web',
  user_id uuid references auth.users(id),
  first_path text,
  referrer text,
  created_at timestamptz not null default now(),
  primary key (day, visitor_id),
  constraint daily_visitors_source check (source in ('web', 'app'))
);

create index if not exists daily_visitors_day_idx on public.daily_visitors (day);

comment on table public.daily_visitors is
  'One row per browser or device per day. visitor_id is a random string the client keeps; it is not tied to a person.';

alter table public.daily_visitors enable row level security;

-- Admins read it. Nobody else selects at all: the only way in is log_visit.
create policy daily_visitors_select_admin
  on public.daily_visitors for select to authenticated
  using (has_role(auth.uid(), 'admin'::app_role) or public.is_current_user_admin());

/**
 * Record that this browser or device showed up today.
 *
 * Security definer with no insert policy behind it, so a visitor can add their
 * own row and read nobody's. Called once a day per client; the primary key
 * makes a second call the same day a no-op.
 */
create or replace function public.log_visit(
  p_visitor_id text,
  p_source text default 'web',
  p_path text default null,
  p_referrer text default null
)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_id text := nullif(btrim(coalesce(p_visitor_id, '')), '');
begin
  if v_id is null or length(v_id) > 100 then
    return;
  end if;

  insert into public.daily_visitors (day, visitor_id, source, user_id, first_path, referrer)
  values (
    (now() at time zone 'America/New_York')::date,
    v_id,
    case when lower(coalesce(p_source, 'web')) = 'app' then 'app' else 'web' end,
    auth.uid(),
    left(nullif(btrim(coalesce(p_path, '')), ''), 300),
    left(nullif(btrim(coalesce(p_referrer, '')), ''), 300)
  )
  on conflict (day, visitor_id) do nothing;
end;
$$;

revoke all on function public.log_visit(text, text, text, text) from public;
grant execute on function public.log_visit(text, text, text, text) to anon, authenticated;

/** Daily counts for the growth dashboard, split by where they came from. */
create or replace function public.visitor_counts(p_days integer default 30)
returns table (day date, web integer, app integer, total integer)
language sql
stable
security definer
set search_path = public
as $$
  select
    v.day,
    count(*) filter (where v.source = 'web')::integer as web,
    count(*) filter (where v.source = 'app')::integer as app,
    count(*)::integer as total
  from public.daily_visitors v
  where v.day >= (now() at time zone 'America/New_York')::date - greatest(coalesce(p_days, 30), 1)
    and (has_role(auth.uid(), 'admin'::app_role) or public.is_current_user_admin())
  group by v.day
  order by v.day;
$$;

grant execute on function public.visitor_counts(integer) to authenticated;

/** The busiest landing pages and referrers, for the last week. Admins only. */
create or replace function public.visitor_sources(p_days integer default 7)
returns table (kind text, label text, visits integer)
language sql
stable
security definer
set search_path = public
as $$
  with recent as (
    select * from public.daily_visitors v
    where v.day >= (now() at time zone 'America/New_York')::date - greatest(coalesce(p_days, 7), 1)
      and (has_role(auth.uid(), 'admin'::app_role) or public.is_current_user_admin())
  )
  (
    select 'path'::text, coalesce(nullif(first_path, ''), '(none)'), count(*)::integer
    from recent group by 2 order by 3 desc limit 5
  )
  union all
  (
    select 'referrer'::text, coalesce(nullif(referrer, ''), '(direct)'), count(*)::integer
    from recent group by 2 order by 3 desc limit 5
  );
$$;

grant execute on function public.visitor_sources(integer) to authenticated;

-- ---------------------------------------------------------------------------
-- 2. Who we have asked to come on board
-- ---------------------------------------------------------------------------

create table if not exists public.host_outreach (
  mic_id text primary key,
  contacted_at timestamptz,
  onboarded_at timestamptz,
  note text,
  updated_at timestamptz not null default now()
);

comment on table public.host_outreach is
  'One row per mic we have reached out to about taking signups on Comediq. Rows are never deleted; clearing a tick sets contacted_at back to null.';

alter table public.host_outreach enable row level security;

create policy host_outreach_select_admin
  on public.host_outreach for select to authenticated
  using (has_role(auth.uid(), 'admin'::app_role) or public.is_current_user_admin());

create policy host_outreach_insert_admin
  on public.host_outreach for insert to authenticated
  with check (has_role(auth.uid(), 'admin'::app_role) or public.is_current_user_admin());

create policy host_outreach_update_admin
  on public.host_outreach for update to authenticated
  using (has_role(auth.uid(), 'admin'::app_role) or public.is_current_user_admin());

-- No delete policy on purpose.
