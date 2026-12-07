-- A directory of the people who host NYC mics, so we can text them weekly.
--
-- Add-only. Nothing existing is dropped, renamed, edited or deleted, and the
-- backfill at the bottom only ever INSERTs. open_mics_historical is read and
-- never written.
--
-- ---------------------------------------------------------------------------
-- Naming, which is not what was asked for and is worth reading
-- ---------------------------------------------------------------------------
-- This was specified as a new table called `mic_hosts`. That name is already
-- taken: `public.mic_hosts` is the mic CLAIMS table (id, mic_id, user_id,
-- is_verified), 50 rows live, used by the claim flow and by
-- `lock_claimed_mics`. It is one row per (person, mic) claim, so it cannot
-- hold one phone number per host, and the add-only rule forbids renaming it.
--
-- So the host directory is `mic_host_people` — one row per person or room we
-- can contact. Every column asked for is here. `mic_hosts` is untouched.
--
-- `mic_host_people.user_id` is the join back to a Comediq account, which is
-- how a directory row and a claim row (`mic_hosts.user_id`) line up later.
--
-- ---------------------------------------------------------------------------
-- Why mic ids are text here
-- ---------------------------------------------------------------------------
-- `open_mics_historical.unique_identifier` is TEXT, and is the primary key.
-- The earlier migration `20261021130000_host_confirmation_texts.sql` declared
-- `mic_id uuid references open_mics_historical(unique_identifier)`, which
-- cannot be applied against this database at all — which is why neither
-- `mic_host_contacts` nor `mic_confirmation_texts` exists today. That file is
-- left alone (add-only); `mic_confirmation_texts` is created here instead,
-- with every column that file wanted, plus `host_id` and `week_of`.

-- ---------------------------------------------------------------------------
-- 1. The host directory
-- ---------------------------------------------------------------------------

create table if not exists public.mic_host_people (
  id uuid primary key default gen_random_uuid(),
  name text,
  -- Lowercase, no leading @, no URL. The handle IS the identity here: it is
  -- the only contact channel we have for most hosts today.
  instagram text unique,
  phone text,                       -- E.164, e.g. +12125550123
  email text,
  user_id uuid references public.profiles(user_id),
  -- The random value in the host's own link. Not a uuid, so it cannot be
  -- confused with a row id, and not guessable from one.
  confirm_token text not null unique
    default replace(gen_random_uuid()::text, '-', '') || replace(gen_random_uuid()::text, '-', ''),
  text_consent_at timestamptz,      -- when they ticked the weekly-text box
  phone_verified_at timestamptz,    -- when they proved the number is theirs
  opted_out_at timestamptz,         -- STOP, or they unticked the box
  source text,                      -- where the row came from
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint mic_host_people_instagram_clean
    check (instagram is null or (instagram = lower(instagram) and instagram !~ '[@/[:space:]]')),
  constraint mic_host_people_phone_e164
    check (phone is null or phone ~ '^\+[1-9][0-9]{7,14}$')
);

comment on table public.mic_host_people is
  'One row per mic host we can contact. Private: admins only, never in mics.json. Named mic_host_people because mic_hosts is the claims table.';
comment on column public.mic_host_people.confirm_token is
  'Random per-host secret in comediq.com/host/confirm/<token>. The only key the public form accepts.';

create index if not exists mic_host_people_instagram_idx on public.mic_host_people (instagram);

-- ---------------------------------------------------------------------------
-- 2. Which mics each host runs
-- ---------------------------------------------------------------------------

create table if not exists public.mic_host_links (
  mic_id text not null references public.open_mics_historical(unique_identifier),
  host_id uuid not null references public.mic_host_people(id),
  -- 'host'  the handle was in hosts_organizers, so it is the host's own
  -- 'contact' the handle was only in changes_updates, so it is often the
  --           room's account rather than a person
  role text not null default 'host',
  source text,
  created_at timestamptz not null default now(),
  primary key (mic_id, host_id)
);

comment on table public.mic_host_links is
  'Join table: which mics a host runs. A mic can have several hosts and a host can run several mics.';

create index if not exists mic_host_links_host_idx on public.mic_host_links (host_id);

-- ---------------------------------------------------------------------------
-- 3. The text log
-- ---------------------------------------------------------------------------

create table if not exists public.mic_confirmation_texts (
  id uuid primary key default gen_random_uuid(),
  -- Null for a weekly text, which is about a host and not a single mic.
  mic_id text references public.open_mics_historical(unique_identifier),
  host_id uuid references public.mic_host_people(id),
  phone text,
  kind text not null check (kind in ('verify', 'confirm', 'weekly', 'host_said_no')),
  occurrence_date date,             -- the show date a 'confirm' text is about
  week_of date,                     -- the Sunday of the week a 'weekly' text covers
  body text,
  status text not null default 'sent',
  provider_id text,
  sent_at timestamptz not null default now(),
  reply text,
  replied_at timestamptz
);

comment on table public.mic_confirmation_texts is
  'Every text sent and every reply, plus host_said_no rows from the confirm form. A no NEVER changes the mic; Adam reviews these by hand.';

create unique index if not exists mic_confirmation_texts_weekly_once
  on public.mic_confirmation_texts (host_id, week_of) where kind = 'weekly';
create index if not exists mic_confirmation_texts_host_idx
  on public.mic_confirmation_texts (host_id, sent_at desc);

-- ---------------------------------------------------------------------------
-- 4. Row level security: admins only, all three
-- ---------------------------------------------------------------------------

alter table public.mic_host_people enable row level security;
alter table public.mic_host_links enable row level security;
alter table public.mic_confirmation_texts enable row level security;

-- Phone numbers and emails. No anon read, no authenticated read, no public
-- read. The host's own form reaches its row through host_confirm_* below,
-- which are security definer and take the token.
create policy mic_host_people_select_admin on public.mic_host_people
  for select to authenticated
  using (has_role(auth.uid(), 'admin'::app_role) or public.is_current_user_admin());
create policy mic_host_people_insert_admin on public.mic_host_people
  for insert to authenticated
  with check (has_role(auth.uid(), 'admin'::app_role) or public.is_current_user_admin());
create policy mic_host_people_update_admin on public.mic_host_people
  for update to authenticated
  using (has_role(auth.uid(), 'admin'::app_role) or public.is_current_user_admin());

create policy mic_host_links_select_admin on public.mic_host_links
  for select to authenticated
  using (has_role(auth.uid(), 'admin'::app_role) or public.is_current_user_admin());
create policy mic_host_links_insert_admin on public.mic_host_links
  for insert to authenticated
  with check (has_role(auth.uid(), 'admin'::app_role) or public.is_current_user_admin());

create policy mic_confirmation_texts_select_admin on public.mic_confirmation_texts
  for select to authenticated
  using (has_role(auth.uid(), 'admin'::app_role) or public.is_current_user_admin());

-- No delete policy on any of the three, on purpose.

-- ---------------------------------------------------------------------------
-- 5. Phone numbers in one shape
-- ---------------------------------------------------------------------------

/**
 * A typed phone number as +E.164, or null if it cannot be read as one.
 *
 * Returns null rather than raising, because the host form saves a name and an
 * Instagram handle even when the phone is a typo, and losing the whole
 * submission over a stray character is the worse outcome.
 *
 * Named host_phone_e164 and not normalize_phone so it cannot collide with the
 * normalize_phone in the never-applied 20261021130000 migration.
 */
create or replace function public.host_phone_e164(p_phone text)
returns text
language plpgsql
immutable
set search_path = public
as $$
declare
  raw text := btrim(coalesce(p_phone, ''));
  digits text := regexp_replace(raw, '\D', '', 'g');
begin
  if raw = '' then
    return null;
  elsif left(raw, 1) = '+' then
    if length(digits) between 8 and 15 then return '+' || digits; end if;
  elsif length(digits) = 10 then
    return '+1' || digits;
  elsif length(digits) = 11 and left(digits, 1) = '1' then
    return '+' || digits;
  end if;
  return null;
end $$;

-- ---------------------------------------------------------------------------
-- 6. Reading hosts out of the free text we already have
-- ---------------------------------------------------------------------------

/**
 * One row per (mic, host handle) found in open_mics_historical.
 *
 * hosts_organizers and changes_updates are free text a human typed. The rules,
 * in order:
 *
 *  - Emails are blanked out BEFORE handles are hunted, so "comedymics@gmail.com"
 *    does not become the handle "gmail.com".
 *  - Handles are read as @name and as instagram.com/name. One live row stores
 *    it only as a URL (Comedia Times Square, https://instagram.com/grislypear),
 *    and it would be missed by an @ search.
 *  - Every handle in hosts_organizers is a host, so "@fallonboles and
 *    @vassileiakazee" gives two. That column is the person.
 *  - changes_updates is used ONLY when hosts_organizers has no handle at all,
 *    and the link is marked role='contact', because that column usually holds
 *    the room's account rather than the host's.
 *  - The name is whatever is left of hosts_organizers once handles and URLs
 *    are removed. Joining words left stranded ("and", "&", "w/") are not names.
 *
 * security_invoker so the reader's own permissions on open_mics_historical apply.
 */
create or replace view public.mic_host_parse_v1
with (security_invoker = true)
as
with nyc as (
  select unique_identifier, hosts_organizers, changes_updates, sign_up_instructions
  from public.open_mics_historical
  where active is true and city = 'New York'
),
clean as (
  select
    unique_identifier as mic_id,
    regexp_replace(coalesce(hosts_organizers, ''), '[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}', ' ', 'g') as hosts_clean,
    regexp_replace(coalesce(changes_updates, ''), '[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}', ' ', 'g') as changes_clean,
    lower((regexp_match(
      concat_ws(' ', hosts_organizers, changes_updates, sign_up_instructions),
      '[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}'))[1]) as email
  from nyc
),
named as (
  select
    mic_id, hosts_clean, changes_clean, email,
    nullif(btrim(regexp_replace(
      regexp_replace(
        regexp_replace(hosts_clean, '(?:https?://)?(?:www\.)?instagram\.com/[A-Za-z0-9._]+', ' ', 'g'),
        '@[A-Za-z0-9._]+', ' ', 'g'),
      '\s+', ' ', 'g'), ' ,&/-'), '') as leftover_name
  from clean
),
own as (
  select mic_id, leftover_name, email,
    lower(btrim((regexp_matches(hosts_clean, '(?:instagram\.com/|@)([A-Za-z0-9._]{2,30})', 'g'))[1], '.')) as handle
  from named
),
room as (
  select mic_id, leftover_name, email,
    lower(btrim((regexp_match(changes_clean, '(?:instagram\.com/|@)([A-Za-z0-9._]{2,30})'))[1], '.')) as handle
  from named
)
select mic_id, handle, 'host'::text as role,
  case when lower(coalesce(leftover_name, '')) in ('and', 'with', 'w/', 'plus', '&', 'x') then null else leftover_name end as name,
  email
from own
where handle is not null and handle !~ '\.(com|net|org|edu|co|io)$'
union all
select r.mic_id, r.handle, 'contact'::text,
  case when lower(coalesce(r.leftover_name, '')) in ('and', 'with', 'w/', 'plus', '&', 'x') then null else r.leftover_name end,
  r.email
from room r
where r.handle is not null and r.handle !~ '\.(com|net|org|edu|co|io)$'
  and not exists (select 1 from own o where o.mic_id = r.mic_id and o.handle is not null);

comment on view public.mic_host_parse_v1 is
  'Hosts read out of the free text in open_mics_historical. Read-only; feeds backfill_mic_host_people().';

/**
 * Add any host and link the parse finds and the directory does not have yet.
 *
 * Insert only, and safe to run again: nothing is updated and nothing is
 * deleted, so a name Adam or a host has corrected by hand is never overwritten
 * by the free text it came from. Run it after a batch of new mics.
 *
 * The name stored is the one that appears on the most of that host's mics, so
 * a club account that ten different people are typed against gets the
 * commonest name rather than a random one. The admin report shows every
 * variant next to it.
 */
create or replace function public.backfill_mic_host_people()
returns table (hosts_added integer, links_added integer)
language plpgsql
security definer
set search_path = public
as $$
declare
  v_hosts integer := 0;
  v_links integer := 0;
begin
  if not (has_role(auth.uid(), 'admin'::app_role) or public.is_current_user_admin()
          or auth.uid() is null) then
    raise exception 'Admins only';
  end if;

  with name_counts as (
    select handle, name, count(*) as n
    from public.mic_host_parse_v1
    where name is not null
    group by handle, name
  ),
  best_name as (
    -- The name on the most of that host's mics. Ties go to the shorter one,
    -- which is nearly always the person rather than a list of people.
    select distinct on (handle) handle, name
    from name_counts
    order by handle, n desc, length(name), name
  ),
  best_email as (
    select distinct on (handle) handle, email
    from public.mic_host_parse_v1
    where email is not null
    order by handle, email
  ),
  added as (
    insert into public.mic_host_people (name, instagram, email, source)
    select distinct n.name, p.handle, e.email, 'open_mics_historical'
    from public.mic_host_parse_v1 p
    left join best_name n on n.handle = p.handle
    left join best_email e on e.handle = p.handle
    on conflict (instagram) do nothing
    returning 1
  )
  select count(*)::integer into v_hosts from added;

  with added as (
    insert into public.mic_host_links (mic_id, host_id, role, source)
    -- A pair can only come from one branch of the parse, but be explicit:
    -- being named as the host beats being the room's account.
    select p.mic_id, h.id,
      case when bool_or(p.role = 'host') then 'host' else 'contact' end,
      'open_mics_historical'
    from public.mic_host_parse_v1 p
    join public.mic_host_people h on h.instagram = p.handle
    group by p.mic_id, h.id
    on conflict (mic_id, host_id) do nothing
    returning 1
  )
  select count(*)::integer into v_links from added;

  return query select v_hosts, v_links;
end $$;

revoke all on function public.backfill_mic_host_people() from public, anon;
grant execute on function public.backfill_mic_host_people() to authenticated, service_role;

-- ---------------------------------------------------------------------------
-- 7. The host's own form, reached by token and without signing in
-- ---------------------------------------------------------------------------

/**
 * Everything the form at /host/confirm/:token needs, for that token only.
 *
 * Returns one row, or no rows for a token that does not exist. The id is
 * deliberately NOT returned: the token is the only handle the page gets.
 */
create or replace function public.host_confirm_load(p_token text)
returns table (
  name text,
  instagram text,
  phone text,
  email text,
  texts_on boolean,
  mics jsonb
)
language sql
stable
security definer
set search_path = public
as $$
  select
    h.name, h.instagram, h.phone, h.email,
    (h.text_consent_at is not null and h.opted_out_at is null) as texts_on,
    coalesce((
      select jsonb_agg(jsonb_build_object(
               'mic_id', m.unique_identifier,
               'name', m.open_mic,
               'venue', m.venue_name,
               'day', m.day,
               'time', m.start_time)
             order by m.day, m.start_time)
      from public.mic_host_links l
      join public.open_mics_historical m on m.unique_identifier = l.mic_id
      where l.host_id = h.id and m.active is true
    ), '[]'::jsonb) as mics
  from public.mic_host_people h
  where h.confirm_token = p_token
    and length(coalesce(p_token, '')) >= 32
  limit 1;
$$;

revoke all on function public.host_confirm_load(text) from public;
grant execute on function public.host_confirm_load(text) to anon, authenticated;

/**
 * Save what the host typed. Only ever touches the row holding that token.
 *
 * - The WHERE is on confirm_token, so no caller can reach another host's row,
 *   and the token is never returned by anything a visitor can read.
 * - Ticking the box records text_consent_at and clears opted_out_at. Unticking
 *   sets opted_out_at. Consent time is only stamped when it was not already
 *   there, so a second save does not restart the clock.
 * - A changed phone number clears phone_verified_at: the new number has not
 *   proved itself yet.
 * - p_off is the mic ids the host answered "no" to. Each becomes a
 *   host_said_no row in mic_confirmation_texts and NOTHING ELSE. No mic is
 *   switched off, no column on open_mics_historical is touched. Adam reviews.
 */
create or replace function public.host_confirm_save(
  p_token text,
  p_name text,
  p_instagram text,
  p_phone text,
  p_email text,
  p_consent boolean,
  p_off text[] default '{}'
)
returns text
language plpgsql
security definer
set search_path = public
as $$
declare
  v_host public.mic_host_people%rowtype;
  v_handle text;
  v_phone text;
  v_mic text;
begin
  if length(coalesce(p_token, '')) < 32 then
    return 'unknown';
  end if;

  select * into v_host from public.mic_host_people where confirm_token = p_token;
  if not found then
    return 'unknown';
  end if;

  -- Strip @, a full profile URL, spaces and a trailing slash.
  v_handle := nullif(lower(btrim(regexp_replace(
    coalesce(p_instagram, ''), '^.*instagram\.com/|[@[:space:]/]', '', 'g'), '.')), '');
  if v_handle is not null and v_handle !~ '^[a-z0-9._]{2,30}$' then
    v_handle := null;
  end if;
  -- Another host already has that handle: keep the one we know is theirs.
  if v_handle is not null and exists (
    select 1 from public.mic_host_people o where o.instagram = v_handle and o.id <> v_host.id
  ) then
    v_handle := v_host.instagram;
  end if;

  v_phone := public.host_phone_e164(p_phone);

  update public.mic_host_people set
    name = coalesce(nullif(btrim(coalesce(p_name, '')), ''), name),
    instagram = coalesce(v_handle, instagram),
    phone = coalesce(v_phone, phone),
    email = coalesce(nullif(lower(btrim(coalesce(p_email, ''))), ''), email),
    phone_verified_at = case
      when v_phone is not null and v_phone <> coalesce(phone, '') then null
      else phone_verified_at end,
    text_consent_at = case
      when p_consent then coalesce(text_consent_at, now())
      else text_consent_at end,
    opted_out_at = case when p_consent then null else now() end,
    source = coalesce(source, 'host_confirm_form'),
    updated_at = now()
  where confirm_token = p_token;

  -- A "no" is logged and nothing more.
  foreach v_mic in array coalesce(p_off, '{}')
  loop
    if exists (select 1 from public.mic_host_links l where l.host_id = v_host.id and l.mic_id = v_mic) then
      insert into public.mic_confirmation_texts (mic_id, host_id, kind, week_of, body, status)
      values (v_mic, v_host.id, 'host_said_no',
              ((now() at time zone 'America/New_York')::date
                - extract(dow from (now() at time zone 'America/New_York')::date)::integer),
              'Host answered no on the confirm form', 'logged');
    end if;
  end loop;

  return 'saved';
end $$;

revoke all on function public.host_confirm_save(text, text, text, text, text, boolean, text[]) from public;
grant execute on function public.host_confirm_save(text, text, text, text, text, boolean, text[]) to anon, authenticated;

-- ---------------------------------------------------------------------------
-- 8. Backfill, now
-- ---------------------------------------------------------------------------

select public.backfill_mic_host_people();
