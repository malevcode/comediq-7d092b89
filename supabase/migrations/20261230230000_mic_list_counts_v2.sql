-- Home page numbers, v2 (Dec 30, 2026). Add-only: sits beside mic_list_counts.
-- Adds the real count of cities that have at least one active mic, plus their
-- names. Small towns roll up into their scene (NYC, Hudson Valley, LA).
create or replace function public.mic_list_counts_v2()
returns table(active_mics int, active_rooms int, inactive_mics int, all_rooms int, active_cities int, city_names text[])
language sql
stable
security definer
set search_path = public
as $$
  with m as (
    select active, venue_name,
      case
        when city in ('New York', 'Island Park', 'Montclair') then 'NYC'
        when city in ('Upstate NY') then 'Hudson Valley'
        when city in ('Los Angeles', 'Riverside', 'Rancho Cucamonga') then 'LA'
        else nullif(btrim(city), '')
      end as scene
    from public.open_mics_historical
  ), s as (
    select scene, count(*) as n from m where active and scene is not null group by scene
  )
  select
    (count(*) filter (where active))::int,
    (count(distinct lower(btrim(venue_name))) filter (where active and coalesce(btrim(venue_name), '') <> ''))::int,
    (count(*) filter (where active is not true))::int,
    (count(distinct lower(btrim(venue_name))) filter (where coalesce(btrim(venue_name), '') <> ''))::int,
    (select count(*)::int from s),
    (select array_agg(scene order by n desc) from s)
  from m;
$$;

grant execute on function public.mic_list_counts_v2() to anon, authenticated;
