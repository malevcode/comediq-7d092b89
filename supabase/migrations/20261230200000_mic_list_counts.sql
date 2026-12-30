-- Live counts for the home page Numbers section. Add-only. Returns counts only, no rows.
create or replace function public.mic_list_counts()
returns table (active_mics int, active_rooms int, inactive_mics int, all_rooms int)
language sql stable security definer set search_path = public as $$
  select
    (count(*) filter (where active))::int,
    (count(distinct lower(btrim(venue_name))) filter (where active and coalesce(btrim(venue_name), '') <> ''))::int,
    (count(*) filter (where active is not true))::int,
    (count(distinct lower(btrim(venue_name))) filter (where coalesce(btrim(venue_name), '') <> ''))::int
  from public.open_mics_historical;
$$;
revoke all on function public.mic_list_counts() from public;
grant execute on function public.mic_list_counts() to anon, authenticated;
