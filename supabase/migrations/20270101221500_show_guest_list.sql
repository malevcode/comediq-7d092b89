-- Who reserved a show, for the person who listed it (or an admin). Add-only.
create or replace function public.show_guest_list(p_show_id uuid)
returns table (name text, instagram text, party_size integer, reserved_at timestamptz)
language sql
stable
security definer
set search_path = public
as $$
  select coalesce(nullif(btrim(p.stage_name), ''), nullif(btrim(p.username), ''), 'Guest'),
         p.instagram, r.party_size, r.created_at
    from public.show_rsvps r
    join public.audience_shows s on s.id = r.show_id
    left join public.profiles p on p.user_id = r.user_id
   where r.show_id = p_show_id
     and r.status = 'confirmed'
     and auth.uid() is not null
     and (s.submitted_by = auth.uid() or public.motd_is_admin())
   order by r.created_at;
$$;

revoke all on function public.show_guest_list(uuid) from public, anon;
grant execute on function public.show_guest_list(uuid) to authenticated;
