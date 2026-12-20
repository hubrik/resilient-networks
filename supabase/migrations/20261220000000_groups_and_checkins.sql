-- Resilient Networks: groups, membership with per-group sharing, and check-ins.
-- Everyone signs in (anonymous sign-in is fine for the pilot). Row level
-- security means people only ever see groups they belong to, and only the
-- check-ins that the author chose to share with that group.

create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  display_name text not null default '',
  created_at timestamptz not null default now()
);

create table public.groups (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(name) between 1 and 80),
  kind text not null default 'Community',
  invite_code text not null unique default upper(substr(md5(gen_random_uuid()::text), 1, 6)),
  created_by uuid not null default auth.uid() references auth.users (id) on delete cascade,
  created_at timestamptz not null default now()
);

create table public.group_members (
  group_id uuid not null references public.groups (id) on delete cascade,
  user_id uuid not null references auth.users (id) on delete cascade,
  role text not null default 'member' check (role in ('organizer', 'member')),
  share_status boolean not null default true,
  share_location boolean not null default false,
  share_needs boolean not null default false,
  joined_at timestamptz not null default now(),
  primary key (group_id, user_id)
);
create index on public.group_members (user_id);

create table public.checkins (
  id uuid primary key default gen_random_uuid(),
  client_id text not null, -- the phone's outbox id, so retries never duplicate
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  status text not null check (status in ('safe', 'help', 'auto')),
  message text not null default '' check (char_length(message) <= 500),
  lat double precision,
  lng double precision,
  practice boolean not null default false,
  created_at timestamptz not null default now(),
  unique (user_id, client_id)
);
create index on public.checkins (user_id, created_at desc);

-- Helper: groups the current user belongs to (security definer avoids RLS recursion).
create or replace function public.my_group_ids()
returns setof uuid
language sql stable security definer set search_path = ''
as $$ select group_id from public.group_members where user_id = auth.uid() $$;

alter table public.profiles enable row level security;
alter table public.groups enable row level security;
alter table public.group_members enable row level security;
alter table public.checkins enable row level security;

-- profiles: see yourself and people who share a group with you
create policy "profiles: read group mates" on public.profiles for select to authenticated
  using (id = auth.uid() or id in (select user_id from public.group_members where group_id in (select public.my_group_ids())));
create policy "profiles: insert self" on public.profiles for insert to authenticated with check (id = auth.uid());
create policy "profiles: update self" on public.profiles for update to authenticated using (id = auth.uid()) with check (id = auth.uid());

-- groups: members can read; anyone signed in can create; organizers can rename
create policy "groups: members read" on public.groups for select to authenticated
  using (id in (select public.my_group_ids()));
create policy "groups: create" on public.groups for insert to authenticated with check (created_by = auth.uid());
create policy "groups: organizers update" on public.groups for update to authenticated
  using (exists (select 1 from public.group_members m where m.group_id = id and m.user_id = auth.uid() and m.role = 'organizer'));

-- membership: see your groups' members; change or leave only your own row
create policy "members: read" on public.group_members for select to authenticated
  using (group_id in (select public.my_group_ids()));
create policy "members: update own sharing" on public.group_members for update to authenticated
  using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy "members: leave" on public.group_members for delete to authenticated using (user_id = auth.uid());

-- check-ins: write your own; read your own plus group mates who share status with a group you are in
create policy "checkins: insert own" on public.checkins for insert to authenticated with check (user_id = auth.uid());
create policy "checkins: read" on public.checkins for select to authenticated
  using (
    user_id = auth.uid()
    or exists (
      select 1 from public.group_members theirs
      where theirs.user_id = checkins.user_id
        and theirs.share_status
        and theirs.group_id in (select public.my_group_ids())
    )
  );

-- Creating a group makes you its organizer.
create or replace function public.on_group_created()
returns trigger language plpgsql security definer set search_path = ''
as $$
begin
  insert into public.group_members (group_id, user_id, role) values (new.id, new.created_by, 'organizer');
  return new;
end $$;
create trigger group_created after insert on public.groups for each row execute function public.on_group_created();

-- Join a group with its invite code. Wider groups share less by default.
create or replace function public.join_group(code text)
returns uuid language plpgsql security definer set search_path = ''
as $$
declare g public.groups;
begin
  if auth.uid() is null then raise exception 'not signed in'; end if;
  select * into g from public.groups where invite_code = upper(trim(code));
  if g.id is null then raise exception 'No group with that code'; end if;
  insert into public.group_members (group_id, user_id, share_location, share_needs)
  values (g.id, auth.uid(), g.kind not in ('Community', 'City or region'), g.kind not in ('Community', 'City or region'))
  on conflict do nothing;
  return g.id;
end $$;
revoke all on function public.join_group(text) from public, anon;
grant execute on function public.join_group(text) to authenticated;
revoke all on function public.my_group_ids() from public, anon;
grant execute on function public.my_group_ids() to authenticated;

-- Latest check-in per visible person, per group (what the app shows).
create or replace view public.group_status with (security_invoker = true) as
select distinct on (m.group_id, c.user_id)
  m.group_id, c.user_id, p.display_name, c.status, c.message, c.practice, c.created_at,
  case when m.share_location then c.lat end as lat,
  case when m.share_location then c.lng end as lng
from public.checkins c
join public.group_members m on m.user_id = c.user_id
left join public.profiles p on p.id = c.user_id
where m.group_id in (select public.my_group_ids()) and (m.share_status or c.user_id = auth.uid())
order by m.group_id, c.user_id, c.created_at desc;
