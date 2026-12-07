-- Keep the host parse view out of public hands.
--
-- Add-only: this grants nothing new and creates nothing. It only narrows who
-- can read a view created minutes earlier in 20261212120000, which is why it
-- is a new file rather than an edit to that one.
--
-- Why: mic_host_parse_v1 is declared `security_invoker = true`, so it is read
-- with the caller's own rights on open_mics_historical — and anon can read
-- that table. Checked with the publishable key: the three new tables correctly
-- returned [] (row level security doing its job), but the view returned rows.
--
-- Nothing in it is private on its own. hosts_organizers, changes_updates and
-- sign_up_instructions are already public: they ship in mics.json and the mic
-- page prints them. The problem is shape, not secrecy — the view turns host
-- emails buried in free text into a clean `email` column, one request away.
-- That is a harvesting convenience we have no reason to offer.
--
-- backfill_mic_host_people() is security definer and owned by the migration
-- role, so it keeps reading the view exactly as before.

revoke select on public.mic_host_parse_v1 from anon, authenticated;

comment on view public.mic_host_parse_v1 is
  'Hosts read out of the free text in open_mics_historical. Admins and the backfill function only: anon and authenticated are revoked, because a clean email column is worth harvesting even when the underlying text is public.';
