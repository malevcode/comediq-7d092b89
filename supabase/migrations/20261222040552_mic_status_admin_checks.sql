-- Admins live in user_roles, not only profiles.isadmin. The first versions of
-- these three checked profiles alone and refused every admin. New versions
-- beside them; the page calls these.

create policy host_checks_select_admin_role on public.host_checks for select to authenticated
  using (public.has_role(auth.uid(), 'admin'::app_role));

create or replace function public.admin_mics_reported_over()
returns jsonb language plpgsql stable security definer set search_path = public as $$
begin
  if not (has_role(auth.uid(), 'admin'::app_role) or is_current_user_admin()) then raise exception 'Admins only'; end if;
  return coalesce((select jsonb_agg(jsonb_build_object('id', m.unique_identifier, 'name', m.open_mic, 'venue', m.venue_name,
      'day', m.day, 'time', m.start_time, 'ig', p.instagram, 'note', c.note, 'at', c.replied_at) order by c.replied_at desc)
    from host_checks c join mic_host_people p on p.id = c.host_id join mic_host_links l on l.host_id = c.host_id
    join open_mics_historical m on m.unique_identifier = l.mic_id and m.active
    where c.reply = 'over' and coalesce(m.last_confirmed_at, '-infinity') < c.replied_at), '[]'::jsonb);
end $$;

/** Cancels a running mic, or fixes the reason on one already off. Never deletes. */
create or replace function public.admin_cancel_mic(p_mic text, p_reason text, p_note text default null)
returns void language plpgsql security definer set search_path = public as $$
begin
  if not (has_role(auth.uid(), 'admin'::app_role) or is_current_user_admin()) then raise exception 'Admins only'; end if;
  if p_reason is null or p_reason not in ('host_stopped', 'cancelled_by_venue', 'venue_closed', 'low_turnout', 'moved', 'no_response', 'other') then
    raise exception 'Pick a reason';
  end if;
  update open_mics_historical set active = false, signup_enabled = false,
    inactive_reason = p_reason, inactive_note = nullif(btrim(left(p_note, 400)), '')
  where unique_identifier = p_mic;
  if not found then raise exception 'Mic not found'; end if;
end $$;

/** Yours comes down at once. Anybody else's is flagged; an admin's tap hides it. */
create or replace function public.flag_memory(p_id uuid)
returns text language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is null then raise exception 'Sign in first'; end if;
  update mic_memories set hidden_at = coalesce(hidden_at, now())
  where id = p_id and (user_id = auth.uid() or has_role(auth.uid(), 'admin'::app_role) or is_current_user_admin());
  if found then return 'hidden'; end if;
  update mic_memories set reported_at = coalesce(reported_at, now()) where id = p_id;
  return 'reported';
end $$;

revoke all on function public.admin_mics_reported_over(), public.admin_cancel_mic(text, text, text), public.flag_memory(uuid) from public, anon;
grant execute on function public.admin_mics_reported_over(), public.admin_cancel_mic(text, text, text), public.flag_memory(uuid) to authenticated;
