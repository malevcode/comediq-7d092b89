-- Behind the scenes for a show: lineup, crew, sponsors, ticket list. Add-only.
create table if not exists public.show_bts (
  show_id uuid primary key references public.audience_shows(id),
  slug text not null unique check (slug ~ '^[a-z0-9-]{2,40}$'),
  start_time time not null default '19:00',
  sponsors jsonb not null default '[]',
  -- Which Stripe metadata.event belongs to this show. Only set by SQL (see grants),
  -- so nobody can point their own show at another show's buyers.
  stripe_event text,
  created_at timestamptz not null default now()
);

create table if not exists public.show_bts_lineup (
  id uuid primary key default gen_random_uuid(),
  show_id uuid not null references public.show_bts(show_id),
  position int not null default 0,
  name text not null default '',
  instagram text not null default '',
  set_minutes int not null default 7 check (set_minutes between 1 and 180),
  light_minutes int not null default 2 check (light_minutes between 0 and 180),
  start_time time,
  removed boolean not null default false
);

create table if not exists public.show_crew (
  show_id uuid not null references public.show_bts(show_id),
  email text not null check (email = lower(btrim(email))),
  role text not null default 'comic' check (role in ('producer','comic')),
  active boolean not null default true,
  primary key (show_id, email)
);

create or replace function public.show_role(p_show_id uuid)
returns text language sql stable security definer set search_path = public as $$
  select case
    when auth.uid() is null then null
    when owns_show(p_show_id) then 'producer'
    else (select c.role from show_crew c
          where c.show_id = p_show_id and c.active
            and c.email = lower(auth.jwt()->>'email'))
  end
$$;

alter table public.show_bts enable row level security;
alter table public.show_bts_lineup enable row level security;
alter table public.show_crew enable row level security;

revoke all on public.show_bts, public.show_bts_lineup, public.show_crew from anon, authenticated;
grant select on public.show_bts, public.show_bts_lineup, public.show_crew to authenticated;
grant insert (show_id, slug, start_time, sponsors), update (start_time, sponsors) on public.show_bts to authenticated;
grant insert, update on public.show_bts_lineup, public.show_crew to authenticated;

create policy bts_read on public.show_bts for select to authenticated using (show_role(show_id) is not null);
create policy bts_add on public.show_bts for insert to authenticated with check (owns_show(show_id));
create policy bts_edit on public.show_bts for update to authenticated
  using (show_role(show_id) = 'producer') with check (show_role(show_id) = 'producer');
create policy lineup_read on public.show_bts_lineup for select to authenticated using (show_role(show_id) is not null);
create policy lineup_add on public.show_bts_lineup for insert to authenticated with check (show_role(show_id) = 'producer');
create policy lineup_edit on public.show_bts_lineup for update to authenticated
  using (show_role(show_id) = 'producer') with check (show_role(show_id) = 'producer');
create policy crew_read on public.show_crew for select to authenticated using (show_role(show_id) = 'producer');
create policy crew_add on public.show_crew for insert to authenticated with check (show_role(show_id) = 'producer');
create policy crew_edit on public.show_crew for update to authenticated
  using (show_role(show_id) = 'producer') with check (show_role(show_id) = 'producer');

-- What any signed-in guest sees: the show, names and Instagrams. No times, no emails.
create or replace function public.get_show_page(p_slug text)
returns jsonb language sql stable security definer set search_path = public as $$
  select jsonb_build_object(
    'show_id', b.show_id, 'slug', b.slug, 'title', s.title, 'date', s.show_date,
    'venue', s.venue_name, 'address', s.venue_address, 'description', s.description,
    'image', s.image_url, 'start_time', b.start_time, 'sponsors', b.sponsors,
    'role', show_role(b.show_id),
    'lineup', coalesce((select jsonb_agg(jsonb_build_object('id', l.id, 'name', l.name, 'instagram', l.instagram) order by l.position)
                        from show_bts_lineup l where l.show_id = b.show_id and not l.removed and l.name <> ''), '[]'::jsonb))
  from show_bts b join audience_shows s on s.id = b.show_id
  where b.slug = p_slug and auth.uid() is not null
$$;

revoke all on function public.show_role(uuid), public.get_show_page(text) from public, anon;
grant execute on function public.show_role(uuid), public.get_show_page(text) to authenticated;

-- The NYE show itself. Hidden from public listings (is_active false); /s/nye reads it directly.
with s as (
  insert into public.audience_shows (title, show_date, show_time, venue_name, venue_address, image_url, submitted_by, is_active, verified)
  select 'Neuburger, Malev, & Friends NYE Comedy Show', '2026-12-31', '7:00 PM', 'The Grisly Pear Midtown', '243 W 54th St',
         'https://comediq.com/events/nye-2026-poster-v2.jpg', '4e092019-f3ed-4120-a4ff-41d2aa02f83e', false, false
  where not exists (select 1 from public.show_bts where slug = 'nye')
  returning id
), b as (
  insert into public.show_bts (show_id, slug, start_time, stripe_event)
  select id, 'nye', '19:00', 'nye-2026-grisly-pear' from s returning show_id
)
insert into public.show_bts_lineup (show_id, position, name, instagram)
select show_id, n, nm, ig from b, (values (1,'Dovi Neuburger','dovineuburger'), (2,'Adam Malev','adammalev')) v(n,nm,ig);
