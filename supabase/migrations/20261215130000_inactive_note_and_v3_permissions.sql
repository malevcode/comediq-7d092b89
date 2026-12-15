-- A note next to the reason, and a fix to how venue_history_v3 reads.
--
-- Add-only: one nullable column and a replacement of a view created minutes
-- earlier in 20261215120000. Nothing existing is dropped, renamed or deleted.

alter table public.open_mics_historical add column if not exists inactive_note text;

comment on column public.open_mics_historical.inactive_note is
  'Short human note shown on the graveyard card, e.g. "Venue said it was not bringing in money."';

-- inactive_reason is free text with no check constraint, so a second value
-- like cancelled_by_venue needs no schema change to be allowed.

-- ---------------------------------------------------------------------------
-- Why this view is replaced
-- ---------------------------------------------------------------------------
-- v3 was first created with `security_invoker = true`, which v1 and v2 do not
-- use. That made its subqueries read open_mics_historical AS THE VISITOR, and
-- a visitor cannot see inactive mics, so every graveyard field came back null
-- through PostgREST while reading correctly in the SQL editor. The page showed
-- no "Went inactive" line at all.
--
-- v3 now matches v1 and v2. Nothing sensitive is exposed: the three fields are
-- the date, reason and note the card already prints in public, and the venue
-- rollups in v1 are published the same way.
create or replace view public.venue_history_v3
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
     limit 1) as last_mic_inactive_reason,
  ( select m.inactive_note
      from public.open_mics_historical m
     where m.venue_slug = h.slug and m.inactive_at is not null
     order by m.inactive_at desc
     limit 1) as last_mic_inactive_note
from public.venue_history_v2 h;

comment on view public.venue_history_v3 is
  'venue_history_v2 plus when, why and the note for the venue going quiet. Feeds the mic graveyard on /historical-mics.';
