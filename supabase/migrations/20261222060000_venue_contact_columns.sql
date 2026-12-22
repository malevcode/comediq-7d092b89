-- ADD ONLY: contact details for venues.
alter table public.venues
  add column if not exists instagram text,
  add column if not exists email text,
  add column if not exists phone text,
  add column if not exists website text;
