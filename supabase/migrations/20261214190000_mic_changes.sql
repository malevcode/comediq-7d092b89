-- Public feed behind /cancelled. ADD ONLY: new functions and a new trigger.

-- 1. Remember when a mic is cancelled or its details change.
--    Errors are swallowed so this can never block a mic edit.
create or replace function public.log_mic_public_changes()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  begin
    insert into mic_edit_history (mic_unique_identifier, editor_id, field_name, old_value, new_value)
    select new.unique_identifier::text, auth.uid(), k, to_jsonb(old) ->> k, to_jsonb(new) ->> k
    from unnest(array['active','day','start_time','venue_name','location','cost']) as k
    where (to_jsonb(old) ->> k) is distinct from (to_jsonb(new) ->> k);
  exception when others then
    raise warning 'log_mic_public_changes: %', sqlerrm;
  end;
  return new;
end $$;

create trigger log_mic_public_changes
  after update on public.open_mics_historical
  for each row execute function public.log_mic_public_changes();

-- 2. What the page reads. Signed-out visitors cannot see inactive mics
--    directly, so this hands back only the public fields below.
create or replace function public.mic_changes()
returns table (
  kind text, mic_id text, name text, venue text, neighborhood text, slug text,
  day text, start_time text, on_date date, field text, old_value text, new_value text, reason text
)
language sql stable security definer set search_path = public as $$
  with t as (select (now() at time zone 'America/New_York')::date as today),
  m as (
    select unique_identifier::text as id, open_mic, venue_name, neighborhood, slug, day, start_time, active
    from open_mics_historical
    where coalesce(status::text, 'verified') <> 'pending'
  ),
  h as (
    select distinct on (mic_unique_identifier, field_name)
      mic_unique_identifier as id, field_name, old_value, new_value,
      (created_at at time zone 'America/New_York')::date as changed_on
    from mic_edit_history
    where created_at > now() - interval '30 days'
      and field_name in ('active','day','start_time','venue_name','location','cost')
    order by mic_unique_identifier, field_name, created_at desc
  )
  select 'skipped', m.id, m.open_mic, m.venue_name, m.neighborhood, m.slug, m.day, m.start_time,
         s.skip_date, null::text, null::text, null::text, s.reason
  from mic_skips s join m on m.id = s.mic_id, t
  where m.active and s.skip_date between t.today and t.today + 14
  union all
  select 'cancelled', m.id, m.open_mic, m.venue_name, m.neighborhood, m.slug, m.day, m.start_time,
         h.changed_on, null, null, null, null
  from h join m on m.id = h.id
  where h.field_name = 'active' and lower(h.new_value) in ('false','f','0') and not m.active
  union all
  select 'changed', m.id, m.open_mic, m.venue_name, m.neighborhood, m.slug, m.day, m.start_time,
         h.changed_on, h.field_name, h.old_value, h.new_value, null
  from h join m on m.id = h.id
  where h.field_name <> 'active' and m.active
    and coalesce(h.old_value, '') <> '' and h.old_value is distinct from h.new_value
$$;

revoke all on function public.mic_changes() from public;
grant execute on function public.mic_changes() to anon, authenticated;

-- 3. Backfill the one cancellation that happened before the trigger existed.
insert into public.mic_edit_history (mic_unique_identifier, field_name, old_value, new_value)
select '21c4c8b9-8cc2-42d6-8a60-2534c75dfdaf', 'active', 'true', 'false'
where not exists (select 1 from public.mic_edit_history
  where mic_unique_identifier = '21c4c8b9-8cc2-42d6-8a60-2534c75dfdaf' and field_name = 'active');
