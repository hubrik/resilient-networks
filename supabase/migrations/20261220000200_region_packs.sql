-- Region packs: local guidance layered on the app's general content.
-- Public and read-only, so a phone can download its region without an account.
create table public.region_packs (
  id text primary key,
  name text not null,
  parent text references public.region_packs (id),
  version integer not null default 1,
  bbox double precision[] check (bbox is null or array_length(bbox, 1) = 4),
  blurb text not null default '',
  body jsonb not null,
  updated_at timestamptz not null default now()
);

alter table public.region_packs enable row level security;

create policy "Anyone can read region packs" on public.region_packs
  for select to anon, authenticated using (true);

revoke all on public.region_packs from anon, authenticated;
grant select on public.region_packs to anon, authenticated;
