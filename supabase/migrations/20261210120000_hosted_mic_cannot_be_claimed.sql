-- A mic that already has a host cannot be claimed. A mic with no host goes to
-- the first valid claim, approved on the spot.
--
-- Why: PR 328 (20261126120000_auto_approve_all_claims.sql) made every claim
-- auto approve, even on a mic someone else already hosts. That is undone here.
-- It also replaces claim_mic_hosts from 20261130200000_lock_claimed_mics.sql,
-- which saved such a claim as pending; here it is refused outright. That
-- file's mic_has_verified_host() is left as is. Timestamped to sort after it.
--
-- "Has a host" means either of these, for someone OTHER than the claimer:
--   * a verified row in mic_hosts            (the older claim table)
--   * open_mics_historical.creator_id is set (what an approved mic_claims row sets)
-- It does NOT look at the free-text hosts_organizers column ("@grislypear"):
-- that is what most listings show, and the real host has to be able to claim.
--
-- Two claims on the same unhosted mic at the same moment: every claim path
-- takes a per-mic transaction lock (pg_advisory_xact_lock) before checking,
-- so the second claim waits, then sees the first one's host, then is refused.
-- A unique index was not used because live data already has one mic with two
-- verified hosts (see scripts/audit/claims_on_hosted_mics.sql) and this
-- migration must not change live data.
--
-- No data is changed by this file. Functions only, plus one trigger.

-- ---------------------------------------------------------------------------
-- 1. The one rule, in one place.
-- ---------------------------------------------------------------------------
create or replace function public.mic_has_host(p_mic_id text, p_except_user uuid default null)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
           select 1 from public.mic_hosts h
           where h.mic_id::text = p_mic_id
             and h.is_verified is true
             and (p_except_user is null or h.user_id is distinct from p_except_user)
         )
      or exists (
           select 1 from public.open_mics_historical m
           where m.unique_identifier::text = p_mic_id
             and m.creator_id is not null
             and (p_except_user is null or m.creator_id is distinct from p_except_user)
         );
$$;

revoke all on function public.mic_has_host(text, uuid) from public;
grant execute on function public.mic_has_host(text, uuid) to authenticated, service_role;

-- Serialises claims on one mic for the rest of the transaction.
create or replace function public.lock_mic_for_claim(p_mic_id text)
returns void
language sql
as $$
  select pg_advisory_xact_lock(hashtextextended('mic_claim:' || p_mic_id, 0));
$$;

revoke all on function public.lock_mic_for_claim(text) from public;

-- Which mics have a host, so the UI can hide the claim button. Says nothing
-- about who the host is. Open to logged-out visitors because they see the
-- claim link too.
create or replace function public.hosted_mic_ids()
returns setof text
language sql
stable
security definer
set search_path = public
as $$
  select h.mic_id::text from public.mic_hosts h where h.is_verified is true
  union
  select m.unique_identifier::text from public.open_mics_historical m where m.creator_id is not null;
$$;

revoke all on function public.hosted_mic_ids() from public;
grant execute on function public.hosted_mic_ids() to anon, authenticated, service_role;

-- ---------------------------------------------------------------------------
-- 2. mic_hosts claims ("Claim This Mic", Host Dashboard, Mic of the Day).
--    Replaces the PR 328 version.
-- ---------------------------------------------------------------------------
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
  v_rejected int := 0;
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

  -- Sorted and de-duplicated so two bulk claims always lock mics in the same
  -- order and cannot deadlock each other.
  foreach v_mic in array (select array_agg(distinct x order by x) from unnest(p_mic_ids) x) loop
    if not exists (select 1 from public.open_mics_historical m where m.unique_identifier::text = v_mic) then
      continue;
    end if;

    perform public.lock_mic_for_claim(v_mic);

    if exists (select 1 from public.mic_hosts h where h.user_id::text = v_user::text and h.mic_id::text = v_mic) then
      continue;
    end if;

    -- The rule: a mic with a host cannot be claimed at all.
    if public.mic_has_host(v_mic, v_user) then
      v_rejected := v_rejected + 1;
      continue;
    end if;

    -- 40 auto-approved mics per person stays as a guard. Over it, the claim
    -- waits for an admin.
    v_ok := (v_verified_before + v_auto) < 40;

    insert into public.mic_hosts (user_id, mic_id, is_verified) values (v_user, v_mic, v_ok);
    v_claimed := v_claimed + 1;
    if v_ok then
      v_auto := v_auto + 1;
    end if;
  end loop;

  return jsonb_build_object(
    'claimed', v_claimed,
    'approved', v_auto,
    'pending', v_claimed - v_auto,
    'rejected', v_rejected
  );
end;
$function$;

revoke all on function public.claim_mic_hosts(text[]) from public;
grant execute on function public.claim_mic_hosts(text[]) to authenticated;

-- The single-mic claim. Same rule, but a refusal is an error with a message.
create or replace function public.claim_mic_host(p_mic_id text)
returns public.mic_hosts
language plpgsql
security definer
set search_path = public
as $$
declare
  v_row public.mic_hosts;
  v_result jsonb;
begin
  if auth.uid() is null then
    raise exception 'Must be authenticated';
  end if;
  if not exists (select 1 from public.open_mics_historical m where m.unique_identifier::text = p_mic_id) then
    raise exception 'That mic was not found.';
  end if;

  v_result := public.claim_mic_hosts(array[p_mic_id]);
  if (v_result->>'rejected')::int > 0 then
    raise exception 'This mic already has a host, so it cannot be claimed.'
      using errcode = 'P0001', hint = 'mic_already_hosted';
  end if;

  select * into v_row from public.mic_hosts h
  where h.user_id::text = auth.uid()::text and h.mic_id::text = p_mic_id
  limit 1;
  return v_row;
end;
$$;

revoke all on function public.claim_mic_host(text) from public;
grant execute on function public.claim_mic_host(text) to authenticated;

-- ---------------------------------------------------------------------------
-- 3. mic_claims claims (the /claim-mics page). Inserted straight from the
--    client, so the rule lives in a trigger: refuse a hosted mic, otherwise
--    approve on the spot and set creator_id.
-- ---------------------------------------------------------------------------
create or replace function public.mic_claims_first_wins()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  perform public.lock_mic_for_claim(new.mic_id);

  if public.mic_has_host(new.mic_id, new.user_id) then
    raise exception 'This mic already has a host, so it cannot be claimed.'
      using errcode = 'P0001', hint = 'mic_already_hosted';
  end if;

  update public.mic_claims set status = 'approved' where id = new.id;
  update public.open_mics_historical
     set creator_id = new.user_id
   where unique_identifier::text = new.mic_id
     and creator_id is null;
  return null;
end;
$$;

drop trigger if exists mic_claims_first_wins on public.mic_claims;
create trigger mic_claims_first_wins
  after insert on public.mic_claims
  for each row execute function public.mic_claims_first_wins();

-- Admin approval of anything still pending: same rule. A claim on a mic that
-- has gained a host since is marked rejected instead of approved.
create or replace function public.approve_mic_claims_v1(p_claim_ids uuid[])
returns integer
language plpgsql
security definer
set search_path = 'public'
as $fn$
declare
  v_claim record;
  v_count integer := 0;
begin
  if auth.uid() is null then
    raise exception 'Sign in first.';
  end if;

  if not (
    public.has_role(auth.uid(), 'admin'::public.app_role)
    or public.is_current_user_admin()
  ) then
    raise exception 'Only an admin can approve a claim.';
  end if;

  for v_claim in
    select id, mic_id, user_id
    from public.mic_claims
    where id = any(p_claim_ids) and status = 'pending'
    order by mic_id
  loop
    perform public.lock_mic_for_claim(v_claim.mic_id);

    if public.mic_has_host(v_claim.mic_id, v_claim.user_id) then
      update public.mic_claims set status = 'rejected' where id = v_claim.id;
      continue;
    end if;

    update public.mic_claims set status = 'approved' where id = v_claim.id;
    update public.open_mics_historical
       set creator_id = coalesce(creator_id, v_claim.user_id)
     where unique_identifier = v_claim.mic_id;
    v_count := v_count + 1;
  end loop;

  return v_count;
end
$fn$;
