-- /confirm: anyone signed in can DM a host and log whether the mic is on.
--
-- Add-only. One new table and three functions. Nobody writes the table
-- directly, and nothing here ever returns a phone, an email or a confirm_token.

create table if not exists public.host_checks (
  id uuid primary key default gen_random_uuid(),
  host_id uuid not null references public.mic_host_people(id),
  user_id uuid not null references auth.users(id),
  claimed_at timestamptz not null default now(),
  sent_at timestamptz,
  reply text check (reply in ('on', 'some', 'skip', 'over', 'stop')),
  replied_at timestamptz,
  note text check (length(note) <= 1000),
  followup_at timestamptz,
  gone_at timestamptz,
  released_at timestamptz,
  created_at timestamptz not null default now()
);
create index if not exists host_checks_host_idx on public.host_checks (host_id, claimed_at desc);
create index if not exists host_checks_user_idx on public.host_checks (user_id, claimed_at desc);

alter table public.host_checks enable row level security;
create policy host_checks_select_own_or_admin on public.host_checks for select to authenticated
  using (user_id = auth.uid() or public.is_current_user_admin());
revoke all on public.host_checks from anon, authenticated;
grant select on public.host_checks to authenticated;

comment on table public.host_checks is
  'One row per time a person took a host on /confirm. Written only by the host_check_* functions.';

/** Is this host off the table for this person right now? */
create or replace function public.host_check_taken(p_host uuid, p_user uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from host_checks c
    where c.host_id = p_host and (
      c.reply = 'stop'                                    -- asked us not to message
      or c.sent_at > now() - interval '21 days'           -- somebody already asked
      or c.gone_at > now() - interval '21 days'
      or (c.sent_at is null and c.gone_at is null and c.released_at is null
          and c.user_id <> p_user and c.claimed_at > now() - interval '20 minutes')
    )
  ) or exists (select 1 from mic_host_people h where h.id = p_host and h.opted_out_at is not null);
$$;
revoke all on function public.host_check_taken(uuid, uuid) from public, anon, authenticated;

/** Everything the page shows: every NYC host with an Instagram, and my own log. */
create or replace function public.host_check_board()
returns jsonb language plpgsql stable security definer set search_path = public as $$
declare
  v_user uuid := auth.uid();
begin
  if v_user is null then raise exception 'Sign in first'; end if;
  return jsonb_build_object(
    'hosts', coalesce((
      select jsonb_agg(jsonb_build_object(
        'id', h.id, 'ig', h.instagram, 'name', h.name,
        'taken', host_check_taken(h.id, v_user),
        -- A co-host is only a backup: someone else is the contact for every mic.
        'backup', not exists (
          select 1 from mic_host_links l
          join open_mics_historical m on m.unique_identifier = l.mic_id and m.active and m.city = 'New York'
          where l.host_id = h.id and not exists (
            select 1 from mic_host_links o where o.mic_id = l.mic_id and o.host_id <> l.host_id
              and ((o.role = 'contact' and l.role <> 'contact') or (o.role = l.role and o.host_id < l.host_id)))),
        'mics', x.mics))
      from mic_host_people h
      join lateral (
        select jsonb_agg(jsonb_build_object(
          'id', m.unique_identifier, 'name', m.open_mic, 'day', m.day, 'time', m.start_time,
          'venue', m.venue_name, 'frequency', m.frequency, 'custom', m.frequency_custom_text)) as mics
        from mic_host_links l
        join open_mics_historical m on m.unique_identifier = l.mic_id
        where l.host_id = h.id and m.active and m.city = 'New York'
      ) x on x.mics is not null
      where h.instagram is not null), '[]'::jsonb),
    'mine', coalesce((
      select jsonb_agg(to_jsonb(c) - 'user_id' order by c.sent_at desc)
      from host_checks c where c.user_id = v_user and c.sent_at > now() - interval '30 days'), '[]'::jsonb),
    'sent', (select count(distinct host_id) from host_checks where sent_at > now() - interval '21 days'),
    'answered', (select count(distinct host_id) from host_checks where sent_at > now() - interval '21 days' and reply is not null),
    'helpers', (select count(distinct user_id) from host_checks where sent_at > now() - interval '21 days'));
end $$;

/** Hold a host for 20 minutes so two people never message the same one. */
create or replace function public.host_check_claim(p_host uuid)
returns boolean language plpgsql security definer set search_path = public as $$
declare
  v_user uuid := auth.uid();
begin
  if v_user is null then raise exception 'Sign in first'; end if;
  perform pg_advisory_xact_lock(hashtext('host_check:' || p_host::text));
  if not exists (select 1 from mic_host_people where id = p_host) or host_check_taken(p_host, v_user) then
    return false;
  end if;
  update host_checks set claimed_at = now(), released_at = null
  where id = (select id from host_checks where host_id = p_host and user_id = v_user
              and sent_at is null and gone_at is null order by claimed_at desc limit 1);
  if not found then insert into host_checks (host_id, user_id) values (p_host, v_user); end if;
  return true;
end $$;

/**
 * One step on a host I am holding or have messaged.
 * p_action: sent | gone | release | reply | note | followup
 * p_off: [{"mic": "...", "date": "YYYY-MM-DD"}], only read with a reply.
 */
create or replace function public.host_check_save(
  p_host uuid, p_action text, p_reply text default null, p_note text default null, p_off jsonb default '[]'::jsonb)
returns jsonb language plpgsql security definer set search_path = public as $$
declare
  v_user uuid := auth.uid();
  v_row host_checks%rowtype;
  v_today date := (now() at time zone 'America/New_York')::date;
  v_first boolean;
  v_mic text;
  v_skips int := 0;
begin
  if v_user is null then raise exception 'Sign in first'; end if;
  perform pg_advisory_xact_lock(hashtext('host_check:' || p_host::text));

  if p_action in ('sent', 'gone', 'release') then
    select * into v_row from host_checks where host_id = p_host and user_id = v_user
      and sent_at is null and gone_at is null order by claimed_at desc limit 1 for update;
    if not found then raise exception 'You are not holding this host'; end if;
    if p_action <> 'release' and host_check_taken(p_host, v_user) then
      raise exception 'Someone else already messaged this host';
    end if;
    if p_action = 'sent' and (select count(*) from host_checks
        where user_id = v_user and sent_at > now() - interval '1 day') >= 50 then
      raise exception 'That is 50 in a day. Stop here so Instagram does not flag you, and pick it up tomorrow.';
    end if;
    update host_checks set
      sent_at = case when p_action = 'sent' then now() end,
      gone_at = case when p_action = 'gone' then now() end,
      released_at = case when p_action = 'release' then now() end
    where id = v_row.id;
    return jsonb_build_object('status', p_action);
  end if;

  select * into v_row from host_checks where host_id = p_host and user_id = v_user
    and sent_at > now() - interval '30 days' order by sent_at desc limit 1 for update;
  if not found then raise exception 'You have not messaged this host'; end if;

  if p_action = 'note' then
    update host_checks set note = left(p_note, 1000) where id = v_row.id;
  elsif p_action = 'followup' then
    update host_checks set followup_at = now() where id = v_row.id;
  elsif p_action = 'reply' then
    if p_reply is null or p_reply not in ('on', 'some', 'skip', 'over', 'stop') then raise exception 'Pick an answer'; end if;
    v_first := v_row.reply is null;
    update host_checks set reply = p_reply, replied_at = coalesce(replied_at, now()),
      note = coalesce(left(p_note, 1000), note) where id = v_row.id;

    -- The host says these are running: the same monthly confirm a card tap makes.
    if p_reply in ('on', 'some') then
      insert into mic_confirmations (mic_unique_identifier, user_id, month)
      select l.mic_id, v_user, to_char(now(), 'YYYY-MM')
      from mic_host_links l join open_mics_historical m on m.unique_identifier = l.mic_id and m.active and m.city = 'New York'
      where l.host_id = p_host
      on conflict (mic_unique_identifier, month) do nothing;
      update open_mics_historical m set last_confirmed_at = now()
      from mic_host_links l where l.host_id = p_host and l.mic_id = m.unique_identifier and m.active and m.city = 'New York';
    end if;

    -- Only the nights named, only this host's mics, only the next three weeks.
    if p_reply in ('some', 'skip') then
      insert into mic_skips (mic_id, skip_date, reason, created_by, source)
      select distinct l.mic_id, (o->>'date')::date, 'Host said it is off that night', v_user, 'host_dm'
      from jsonb_array_elements(coalesce(p_off, '[]'::jsonb)) o
      join mic_host_links l on l.host_id = p_host and l.mic_id = o->>'mic'
      join open_mics_historical m on m.unique_identifier = l.mic_id and m.active and m.city = 'New York'
      where (o->>'date')::date between v_today and v_today + 21
        and trim(to_char((o->>'date')::date, 'Day')) ilike trim(m.day)
      on conflict (mic_id, skip_date) do nothing;
      get diagnostics v_skips = row_count;
    end if;

    -- One point per host answered, not per mic, so a 35 mic club is still one.
    if v_first and p_reply <> 'stop' then
      select mic_id into v_mic from mic_host_links where host_id = p_host limit 1;
      if v_mic is not null then perform award_mic_point(v_user, v_mic, 'confirm', 1); end if;
    end if;
  else
    raise exception 'Unknown step';
  end if;
  return jsonb_build_object('status', p_action, 'nights_hidden', v_skips);
end $$;

revoke all on function public.host_check_board() from public, anon;
revoke all on function public.host_check_claim(uuid) from public, anon;
revoke all on function public.host_check_save(uuid, text, text, text, jsonb) from public, anon;
grant execute on function public.host_check_board() to authenticated;
grant execute on function public.host_check_claim(uuid) to authenticated;
grant execute on function public.host_check_save(uuid, text, text, text, jsonb) to authenticated;

-- Link hosts for mics added since the directory was last filled, then the two
-- clubs whose handle is not written on their mics.
select * from public.backfill_mic_host_people();
insert into public.mic_host_people (name, instagram, source)
  values ('SESH Comedy', 'seshcomedy', 'timeout.com listing') on conflict (instagram) do nothing;
insert into public.mic_host_links (mic_id, host_id, role, source)
  select m.unique_identifier, h.id, 'contact', 'matched by venue'
  from public.open_mics_historical m
  join public.mic_host_people h on (h.instagram = 'seshcomedy' and m.venue_name = 'SESH Comedy')
    or (h.instagram = 'greenpointcomedyclub' and m.venue_name = 'Greenpoint Comedy Club')
  where m.active and m.city = 'New York'
  on conflict (mic_id, host_id) do nothing;
