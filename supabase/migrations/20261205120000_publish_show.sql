-- Publishing a show puts it on the Laugh tab.
--
-- THE BUG. /add-show sent every listing through publishListing, which inserts
-- into open_mics_historical as a trial mic. The Laugh tab reads audience_shows
-- (verified = true, status = 'active', is_active = true), so a show published
-- that way never appeared anywhere, while the success screen said "Your show
-- is live". One row is stuck like that and is left alone:
-- open_mics_historical 578ed856-152e-495c-9c53-48d4d07c91c5,
-- "The Canadian Thanksgiving Comedy Show".
--
-- Mics are not touched. They keep going through open_mics_historical exactly
-- as before.
--
-- Add-only: a new function, no policy changed or dropped. The insert here is
-- security definer because the "Anyone can submit unverified audience shows"
-- policy deliberately refuses verified = true, and the point of this function
-- is that a signed-in person's own show goes live without an admin.

create or replace function public.publish_show(p jsonb)
returns public.audience_shows
language plpgsql
security definer
set search_path = public
as $$
declare
  v_user uuid := auth.uid();
  v_row public.audience_shows;
  v_title text := nullif(btrim(coalesce(p->>'title', '')), '');
  v_venue text := nullif(btrim(coalesce(p->>'venue_name', '')), '');
  v_date text := nullif(btrim(coalesce(p->>'show_date', '')), '');
  v_limit integer;
begin
  if v_user is null then
    raise exception 'Sign in to list a show.';
  end if;

  if v_title is null then
    raise exception 'Give the show a name.';
  end if;
  if v_venue is null then
    raise exception 'Say where the show is.';
  end if;
  -- show_date is NOT NULL on the table, and a show with no date cannot sort
  -- onto the Laugh tab, so it is required rather than defaulted.
  if v_date is null or v_date !~ '^\d{4}-\d{2}-\d{2}$' then
    raise exception 'Pick the date the show runs, as YYYY-MM-DD.';
  end if;

  begin
    v_limit := nullif(btrim(coalesce(p->>'laughpass_ticket_limit', '')), '')::integer;
  exception
    when others then
      v_limit := null;
  end;

  insert into public.audience_shows (
    title,
    venue_name,
    venue_address,
    show_date,
    show_time,
    doors_time,
    ticket_url,
    ticket_price,
    description,
    image_url,
    instagram_handle,
    laughpass_free_ticket,
    laughpass_ticket_limit,
    showtn_discount_code,
    -- The whole point: live straight away, under the person who listed it.
    verified,
    status,
    is_active,
    is_recurring,
    source,
    submitted_by
  )
  values (
    v_title,
    v_venue,
    nullif(btrim(coalesce(p->>'venue_address', '')), ''),
    v_date,
    nullif(btrim(coalesce(p->>'show_time', '')), ''),
    nullif(btrim(coalesce(p->>'doors_time', '')), ''),
    nullif(btrim(coalesce(p->>'ticket_url', '')), ''),
    nullif(btrim(coalesce(p->>'ticket_price', '')), ''),
    nullif(btrim(coalesce(p->>'description', '')), ''),
    nullif(btrim(coalesce(p->>'image_url', '')), ''),
    nullif(btrim(regexp_replace(coalesce(p->>'instagram_handle', ''), '^@+', '')), ''),
    coalesce((p->>'laughpass_free_ticket')::boolean, false),
    v_limit,
    nullif(btrim(coalesce(p->>'showtn_discount_code', '')), ''),
    true,
    'active',
    true,
    false,
    -- source stays null so the "Anyone can view verified active shows" policy
    -- does not send it looking for a venue_sources row that is not there.
    null,
    v_user
  )
  returning * into v_row;

  return v_row;
end;
$$;

revoke all on function public.publish_show(jsonb) from public;
grant execute on function public.publish_show(jsonb) to authenticated;

comment on function public.publish_show(jsonb) is
  'Lists a show straight onto the Laugh tab under the signed-in user. Mics still go through open_mics_historical.';
