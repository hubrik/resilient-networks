-- The organizers' room: a second, smaller group inside a group, with its own key and member list, so what
-- organizers write there never uses a key that an ordinary member holds.
--
-- The rule the server keeps: only an active organizer of the group can be in its room. It is a trigger, so it
-- holds however someone is added. Phones do not rely on it alone: the key goes only to people an organizer let in.

alter table public.groups add column room_of uuid unique references public.groups (id) on delete cascade;

create function private.organizes(gid uuid, uid uuid) returns boolean language sql stable security definer set search_path = ''
as $$ select exists (select 1 from public.group_members where group_id = gid and user_id = uid and role = 'organizer' and status = 'active') $$;

create function private.guard_room() returns trigger language plpgsql security definer set search_path = ''
as $$
declare parent uuid := (select room_of from public.groups where id = new.group_id);
begin
  if parent is not null and not private.organizes(parent, new.user_id) then raise exception 'organizers only'; end if;
  return new;
end $$;
create trigger guard_room before insert or update on public.group_members for each row execute function private.guard_room();

-- Nobody is invited to a room. An invitation could be passed on, and would carry its key.
create function private.no_room_invites() returns trigger language plpgsql security definer set search_path = ''
as $$ begin
  if exists (select 1 from public.groups where id = new.group_id and room_of is not null) then raise exception 'not for this group'; end if;
  return new;
end $$;
create trigger no_room_invites before insert on public.invites for each row execute function private.no_room_invites();

-- Someone who stops being an organizer, for any reason, is out of the room at once, and it gets a new key.
create function private.leave_room() returns trigger language plpgsql security definer set search_path = ''
as $$
declare room uuid;
begin
  if tg_op = 'UPDATE' and new.role = 'organizer' and new.status = 'active' then return null; end if;
  select id into room from public.groups where room_of = old.group_id;
  if room is not null then perform private.drop_member(room, old.user_id); end if;
  return null;
end $$;
create trigger leave_room after delete or update of role, status on public.group_members
  for each row when (old.role = 'organizer') execute function private.leave_room();

-- Returns false when the group already has a room, made by another organizer.
create function public.create_room(gid uuid, rid uuid, p_meta text, p_wrapped text)
returns boolean language plpgsql security definer set search_path = ''
as $$
declare me uuid := private.require_organizer(gid); have uuid;
begin
  perform 1 from public.groups where id = gid and room_of is null and kind <> 'Connection' for update;
  if not found then raise exception 'not for this group'; end if;
  perform private.require_organizer(gid); -- again, now that nobody can step down in between
  select id into have from public.groups where room_of = gid;
  if have is not null then return have = rid and private.organizes(rid, me); end if;
  if exists (select 1 from public.groups where id = rid) then raise exception 'group exists'; end if;
  insert into public.groups (id, kind, created_by, epoch, sealed_meta, room_of) values (rid, 'Organizers', me, 1, p_meta, gid);
  insert into public.group_members (group_id, user_id, role) values (rid, me, 'organizer');
  insert into public.group_keys (group_id, epoch, recipient, sender, wrapped) values (rid, 1, me, me, p_wrapped);
  return true;
end $$;

-- Someone in the room lets another organizer in. Their phone gets the key from a phone in the room.
create function public.add_to_room(rid uuid, uid uuid) returns void language plpgsql security definer set search_path = ''
as $$
declare me uuid := private.require_organizer(rid); parent uuid;
begin
  select room_of into parent from public.groups where id = rid;
  if parent is null then raise exception 'not for this group'; end if;
  perform 1 from public.groups where id = parent for update; -- so they cannot stop being an organizer meanwhile
  perform private.require_organizer(rid);
  insert into public.group_members (group_id, user_id, role) values (rid, uid, 'organizer') on conflict do nothing;
end $$;

revoke execute on function private.organizes(uuid, uuid), private.guard_room(), private.no_room_invites(), private.leave_room() from public, anon, authenticated;
revoke execute on function public.create_room(uuid, uuid, text, text), public.add_to_room(uuid, uuid) from public, anon;
grant execute on function public.create_room(uuid, uuid, text, text), public.add_to_room(uuid, uuid) to authenticated;
