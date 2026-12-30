-- Site feedback from the "Do you like our icy redesign?" bar. Add-only.
-- Anyone (signed in or not) can add a vote. The free-text note is added
-- afterwards through add_site_feedback_text, which only fills an empty note
-- on a row made in the last day, so nobody can rewrite someone else's vote.
create table if not exists public.site_feedback (
  id uuid primary key default gen_random_uuid(),
  topic text not null default 'icy-redesign' check (length(topic) <= 60),
  vote text not null check (vote in ('up','down')),
  feedback text check (feedback is null or length(feedback) <= 4000),
  path text check (path is null or length(path) <= 300),
  session_id text check (session_id is null or length(session_id) <= 80),
  user_id uuid,
  user_email text check (user_email is null or length(user_email) <= 254),
  meta jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  feedback_at timestamptz
);

alter table public.site_feedback enable row level security;
grant insert on public.site_feedback to anon, authenticated;
grant select on public.site_feedback to authenticated;

create policy "Anyone can leave site feedback"
on public.site_feedback for insert to anon, authenticated
with check (user_id is null or user_id = auth.uid());

create policy "Admins can read site feedback"
on public.site_feedback for select to authenticated
using (exists (select 1 from public.profiles where profiles.user_id = auth.uid() and profiles.isadmin = true));

create or replace function public.add_site_feedback_text(p_id uuid, p_text text)
returns boolean
language plpgsql
security definer
set search_path = public
as $$
declare n int;
begin
  if p_text is null or length(btrim(p_text)) = 0 then return false; end if;
  update public.site_feedback
     set feedback = left(btrim(p_text), 4000), feedback_at = now()
   where id = p_id and feedback is null and created_at > now() - interval '1 day';
  get diagnostics n = row_count;
  return n > 0;
end;
$$;

revoke all on function public.add_site_feedback_text(uuid, text) from public;
grant execute on function public.add_site_feedback_text(uuid, text) to anon, authenticated;
