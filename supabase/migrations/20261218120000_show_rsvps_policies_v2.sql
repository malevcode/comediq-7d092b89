-- show_rsvps: give the RSVP form policies it can actually save through.
--
-- Why: row level security is on for show_rsvps, but the live database has no
-- policies on it at all (the ones in 20260112211217 never made it there). With
-- RLS on and no policy, every insert is refused and every select returns
-- nothing, so no RSVP has ever saved: the table has zero rows.
--
-- Add-only. Nothing is dropped or replaced. New names with a _v2 suffix so they
-- cannot collide with the older names if those ever appear.
--
-- The live table also had no grants for the authenticated role (only postgres
-- and service_role), so a signed-in browser got "permission denied" before RLS
-- was even consulted. Grant the three verbs the form uses. No DELETE.

grant select, insert, update on public.show_rsvps to authenticated;

-- There is deliberately no DELETE policy. Cancelling sets status = 'cancelled'
-- (see cancelRsvpV2 in src/api/audienceShows.ts), so rows are never removed.

create policy show_rsvps_select_own_v2
  on public.show_rsvps
  for select
  to authenticated
  using (auth.uid() = user_id);

create policy show_rsvps_insert_own_v2
  on public.show_rsvps
  for insert
  to authenticated
  with check (
    auth.uid() = user_id
    and status = 'confirmed'
    and party_size between 1 and 4
    and exists (
      select 1 from public.audience_shows s
      where s.id = show_id and coalesce(s.allows_rsvp, false) = true
    )
  );

create policy show_rsvps_update_own_v2
  on public.show_rsvps
  for update
  to authenticated
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id and status in ('confirmed', 'cancelled'));
