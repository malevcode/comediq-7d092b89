-- Hosts can read their own rows in mic_hosts, and nobody else's.
-- mic_hosts has row level security forced on with no policies, so the website
-- could never see who hosts what: a verified host saw an empty Host Dashboard and
-- no Manage tab. Writes stay closed (the claim functions are the only way in).
-- Add-only: a new policy, nothing existing is changed. Already applied to the live
-- database on 2026-12-15 (as "mic_hosts_select_own"); this file is the record.
create policy mic_hosts_select_own on public.mic_hosts
  for select to authenticated
  using (user_id::text = auth.uid()::text);
