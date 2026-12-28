-- "End this mic" for hosts. Add-only: one new function, nothing existing changes.
--
-- The mic's creator, or a verified host in mic_hosts, can switch their own mic
-- off for good. It is never deleted: active goes false, the existing
-- stamp_mic_inactive trigger records the date, and the mic shows up in the
-- Ended section of /cancelled and on its venue's card in /historical-mics.
-- Coming back is an admin turning it on again.

create or replace function public.host_end_mic_v1(p_mic text, p_note text default null)
returns void language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is null then raise exception 'Sign in to end a mic.'; end if;
  if not exists (
    select 1 from open_mics_historical m
    where m.unique_identifier = p_mic
      and (m.creator_id = auth.uid()
        or exists (select 1 from mic_hosts h where h.mic_id = m.unique_identifier and h.user_id = auth.uid() and h.is_verified))
  ) then
    raise exception 'You can only end a mic you host.';
  end if;

  -- Scoped to one row by its id.
  update open_mics_historical
  set active = false, signup_enabled = false,
      inactive_reason = 'host_stopped',
      inactive_note = nullif(btrim(left(p_note, 400)), '')
  where unique_identifier = p_mic;
end $$;

revoke all on function public.host_end_mic_v1(text, text) from public, anon;
grant execute on function public.host_end_mic_v1(text, text) to authenticated;

comment on function public.host_end_mic_v1(text, text) is
  'Host-only: end your own mic (creator or verified mic_hosts). Sets active false with reason host_stopped. Never deletes.';
