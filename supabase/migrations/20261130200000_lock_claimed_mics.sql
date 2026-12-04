-- Once a mic has a verified host, nobody else gets it automatically.
--   * mic_has_verified_host(): lets the listing hide "Claim this mic" for everyone,
--     signed in or not. Returns only true/false, never who the host is.
--   * claim_mic_hosts(): a claim on a mic someone else already verifiably hosts is
--     saved as pending (an admin can approve a real co-host) instead of auto-approved.

create or replace function public.mic_has_verified_host(p_mic_id text)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.mic_hosts h
    where h.mic_id::text = p_mic_id and h.is_verified is true
  );
$$;

grant execute on function public.mic_has_verified_host(text) to anon, authenticated;

create or replace function public.claim_mic_hosts(p_mic_ids text[])
returns jsonb
language plpgsql
security definer
set search_path to 'public'
as $function$
declare
  v_user uuid := auth.uid();
  v_mic text;
  v_claimed int := 0;
  v_auto int := 0;
  v_verified_before int;
  v_ok boolean;
begin
  if v_user is null then
    raise exception 'Must be authenticated';
  end if;
  if p_mic_ids is null or coalesce(array_length(p_mic_ids, 1), 0) = 0 then
    raise exception 'Pick at least one mic';
  end if;
  if array_length(p_mic_ids, 1) > 30 then
    raise exception 'Claim up to 30 mics at a time';
  end if;

  select count(*) into v_verified_before
  from public.mic_hosts h where h.user_id::text = v_user::text and h.is_verified is true;

  foreach v_mic in array p_mic_ids loop
    if not exists (select 1 from public.open_mics_historical m where m.unique_identifier::text = v_mic) then
      continue;
    end if;
    if exists (select 1 from public.mic_hosts h where h.user_id::text = v_user::text and h.mic_id::text = v_mic) then
      continue;
    end if;

    v_ok := (v_verified_before + v_auto) < 40
      and not exists (
        select 1 from public.mic_hosts h
        where h.mic_id::text = v_mic and h.is_verified is true and h.user_id::text <> v_user::text
      );

    execute format('insert into public.mic_hosts (user_id, mic_id, is_verified) values (%L, %L, %L)', v_user, v_mic, v_ok);
    v_claimed := v_claimed + 1;
    if v_ok then
      v_auto := v_auto + 1;
    end if;
  end loop;

  return jsonb_build_object('claimed', v_claimed, 'approved', v_auto, 'pending', v_claimed - v_auto);
end;
$function$;
