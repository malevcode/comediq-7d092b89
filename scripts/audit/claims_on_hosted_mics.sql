-- READ ONLY. Lists approved claims on mics that already had a host before
-- the claim. Changes nothing: it runs inside a READ ONLY transaction and
-- rolls back.
--
-- Run:  psql "$DATABASE_URL" -f scripts/audit/claims_on_hosted_mics.sql
--   or paste into the Supabase SQL editor.
--
-- Limit to know about: mic_hosts has no "approved at" column and no trigger
-- on updated_at, so the database cannot say WHEN a row became verified.
-- PR 328 approved its backlog with a bare UPDATE, which left no trace. So
-- this lists every approved claim where an earlier host existed, at any time,
-- and marks the ones created after PR 328 merged (2026-11-26 23:06 UTC).
-- Under the pre-328 rule, every row listed here should have stayed pending.

begin transaction read only;

with pr328 as (select timestamptz '2026-11-26 23:06:31+00' as merged_at),

-- Source 1: mic_hosts. Hit = another user has an earlier row on the same mic.
mic_hosts_hits as (
  select
    'mic_hosts'::text               as source,
    h.id                            as claim_id,
    h.mic_id::text                  as mic_id,
    h.user_id                       as claimer_id,
    h.created_at                    as claimed_at,
    prior.user_id                   as earlier_host_id,
    prior.created_at                as earlier_host_since
  from public.mic_hosts h
  join lateral (
    select p.user_id, p.created_at
    from public.mic_hosts p
    where p.mic_id::text = h.mic_id::text
      and p.user_id is distinct from h.user_id
      and p.created_at < h.created_at
    order by p.created_at
    limit 1
  ) prior on true
  where h.is_verified is true
),

-- Source 2: mic_claims. Hit = the mic's creator_id is someone else, or
-- another user has an earlier approved claim / verified mic_hosts row.
mic_claims_hits as (
  select
    'mic_claims'::text, c.id, c.mic_id, c.user_id, c.created_at,
    coalesce(m.creator_id, prior.user_id),
    prior.created_at
  from public.mic_claims c
  join public.open_mics_historical m on m.unique_identifier::text = c.mic_id
  left join lateral (
    select x.user_id, x.created_at from (
      select user_id, created_at from public.mic_hosts
       where mic_id::text = c.mic_id and is_verified is true
      union all
      select user_id, created_at from public.mic_claims
       where mic_id = c.mic_id and status = 'approved'
    ) x
    where x.user_id is distinct from c.user_id and x.created_at < c.created_at
    order by x.created_at limit 1
  ) prior on true
  where c.status = 'approved'
    and (prior.user_id is not null
         or (m.creator_id is not null and m.creator_id is distinct from c.user_id))
),

hits as (select * from mic_hosts_hits union all select * from mic_claims_hits)

select
  hits.source,
  hits.claim_id,
  m.open_mic,
  m.venue_name,
  m.day,
  m.hosts_organizers               as listed_host_text,
  hits.claimer_id,
  hits.claimed_at,
  hits.earlier_host_id,
  hits.earlier_host_since,
  hits.claimed_at >= (select merged_at from pr328) as claimed_after_pr328
from hits
join public.open_mics_historical m on m.unique_identifier::text = hits.mic_id
order by hits.claimed_at;

-- Context: how many approved claims exist at all.
select 'mic_hosts verified' as what, count(*) from public.mic_hosts where is_verified is true
union all
select 'mic_claims approved', count(*) from public.mic_claims where status = 'approved'
union all
select 'claims created after PR 328', 
       (select count(*) from public.mic_hosts where created_at >= timestamptz '2026-11-26 23:06:31+00')
     + (select count(*) from public.mic_claims where created_at >= timestamptz '2026-11-26 23:06:31+00');

rollback;
