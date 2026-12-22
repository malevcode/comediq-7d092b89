-- Who last said a mic is on, for the card's details drop down.
-- Read only. Gives back at most one line for the host and one for everyone else:
-- who = host | comic | admin | checkins, a stage name when they set one, and when.
-- Never an email, a phone or a user id.
create or replace function public.mic_confirmed_by(p_mic text)
returns jsonb language sql stable security definer set search_path = public as $$
  with said as (
    -- The Confirm button on a card.
    select case when exists (select 1 from mic_hosts h where h.mic_id::text = p_mic
        and h.user_id::text = c.user_id::text and h.is_verified) then 'host' else 'comic' end as who,
      c.user_id::text as person, c.created_at as at
    from mic_confirmations c
    where c.mic_unique_identifier::text = p_mic
      -- A helper logging a host's DM also lands here. That was the host talking, counted below.
      and not exists (select 1 from host_checks k join mic_host_links l on l.host_id = k.host_id
        where l.mic_id::text = p_mic and k.user_id = c.user_id and k.reply in ('on', 'some') and c.created_at >= k.sent_at)
      and not exists (select 1 from host_mic_answers a where a.mic_id = p_mic and abs(extract(epoch from a.first_at - c.created_at)) < 60)
    union all
    select x.kind, x.user_id::text, x.created_at from mic_confirmation_log x
    where x.mic_id = p_mic and x.outcome = 'running'
    union all
    select 'host', null, k.replied_at from host_checks k join mic_host_links l on l.host_id = k.host_id
    where l.mic_id::text = p_mic and k.reply in ('on', 'some') and k.replied_at is not null
      and not exists (select 1 from host_mic_answers a where a.mic_id = p_mic and a.host_id = k.host_id)
    union all
    select 'host', null, a.answered_at from host_mic_answers a where a.mic_id = p_mic and a.answer <> 'over'
    union all
    select 'host', null, t.replied_at from mic_confirmation_texts t
    where t.mic_id::text = p_mic and t.kind = 'confirm' and t.reply in ('YES', 'Y') and t.replied_at is not null
  ), latest as (
    select distinct on (who = 'host') who, person, at from said order by who = 'host', at desc
  )
  select coalesce(jsonb_agg(jsonb_build_object('who', l.who, 'at', l.at,
    'name', (select nullif(btrim(p.stage_name), '') from profiles p where p.user_id::text = l.person limit 1))
    order by l.at desc), '[]'::jsonb) from latest l;
$$;
revoke all on function public.mic_confirmed_by(text) from public;
grant execute on function public.mic_confirmed_by(text) to anon, authenticated;
