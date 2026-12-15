-- The mic graveyard: why a mic went quiet, and who is trying to revive the room.
--
-- Add-only. Two new columns, one new table, one new view beside the old one.
-- Nothing is dropped, renamed or deleted, no existing view, function or policy
-- is edited, and the historical rows from the original sheet are untouched.

-- ---------------------------------------------------------------------------
-- 1. Why a mic stopped
-- ---------------------------------------------------------------------------
-- There was no "no response" status anywhere. host_outreach records only
-- contacted_at / onboarded_at, venue_outreach records only whether a room is
-- open to a new mic, and venue_history_v1 guesses the end date from
-- mic_edit_history, which only has a row if somebody logged the edit.
--
-- These two columns are the minimum: when the mic went quiet, and why.

alter table public.open_mics_historical add column if not exists inactive_at timestamptz;
alter table public.open_mics_historical add column if not exists inactive_reason text;

comment on column public.open_mics_historical.inactive_at is
  'When this mic moved to the graveyard. Null means it never did. Set by mark_mic_no_response; never cleared by it.';
comment on column public.open_mics_historical.inactive_reason is
  'Short machine reason, e.g. no_response, venue_closed, host_stopped. The page turns no_response into "No response".';

/**
 * The host never wrote back, so the mic leaves the live listings.
 *
 * Scoped to one mic by primary key. It does NOT delete or overwrite the mic:
 * the row stays exactly where it is and simply stops being active, which is
 * what every listing, mics.json and venue_history_v1 already key off.
 *
 * Idempotent: inactive_at is only stamped the first time, so running it twice
 * does not move the date.
 */
create or replace function public.mark_mic_no_response(
  p_mic_id text,
  p_reason text default 'no_response'
)
returns timestamptz
language plpgsql
security definer
set search_path = public
as $$
declare
  v_at timestamptz;
begin
  if not (has_role(auth.uid(), 'admin'::app_role) or public.is_current_user_admin()
          or auth.uid() is null) then
    raise exception 'Admins only';
  end if;

  update public.open_mics_historical
     set active = false,
         signup_enabled = false,
         inactive_at = coalesce(inactive_at, now()),
         inactive_reason = coalesce(inactive_reason, nullif(btrim(p_reason), ''), 'no_response')
   where unique_identifier = p_mic_id
  returning inactive_at into v_at;

  return v_at;
end $$;

revoke all on function public.mark_mic_no_response(text, text) from public, anon;
grant execute on function public.mark_mic_no_response(text, text) to authenticated, service_role;

-- ---------------------------------------------------------------------------
-- 2. The graveyard view
-- ---------------------------------------------------------------------------
-- v3 is v2 plus when and why this venue's mics went quiet. A new view rather
-- than an edit to v2, because views here are add-only too. The page asks for
-- v3 first and falls back to v2 then v1, which is what it already did.

create or replace view public.venue_history_v3
with (security_invoker = true)
as
select h.*,
  ( select m.inactive_at
      from public.open_mics_historical m
     where m.venue_slug = h.slug and m.inactive_at is not null
     order by m.inactive_at desc
     limit 1) as last_mic_inactive_at,
  ( select m.inactive_reason
      from public.open_mics_historical m
     where m.venue_slug = h.slug and m.inactive_at is not null
     order by m.inactive_at desc
     limit 1) as last_mic_inactive_reason
from public.venue_history_v2 h;

comment on view public.venue_history_v3 is
  'venue_history_v2 plus when and why the venue last went quiet. Feeds the mic graveyard on /historical-mics.';

-- ---------------------------------------------------------------------------
-- 3. Revival comments
-- ---------------------------------------------------------------------------
-- NOT called mic_comments: that table already exists and is the per-mic
-- correction thread (useMicComments.ts). This one is per VENUE and is about
-- bringing a dead room back.

create table if not exists public.venue_revival_comments (
  id uuid primary key default gen_random_uuid(),
  venue_slug text not null references public.venues(slug),
  user_id uuid not null default auth.uid() references public.profiles(user_id),
  status text not null,
  body text,
  created_at timestamptz not null default now(),
  -- Moderation. A hidden row stops being readable; it is never deleted.
  hidden_at timestamptz,
  -- Somebody flagged it for Adam to look at.
  reported_at timestamptz,
  constraint venue_revival_comments_status_known check (status in (
    'trying_to_revive',
    'checked_with_owner',
    'seem_interested',
    'not_interested',
    'general_update'
  )),
  constraint venue_revival_comments_body_length check (body is null or length(body) <= 500)
);

comment on table public.venue_revival_comments is
  'Who is trying to bring a dead room back. One row per update. Never hard deleted: hidden_at hides it instead.';

create index if not exists venue_revival_comments_venue_idx
  on public.venue_revival_comments (venue_slug, created_at desc);

alter table public.venue_revival_comments enable row level security;

-- Anyone, signed in or not, reads the visible ones. The page is public.
create policy venue_revival_comments_select_visible
  on public.venue_revival_comments for select to anon, authenticated
  using (hidden_at is null);

-- An admin also sees hidden and reported ones, to moderate.
create policy venue_revival_comments_select_admin
  on public.venue_revival_comments for select to authenticated
  using (has_role(auth.uid(), 'admin'::app_role) or public.is_current_user_admin());

-- Only signed in, and only as yourself.
create policy venue_revival_comments_insert_own
  on public.venue_revival_comments for insert to authenticated
  with check (user_id = auth.uid());

-- No update policy and no delete policy on purpose. Hiding and reporting go
-- through the two functions below, so nobody can edit a comment after the fact
-- or quietly unhide one.

/**
 * No more than 10 comments an hour from one person.
 *
 * A trigger rather than a policy, because a policy cannot count rows it is in
 * the middle of inserting. Counts only that user's own rows.
 */
create or replace function public.venue_revival_comments_rate_limit()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_recent integer;
begin
  select count(*) into v_recent
  from public.venue_revival_comments
  where user_id = new.user_id
    and created_at > now() - interval '1 hour';

  if v_recent >= 10 then
    raise exception 'That is a lot of updates in one hour. Try again later.';
  end if;

  return new;
end $$;

-- create OR REPLACE, not drop-then-create: nothing in this project drops.
create or replace trigger venue_revival_comments_rate_limit_trg
  before insert on public.venue_revival_comments
  for each row execute function public.venue_revival_comments_rate_limit();

/** Hide your own comment. Yours only, and it is never deleted. */
create or replace function public.hide_my_revival_comment(p_id uuid)
returns boolean
language plpgsql
security definer
set search_path = public
as $$
declare
  v_hit integer;
begin
  update public.venue_revival_comments
     set hidden_at = coalesce(hidden_at, now())
   where id = p_id
     and user_id = auth.uid();
  get diagnostics v_hit = row_count;
  return v_hit > 0;
end $$;

revoke all on function public.hide_my_revival_comment(uuid) from public, anon;
grant execute on function public.hide_my_revival_comment(uuid) to authenticated;

/**
 * Flag a comment for Adam. Stamps the time and nothing else: the comment stays
 * visible until he decides, because hiding on a single report would let one
 * person silence another.
 */
create or replace function public.report_revival_comment(p_id uuid)
returns boolean
language plpgsql
security definer
set search_path = public
as $$
declare
  v_hit integer;
begin
  if auth.uid() is null then
    return false;
  end if;

  update public.venue_revival_comments
     set reported_at = coalesce(reported_at, now())
   where id = p_id;
  get diagnostics v_hit = row_count;
  return v_hit > 0;
end $$;

revoke all on function public.report_revival_comment(uuid) from public, anon;
grant execute on function public.report_revival_comment(uuid) to authenticated;
