-- The full list on /confirm: where every host stands, and changes a host asked
-- for that are not on Comediq yet. Add-only.

alter table public.host_checks add column if not exists change_open_at timestamptz;
alter table public.host_checks add column if not exists change_done_at timestamptz;
comment on column public.host_checks.change_open_at is
  'The host asked for a change (time, venue, name) that nobody has made on the listing yet. Closed by change_done_at.';

/** Latest contact per host, for everyone's sends. Notes only to whoever wrote them and admins. */
create or replace function public.host_check_states()
returns jsonb language plpgsql stable security definer set search_path = public as $$
declare
  v_user uuid := auth.uid();
  v_admin boolean := coalesce(has_role(auth.uid(), 'admin'::app_role), false) or is_current_user_admin();
begin
  if v_user is null then raise exception 'Sign in first'; end if;
  return jsonb_build_object(
    'hosts', coalesce((select jsonb_object_agg(h.id, jsonb_strip_nulls(jsonb_build_object(
        'sent', c.sent_at, 'reply', c.reply, 'mine', case when c.user_id = v_user then true end,
        'change', case when c.change_open_at is not null and c.change_done_at is null then true end,
        'note', case when c.user_id = v_user or v_admin then c.note end,
        'checked', k.checked)))
      from mic_host_people h
      join lateral (select max(greatest(m.last_confirmed_at, m.last_verified_at)) as checked, count(*) as n
        from mic_host_links l join open_mics_historical m on m.unique_identifier = l.mic_id and m.active and m.city = 'New York'
        where l.host_id = h.id) k on k.n > 0
      left join lateral (select * from host_checks x where x.host_id = h.id and x.sent_at is not null order by x.sent_at desc limit 1) c on true
      where h.instagram is not null), '{}'::jsonb),
    'no_instagram', coalesce((select jsonb_agg(jsonb_build_object('id', m.unique_identifier, 'name', m.open_mic, 'day', m.day, 'time', m.start_time, 'venue', m.venue_name) order by m.venue_name)
      from open_mics_historical m where m.active and m.city = 'New York' and not exists (
        select 1 from mic_host_links l join mic_host_people h on h.id = l.host_id and h.instagram is not null where l.mic_id = m.unique_identifier)), '[]'::jsonb));
end $$;

/** Open: the host asked for a change. Closed: it is on the listing now. */
create or replace function public.host_check_change(p_host uuid, p_open boolean)
returns boolean language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is null then raise exception 'Sign in first'; end if;
  update host_checks set
    change_open_at = case when p_open then now() else change_open_at end,
    change_done_at = case when p_open then null else now() end
  where id = (select id from host_checks where host_id = p_host and sent_at is not null order by sent_at desc limit 1)
    and (user_id = auth.uid() or coalesce(has_role(auth.uid(), 'admin'::app_role), false) or is_current_user_admin());
  return found;
end $$;

revoke all on function public.host_check_states(), public.host_check_change(uuid, boolean) from public, anon;
grant execute on function public.host_check_states(), public.host_check_change(uuid, boolean) to authenticated;
