#!/usr/bin/env bash
# Tests the "a hosted mic cannot be claimed" rule against a real Postgres.
#
# NEVER point this at the live database: it creates and drops a scratch
# database. Give it a throwaway server:
#
#   PGHOST=/path/to/socket PGPORT=54329 PGUSER=postgres bash supabase/tests/claim_rules_test.sh
#
# It builds a tiny stand-in for the Supabase bits the claim code touches
# (auth.uid(), roles, the two tables), applies the real migrations on top,
# then checks: hosted mic rejected, first claim wins, two simultaneous claims
# give exactly one winner, and the same for the /claim-mics (mic_claims) path.
set -euo pipefail
cd "$(dirname "$0")/../.."

DB=claim_rules_test
psql -q -d postgres -c "set client_min_messages=warning" -c "drop database if exists $DB" -c "create database $DB"
export PGOPTIONS="-c client_min_messages=warning"
P="psql -q -v ON_ERROR_STOP=1 -d $DB"

$P <<'SQL'
do $$ begin
  if not exists (select 1 from pg_roles where rolname='authenticated') then create role authenticated; end if;
  if not exists (select 1 from pg_roles where rolname='anon') then create role anon; end if;
  if not exists (select 1 from pg_roles where rolname='service_role') then create role service_role; end if;
end $$;
create schema auth;
create table auth.users (id uuid primary key);
create function auth.uid() returns uuid language sql stable as
  $$ select nullif(current_setting('test.uid', true), '')::uuid $$;
create type public.app_role as enum ('admin', 'user');
create function public.has_role(uuid, public.app_role) returns boolean language sql as
  $$ select $1 = '00000000-0000-0000-0000-00000000000a'::uuid $$;
create function public.is_current_user_admin() returns boolean language sql as $$ select false $$;
create table public.open_mics_historical (unique_identifier text primary key, creator_id uuid);
create table public.mic_hosts (
  id uuid primary key default gen_random_uuid(), created_at timestamptz default now(),
  is_verified boolean, mic_id text, updated_at timestamptz default now(), user_id uuid);
alter table public.mic_hosts enable row level security;
alter table public.mic_hosts force row level security;
insert into auth.users values
  ('00000000-0000-0000-0000-00000000000a'), ('00000000-0000-0000-0000-0000000000a1'),
  ('00000000-0000-0000-0000-0000000000b2'), ('00000000-0000-0000-0000-0000000000c3');
insert into public.open_mics_historical values
  ('hosted', null), ('created', '00000000-0000-0000-0000-0000000000c3'),
  ('free', null), ('race', null), ('free2', null), ('race2', null);
insert into public.mic_hosts (user_id, mic_id, is_verified)
  values ('00000000-0000-0000-0000-0000000000c3', 'hosted', true);
SQL

$P -f supabase/migrations/20261124120000_create_mic_claims.sql >/dev/null
$P -f supabase/migrations/20261126120000_auto_approve_all_claims.sql >/dev/null
$P -f supabase/migrations/20261130200000_lock_claimed_mics.sql >/dev/null
$P -f supabase/migrations/20261210120000_hosted_mic_cannot_be_claimed.sql >/dev/null

A=00000000-0000-0000-0000-0000000000a1
B=00000000-0000-0000-0000-0000000000b2
fails=0
check() { # name, sql that returns 't' when the test passes
  local got; got=$($P -Atc "$2" 2>&1 | tail -1)
  if [ "$got" = "t" ]; then echo "PASS  $1"; else echo "FAIL  $1 (got: $got)"; fails=$((fails+1)); fi
}
as() { echo "set test.uid = '$1';"; }

# 1. Hosted mic rejected, with a clear message, on every path.
check "mic_hosts: single claim on a hosted mic is refused with a message" "
  $(as $A)
  do \$\$ begin perform public.claim_mic_host('hosted'); raise exception 'no error';
  exception when others then
    if sqlerrm <> 'This mic already has a host, so it cannot be claimed.' then raise; end if; end \$\$;
  select count(*) = 0 from public.mic_hosts where mic_id = 'hosted' and user_id = '$A';"

check "mic_hosts: bulk claim skips hosted mics and reports them" "
  $(as $A)
  create temp table r as select public.claim_mic_hosts(array['hosted','created']) j;
  select (select (j->>'rejected')::int = 2 from r)
     and not exists (select 1 from public.mic_hosts where user_id = '$A');"

check "mic_claims: claim on a mic with a creator is refused" "
  $(as $A)
  do \$\$ begin insert into public.mic_claims (mic_id, user_id) values ('created', '$A'); raise exception 'no error';
  exception when others then
    if sqlerrm <> 'This mic already has a host, so it cannot be claimed.' then raise; end if; end \$\$;
  select count(*) = 0 from public.mic_claims;"

# 2. Unhosted mic: first claim wins and is approved; the second is refused.
check "mic_hosts: first claim on an unhosted mic is approved at once" "
  $(as $A)
  create temp table r as select public.claim_mic_hosts(array['free']) j;
  select (select (j->>'approved')::int = 1 from r)
     and exists (select 1 from public.mic_hosts where mic_id='free' and user_id='$A' and is_verified);"

check "mic_hosts: a second person cannot then claim it" "
  $(as $B)
  create temp table r as select public.claim_mic_hosts(array['free']) j;
  select (select (j->>'rejected')::int = 1 from r)
     and (select count(*) from public.mic_hosts where mic_id='free') = 1;"

check "mic_claims: first claim on an unhosted mic is approved and sets creator_id" "
  $(as $A)
  insert into public.mic_claims (mic_id, user_id) values ('free2', '$A');
  select (select status from public.mic_claims where mic_id='free2') = 'approved'
     and (select creator_id from public.open_mics_historical where unique_identifier='free2') = '$A';"

check "the owner re-claiming their own mic is not refused" "
  $(as $A)
  select (public.claim_mic_hosts(array['free2'])->>'rejected')::int = 0;"

# 3. Two claims at the same moment: exactly one winner.
# Session A claims and holds its transaction open for 2s; B claims meanwhile.
race() { # mic, sql-for-one-claim (uses :uid)
  ( $P -c "$(as $A) begin; $(echo "$2" | sed "s/:uid/$A/g"); select pg_sleep(2); commit;" >/dev/null 2>&1 || true ) &
  sleep 0.5
  ( $P -c "$(as $B) begin; $(echo "$2" | sed "s/:uid/$B/g"); commit;" >/dev/null 2>&1 || true ) &
  wait
}
race race "select public.claim_mic_hosts(array['race']);"
check "mic_hosts: two simultaneous claims leave exactly one verified host (the first)" "
  select count(*) = 1 and bool_and(user_id = '$A')
  from public.mic_hosts where mic_id = 'race' and is_verified;"

race race2 "insert into public.mic_claims (mic_id, user_id) values ('race2', ':uid');"
check "mic_claims: two simultaneous claims leave exactly one approved claim (the first)" "
  select count(*) = 1 and bool_and(user_id = '$A')
  from public.mic_claims where mic_id = 'race2' and status = 'approved';"

check "hosted_mic_ids lists hosted mics and not free ones" "
  select array_agg(x order by x) = array['created','free','free2','hosted','race','race2']
  from public.hosted_mic_ids() x;"

psql -q -d postgres -c "drop database $DB"
echo
if [ $fails -eq 0 ]; then echo "All claim rule tests passed."; else echo "$fails failed."; exit 1; fi
