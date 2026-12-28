-- The newest version of the app that people can install, one row for each kind
-- of phone. Public and read-only: a phone compares it with its own version, and
-- never says which one it has. See "Tell people about a new version" in the README.
create table public.app_releases (
  platform text primary key check (platform in ('ios', 'android')),
  build integer not null check (build > 0),
  url text not null check (length(url) <= 300),
  note text not null default '' check (length(note) <= 120),
  updated_at timestamptz not null default now()
);

alter table public.app_releases enable row level security;

create policy "Anyone can read app releases" on public.app_releases
  for select to anon, authenticated using (true);

revoke all on public.app_releases from anon, authenticated;
grant select on public.app_releases to anon, authenticated;
