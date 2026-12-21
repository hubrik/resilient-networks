-- End-to-end encrypted groups, expiring invitations and notifications.
--
-- What the server holds after this migration: which accounts are in which
-- group, public keys, and when messages were sent. Names, check-ins, plans
-- and group names are encrypted on the phone (src/lib/core/crypto.ts).
--
-- DESTRUCTIVE: removes the pilot's readable check-ins and display names, and
-- the old six-character invite codes that never expired.

create schema if not exists private;
revoke all on schema private from public, anon, authenticated;

drop view public.group_status;
drop table public.checkins;
drop function public.join_group(text);

-- ---------------------------------------------------------------- profiles
alter table public.profiles
  drop column display_name,
  add column box_pub text check (char_length(box_pub) <= 64),
  add column sign_pub text check (char_length(sign_pub) <= 64);

-- ------------------------------------------------------------------ groups
-- Deleting your account must not delete a group other people rely on.
alter table public.groups alter column created_by drop not null;
alter table public.groups drop constraint groups_created_by_fkey;
alter table public.groups add constraint groups_created_by_fkey
  foreign key (created_by) references auth.users (id) on delete set null;
create index on public.groups (created_by);

alter table public.groups
  drop column invite_code,
  alter column name drop not null, -- only for groups made before encryption, cleared on their first key
  add column epoch integer not null default 0,
  add column sealed_meta text check (char_length(sealed_meta) <= 4000),
  add column needs_rekey boolean not null default false,
  add column broadcast boolean not null default false;
update public.groups set broadcast = true where kind = 'City or region';

alter table public.group_members
  drop column share_status,
  drop column share_location,
  drop column share_needs,
  add column status text not null default 'active' check (status in ('active', 'pending')),
  add column invited_by uuid references auth.users (id) on delete set null,
  add column hello text check (char_length(hello) <= 2000); -- sealed to the person who invited them
create index on public.group_members (invited_by);

create table public.group_bans (
  group_id uuid not null references public.groups (id) on delete cascade,
  user_id uuid not null references auth.users (id) on delete cascade,
  primary key (group_id, user_id)
);
create index on public.group_bans (user_id);

create table public.group_keys (
  group_id uuid not null references public.groups (id) on delete cascade,
  epoch integer not null,
  recipient uuid not null references auth.users (id) on delete cascade,
  sender uuid not null references auth.users (id) on delete cascade,
  wrapped text not null check (char_length(wrapped) <= 1000),
  primary key (group_id, epoch, recipient)
);
create index on public.group_keys (recipient);
create index on public.group_keys (sender);

create sequence public.envelope_seq;
create table public.envelopes (
  group_id uuid not null references public.groups (id) on delete cascade,
  sender uuid not null default auth.uid() references auth.users (id) on delete cascade,
  id uuid not null, -- chosen by the phone, so retries never duplicate
  epoch integer not null,
  body text not null check (char_length(body) <= 24000),
  seq bigint not null default 0,
  created_at timestamptz not null default now(),
  expires_at timestamptz,
  notified_at timestamptz,
  primary key (group_id, sender, id)
);
create index on public.envelopes (group_id, seq);
create index on public.envelopes (sender);
create index on public.envelopes (expires_at) where expires_at is not null;

create table public.invites (
  id uuid primary key,
  group_id uuid not null references public.groups (id) on delete cascade,
  created_by uuid not null references auth.users (id) on delete cascade,
  token_hash text not null unique check (char_length(token_hash) = 64),
  code_hash text unique check (char_length(code_hash) = 64),
  sealed text check (char_length(sealed) <= 4000), -- group key, readable only with the invite's secret
  sealed_epoch integer,
  label text check (char_length(label) <= 80),     -- shown to people who type the short code
  needs_approval boolean not null default false,
  max_uses integer check (max_uses > 0),
  uses integer not null default 0,
  expires_at timestamptz not null,
  cancelled_at timestamptz,
  created_at timestamptz not null default now()
);
create index on public.invites (group_id);
create index on public.invites (created_by, created_at);

create table public.push_tokens (
  token text primary key check (char_length(token) <= 200),
  user_id uuid not null references auth.users (id) on delete cascade,
  updated_at timestamptz not null default now()
);
create index on public.push_tokens (user_id);

create table private.join_attempts (user_id uuid not null, at timestamptz not null default now());
create index on private.join_attempts (user_id, at);

-- ----------------------------------------------------------------- helpers
create or replace function public.my_group_ids()
returns setof uuid language sql stable security definer set search_path = ''
as $$ select group_id from public.group_members where user_id = (select auth.uid()) and status = 'active' $$;

create function public.my_organized_group_ids()
returns setof uuid language sql stable security definer set search_path = ''
as $$ select group_id from public.group_members where user_id = (select auth.uid()) and status = 'active' and role = 'organizer' $$;

-- Members who can be seen by the current user. In a broadcast group members
-- see the organizers but not each other.
create function public.my_visible_members()
returns table (group_id uuid, user_id uuid) language sql stable security definer set search_path = ''
as $$
  select them.group_id, them.user_id
  from public.group_members me
  join public.groups g on g.id = me.group_id
  join public.group_members them on them.group_id = me.group_id
  where me.user_id = (select auth.uid()) and me.status = 'active'
    and (me.role = 'organizer' or (them.status = 'active' and (not g.broadcast or them.role = 'organizer' or them.user_id = me.user_id)))
$$;

create function public.group_epoch(gid uuid)
returns integer language sql stable security definer set search_path = ''
as $$ select epoch from public.groups where id = gid and id in (select public.my_group_ids()) $$;

-- ---------------------------------------------------------------- policies
alter table public.group_bans enable row level security;  -- no policies: only the functions below touch it
alter table public.group_keys enable row level security;
alter table public.envelopes enable row level security;
alter table public.invites enable row level security;
alter table public.push_tokens enable row level security; -- no policies
alter table private.join_attempts enable row level security;

drop policy "profiles: read group mates" on public.profiles;
create policy "profiles: read group mates" on public.profiles for select to authenticated
  using (id = (select auth.uid()) or id in (select user_id from public.my_visible_members()));

drop policy "groups: members read" on public.groups;
drop policy "groups: create" on public.groups;
drop policy "groups: organizers update" on public.groups;
create policy "groups: members read" on public.groups for select to authenticated
  using (id in (select public.my_group_ids()));

drop policy "members: read" on public.group_members;
drop policy "members: update own sharing" on public.group_members;
drop policy "members: leave" on public.group_members;
create policy "members: read" on public.group_members for select to authenticated
  using (user_id = (select auth.uid()) or (group_id, user_id) in (select group_id, user_id from public.my_visible_members()));

create policy "keys: read" on public.group_keys for select to authenticated
  using (recipient = (select auth.uid()) or (group_id, recipient) in (select group_id, user_id from public.my_visible_members()));
create policy "keys: discard own" on public.group_keys for delete to authenticated
  using (recipient = (select auth.uid()));

create policy "envelopes: read" on public.envelopes for select to authenticated
  using ((expires_at is null or expires_at > now())
    and (group_id, sender) in (select group_id, user_id from public.my_visible_members()));
-- Must use the current key, so nothing new is written with a key a removed person holds.
create policy "envelopes: send" on public.envelopes for insert to authenticated
  with check (sender = (select auth.uid()) and epoch = public.group_epoch(group_id));
create policy "envelopes: replace own" on public.envelopes for update to authenticated
  using (sender = (select auth.uid())) with check (sender = (select auth.uid()) and epoch = public.group_epoch(group_id));
create policy "envelopes: delete own" on public.envelopes for delete to authenticated
  using (sender = (select auth.uid()));

create policy "invites: organizers read" on public.invites for select to authenticated
  using (group_id in (select public.my_organized_group_ids()));

revoke all on public.profiles, public.groups, public.group_members, public.group_bans, public.group_keys,
  public.envelopes, public.invites, public.push_tokens from anon, authenticated;
grant select on public.profiles, public.groups, public.group_members, public.invites to authenticated;
grant insert (id, box_pub, sign_pub), update (id, box_pub, sign_pub) on public.profiles to authenticated;
grant select, delete on public.group_keys to authenticated;
grant select, delete on public.envelopes to authenticated;
grant insert (group_id, sender, id, epoch, body, expires_at), update (group_id, sender, id, epoch, body, expires_at)
  on public.envelopes to authenticated;
grant all on public.envelopes, public.push_tokens, public.group_members, public.groups to service_role;

-- Every write moves the row to the end of the group's stream.
create function private.stamp_envelope()
returns trigger language plpgsql security definer set search_path = ''
as $$
begin
  new.seq := nextval('public.envelope_seq');
  new.created_at := now();
  new.expires_at := least(new.expires_at, now() + interval '400 days');
  return new;
end $$;
create trigger stamp_envelope before insert or update of body on public.envelopes
  for each row execute function private.stamp_envelope();
revoke all on sequence public.envelope_seq from anon, authenticated;

drop trigger group_created on public.groups;
drop function public.on_group_created();

-- ------------------------------------------------------------ group actions
create function private.require_user() returns uuid language plpgsql stable set search_path = ''
as $$ begin
  if auth.uid() is null then raise exception 'not signed in'; end if;
  return auth.uid();
end $$;

create function private.require_organizer(gid uuid) returns uuid language plpgsql stable security definer set search_path = ''
as $$ begin
  if not exists (select 1 from public.group_members where group_id = gid and user_id = auth.uid() and role = 'organizer' and status = 'active')
    then raise exception 'organizers only'; end if;
  return auth.uid();
end $$;

create function public.create_group(gid uuid, p_kind text, p_broadcast boolean, p_meta text, p_wrapped text)
returns void language plpgsql security definer set search_path = ''
as $$
declare me uuid := private.require_user();
begin
  if exists (select 1 from public.groups where id = gid) then
    if exists (select 1 from public.groups where id = gid and created_by = me) then return; end if; -- a retry
    raise exception 'group exists';
  end if;
  if (select count(*) from public.groups where created_by = me) >= 50 then raise exception 'too many groups'; end if;
  insert into public.groups (id, kind, created_by, epoch, sealed_meta, broadcast)
    values (gid, left(p_kind, 40), me, 1, p_meta, p_broadcast);
  insert into public.group_members (group_id, user_id, role) values (gid, me, 'organizer');
  insert into public.group_keys (group_id, epoch, recipient, sender, wrapped) values (gid, 1, me, me, p_wrapped);
end $$;

-- New key for everyone still in the group. p_wraps: [{"user": uuid, "wrapped": text}]
create function public.rotate_key(gid uuid, new_epoch integer, p_meta text, p_wraps jsonb)
returns boolean language plpgsql security definer set search_path = ''
as $$
declare me uuid := private.require_organizer(gid);
begin
  perform 1 from public.groups where id = gid and epoch = new_epoch - 1 for update;
  if not found then return false; end if; -- another organizer's phone got there first
  insert into public.group_keys (group_id, epoch, recipient, sender, wrapped)
    select gid, new_epoch, m.user_id, me, w ->> 'wrapped'
    from jsonb_array_elements(p_wraps) w
    join public.group_members m on m.group_id = gid and m.user_id = (w ->> 'user')::uuid and m.status = 'active';
  if not exists (select 1 from public.group_keys where group_id = gid and epoch = new_epoch and recipient = me)
    then raise exception 'missing own key'; end if;
  update public.groups set epoch = new_epoch, sealed_meta = p_meta, name = null, needs_rekey = false where id = gid;
  update public.invites set sealed = null, sealed_epoch = null where group_id = gid; -- they carried the old key
  return true;
end $$;

-- Pass the current key to members who do not have it yet.
create function public.share_key(gid uuid, p_epoch integer, p_wraps jsonb)
returns void language plpgsql security definer set search_path = ''
as $$
declare me uuid := private.require_user();
begin
  if not exists (select 1 from public.groups g join public.group_members m on m.group_id = g.id
    where g.id = gid and g.epoch = p_epoch and m.user_id = me and m.status = 'active') then return; end if;
  insert into public.group_keys (group_id, epoch, recipient, sender, wrapped)
    select gid, p_epoch, m.user_id, me, w ->> 'wrapped'
    from jsonb_array_elements(p_wraps) w
    join public.group_members m on m.group_id = gid and m.user_id = (w ->> 'user')::uuid and m.status = 'active'
  on conflict do nothing;
end $$;

create function private.drop_member(gid uuid, uid uuid) returns void language plpgsql security definer set search_path = ''
as $$
begin
  perform 1 from public.groups where id = gid for update;
  delete from public.group_members where group_id = gid and user_id = uid;
  if not found then return; end if;
  delete from public.group_keys where group_id = gid and recipient = uid;
  delete from public.envelopes where group_id = gid and sender = uid;
  delete from public.invites where group_id = gid and created_by = uid;
  if not exists (select 1 from public.group_members where group_id = gid and status = 'active') then
    delete from public.groups where id = gid;
    return;
  end if;
  if not exists (select 1 from public.group_members where group_id = gid and status = 'active' and role = 'organizer') then
    update public.group_members set role = 'organizer' where group_id = gid and user_id =
      (select user_id from public.group_members where group_id = gid and status = 'active' order by joined_at limit 1);
  end if;
  update public.groups set needs_rekey = true where id = gid;
end $$;

create function public.leave_group(gid uuid) returns void language plpgsql security definer set search_path = ''
as $$ begin perform private.drop_member(gid, private.require_user()); end $$;

create function public.remove_member(gid uuid, uid uuid, p_ban boolean) returns void language plpgsql security definer set search_path = ''
as $$
begin
  if private.require_organizer(gid) = uid then raise exception 'use leave_group'; end if;
  perform private.drop_member(gid, uid);
  if p_ban then insert into public.group_bans (group_id, user_id) values (gid, uid) on conflict do nothing; end if;
end $$;

create function public.approve_member(gid uuid, uid uuid) returns void language plpgsql security definer set search_path = ''
as $$ begin
  perform private.require_organizer(gid);
  update public.group_members set status = 'active' where group_id = gid and user_id = uid;
end $$;

create function public.make_organizer(gid uuid, uid uuid) returns void language plpgsql security definer set search_path = ''
as $$ begin
  perform private.require_organizer(gid);
  update public.group_members set role = 'organizer' where group_id = gid and user_id = uid and status = 'active';
end $$;

-- -------------------------------------------------------------- invitations
create function public.create_invite(p_id uuid, gid uuid, p_token_hash text, p_code_hash text, p_sealed text, p_epoch integer,
  p_label text, p_approval boolean, p_max_uses integer, p_expires timestamptz)
returns void language plpgsql security definer set search_path = ''
as $$
declare me uuid := private.require_organizer(gid);
begin
  if exists (select 1 from public.invites where id = p_id and created_by = me) then return; end if; -- a retry
  if (select count(*) from public.invites where created_by = me and created_at > now() - interval '1 day') >= 50
    then raise exception 'too many invitations today'; end if;
  insert into public.invites (id, group_id, created_by, token_hash, code_hash, sealed, sealed_epoch, label, needs_approval, max_uses, expires_at)
  values (p_id, gid, me, p_token_hash, p_code_hash, p_sealed, p_epoch, p_label, p_approval, p_max_uses, least(p_expires, now() + interval '90 days'));
end $$;

create function public.cancel_invite(p_id uuid) returns void language plpgsql security definer set search_path = ''
as $$
declare gid uuid;
begin
  select group_id into gid from public.invites where id = p_id;
  if gid is null then return; end if;
  perform private.require_organizer(gid);
  update public.invites set cancelled_at = coalesce(cancelled_at, now()), sealed = null where id = p_id;
end $$;

-- Finds a live invite. Wrong guesses are counted, and results are returned
-- rather than raised so that the count is kept.
create function private.find_invite(p_hash text, out inv public.invites, out problem text)
language plpgsql security definer set search_path = ''
as $$
declare me uuid := private.require_user();
begin
  if (select count(*) from private.join_attempts where user_id = me and at > now() - interval '1 hour') >= 10
    then problem := 'slow_down'; return; end if;
  select * into inv from public.invites where token_hash = p_hash or code_hash = p_hash for update;
  if inv.id is null then
    insert into private.join_attempts (user_id) values (me);
    problem := 'not_found';
  elsif exists (select 1 from public.group_members where group_id = inv.group_id and user_id = me) then
    problem := null;
  elsif exists (select 1 from public.group_bans where group_id = inv.group_id and user_id = me) then
    problem := 'not_found';
  elsif inv.cancelled_at is not null then problem := 'cancelled';
  elsif inv.expires_at < now() then problem := 'expired';
  elsif inv.uses >= inv.max_uses then problem := 'used';
  end if;
end $$;

create function public.preview_invite(p_hash text) returns jsonb language plpgsql security definer set search_path = ''
as $$
declare f record; i public.invites;
begin
  select * into f from private.find_invite(p_hash);
  if f.problem is not null then return jsonb_build_object('problem', f.problem); end if;
  i := f.inv;
  return (select jsonb_build_object('group_id', g.id, 'kind', g.kind, 'broadcast', g.broadcast, 'label', i.label,
      'needs_approval', i.needs_approval, 'inviter', i.created_by, 'inviter_box', p.box_pub, 'inviter_sign', p.sign_pub,
      'members', (select count(*) from public.group_members m where m.group_id = g.id and m.status = 'active'))
    from public.groups g left join public.profiles p on p.id = i.created_by where g.id = i.group_id);
end $$;

create function public.accept_invite(p_hash text, p_hello text) returns jsonb language plpgsql security definer set search_path = ''
as $$
declare f record; i public.invites; me uuid := private.require_user(); m public.group_members;
begin
  select * into f from private.find_invite(p_hash);
  if f.problem is not null then return jsonb_build_object('problem', f.problem); end if;
  i := f.inv;
  select * into m from public.group_members where group_id = i.group_id and user_id = me;
  if m.user_id is null then
    insert into public.group_members (group_id, user_id, status, invited_by, hello)
      values (i.group_id, me, case when i.needs_approval then 'pending' else 'active' end, i.created_by, p_hello)
      returning * into m;
    update public.invites set uses = uses + 1 where id = i.id;
  end if;
  return (select jsonb_build_object('group_id', g.id, 'kind', g.kind, 'broadcast', g.broadcast, 'status', m.status, 'epoch', g.epoch,
      'sealed', case when m.status = 'active' then i.sealed end, 'sealed_epoch', i.sealed_epoch, 'inviter', i.created_by)
    from public.groups g where g.id = i.group_id);
end $$;

-- ------------------------------------------------------------ notifications
create function public.register_push(p_token text) returns void language plpgsql security definer set search_path = ''
as $$ begin
  insert into public.push_tokens (token, user_id) values (p_token, private.require_user())
  on conflict (token) do update set user_id = excluded.user_id, updated_at = now();
end $$;
create function public.unregister_push(p_token text) returns void language sql security definer set search_path = ''
as $$ delete from public.push_tokens where token = p_token and user_id = (select auth.uid()) $$;

-- For the notify edge function (service role only): claims envelopes so each
-- notifies once, and returns the phones to notify.
create function public.claim_push_targets(p_sender uuid, p_envelopes uuid[])
returns table (token text) language plpgsql security definer set search_path = ''
as $$
begin
  return query
  with claimed as (
    update public.envelopes e set notified_at = now()
    where e.sender = p_sender and e.id = any (p_envelopes) and e.notified_at is null and e.created_at > now() - interval '1 hour'
    returning e.group_id
  )
  select distinct t.token
  from claimed c
  join public.groups g on g.id = c.group_id
  join public.group_members s on s.group_id = g.id and s.user_id = p_sender
  join public.group_members m on m.group_id = g.id and m.status = 'active' and m.user_id <> p_sender
  join public.push_tokens t on t.user_id = m.user_id
  where not g.broadcast or s.role = 'organizer' or m.role = 'organizer';
end $$;

-- ------------------------------------------------------ leaving and retention
create function public.delete_account() returns void language plpgsql security definer set search_path = ''
as $$
declare me uuid := private.require_user(); gid uuid;
begin
  for gid in select group_id from public.group_members where user_id = me loop
    perform private.drop_member(gid, me);
  end loop;
  delete from private.join_attempts where user_id = me;
  delete from auth.users where id = me;
end $$;

create function private.purge_expired() returns void language sql security definer set search_path = ''
as $$
  delete from public.envelopes where expires_at < now();
  delete from public.invites where expires_at < now() - interval '7 days';
  delete from private.join_attempts where at < now() - interval '1 day';
$$;
do $$ begin
  create extension if not exists pg_cron;
  perform cron.schedule('purge-expired', '17 * * * *', 'select private.purge_expired()');
exception when others then
  raise notice 'pg_cron is not available: run private.purge_expired() on your own schedule';
end $$;

-- Functions are callable by everyone unless told otherwise.
revoke execute on all functions in schema public from public, anon, authenticated;
revoke execute on all functions in schema private from public, anon, authenticated;
grant execute on function
  public.my_group_ids(), public.my_organized_group_ids(), public.my_visible_members(), public.group_epoch(uuid),
  public.create_group(uuid, text, boolean, text, text), public.rotate_key(uuid, integer, text, jsonb),
  public.share_key(uuid, integer, jsonb), public.leave_group(uuid), public.remove_member(uuid, uuid, boolean),
  public.approve_member(uuid, uuid), public.make_organizer(uuid, uuid),
  public.create_invite(uuid, uuid, text, text, text, integer, text, boolean, integer, timestamptz),
  public.cancel_invite(uuid), public.preview_invite(text), public.accept_invite(text, text),
  public.register_push(text), public.unregister_push(text), public.delete_account()
to authenticated;
grant execute on function public.claim_push_targets(uuid, uuid[]) to service_role;

-- Evaluate auth.uid() once per query instead of once per row.
alter policy "profiles: insert self" on public.profiles with check (id = (select auth.uid()));
alter policy "profiles: update self" on public.profiles using (id = (select auth.uid())) with check (id = (select auth.uid()));
