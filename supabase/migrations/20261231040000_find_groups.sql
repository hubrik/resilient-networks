-- Finding a neighbourhood or town group that already exists, before starting another one.
--
-- A group is listed only when an organizer asks for it. Its name, type and area can then be read by anyone who uses
-- the app, like a poster on a public wall. Families, friends, workplaces and organizers' rooms are always refused.
-- A listing works through an invitation where an organizer confirms each person, so finding a group is not joining it.

create table public.listings (
  group_id uuid primary key references public.groups (id) on delete cascade,
  invite_id uuid not null unique references public.invites (id) on delete cascade,
  code text not null check (char_length(code) <= 12), -- the invitation's short code
  name text not null check (char_length(btrim(name)) between 1 and 80),
  type text not null check (type in ('Neighbourhood', 'Community', 'City', 'Region')),
  place text not null check (char_length(btrim(place)) between 2 and 80)
);
alter table public.listings enable row level security;
revoke all on public.listings from anon, authenticated;
-- Everyone else goes through find_groups, which gives a few at a time.
grant select on public.listings to authenticated;
create policy "listings: organizers read" on public.listings for select to authenticated
  using (group_id in (select public.my_organized_group_ids()));

create table private.searches (user_id uuid not null, at timestamptz not null default now());
create index on private.searches (user_id, at);

-- An invitation that was cancelled can no longer be found.
create function private.unlist_cancelled() returns trigger language plpgsql security definer set search_path = ''
as $$ begin
  delete from public.listings where invite_id = new.id;
  return null;
end $$;
create trigger unlist_cancelled after update of cancelled_at on public.invites
  for each row when (new.cancelled_at is not null) execute function private.unlist_cancelled();

create function public.list_group(gid uuid, p_invite uuid, p_code text, p_name text, p_type text, p_place text)
returns void language plpgsql security definer set search_path = ''
as $$
declare me uuid := private.require_organizer(gid); g public.groups; old uuid;
begin
  select * into g from public.groups where id = gid for update;
  if g.room_of is not null or g.kind not in ('Neighbourhood', 'Community', 'City or region')
    or not (p_type = g.kind or (g.kind = 'City or region' and p_type in ('City', 'Region')))
    then raise exception 'not for this group'; end if;
  if not exists (
    select 1 from public.invites where id = p_invite and group_id = gid and needs_approval and max_uses is null and cancelled_at is null
      and code_hash = encode(sha256(convert_to('rn/code/v1|' || regexp_replace(upper(p_code), '[^A-Z0-9]', '', 'g'), 'UTF8')), 'hex')
  ) then raise exception 'invitation does not fit'; end if;
  select invite_id into old from public.listings where group_id = gid;
  insert into public.listings (group_id, invite_id, code, name, type, place) values (gid, p_invite, p_code, btrim(p_name), p_type, btrim(p_place))
    on conflict (group_id) do update set invite_id = excluded.invite_id, code = excluded.code, name = excluded.name, type = excluded.type, place = excluded.place;
  if old <> p_invite then update public.invites set cancelled_at = now(), sealed = null where id = old and cancelled_at is null; end if;
end $$;

create function public.unlist_group(gid uuid) returns void language plpgsql security definer set search_path = ''
as $$
declare me uuid := private.require_organizer(gid);
begin
  update public.invites set cancelled_at = now(), sealed = null
    where id = (select invite_id from public.listings where group_id = gid) and cancelled_at is null;
  delete from public.listings where group_id = gid;
end $$;

-- An organizer's phone calls this now and then. A group whose organizers have all gone quiet drops out after 90 days.
create function public.renew_listings() returns table (invite_id uuid, expires_at timestamptz)
language sql security definer set search_path = ''
as $$
  update public.invites i set expires_at = now() + interval '90 days'
    from public.listings l where l.invite_id = i.id and l.group_id in (select public.my_organized_group_ids())
    returning i.id, i.expires_at
$$;

-- Every word has to be in the name or the area. What was searched for is not kept, only that someone searched.
create function public.find_groups(p_q text, p_types text[])
returns table (group_id uuid, code text, name text, type text, place text)
language plpgsql security definer set search_path = ''
as $$
declare me uuid := private.require_user(); q text := lower(btrim(left(p_q, 80)));
begin
  if char_length(q) < 3 then return; end if;
  if (select count(*) from private.searches s where s.user_id = me and s.at > now() - interval '1 hour') >= 40 then raise exception 'slow_down'; end if;
  insert into private.searches (user_id) values (me);
  return query
    select l.group_id, l.code, l.name, l.type, l.place from public.listings l join public.invites i on i.id = l.invite_id
    where l.type = any (p_types) and i.cancelled_at is null and i.expires_at > now()
      and not exists (select 1 from regexp_split_to_table(q, '[\s,]+') w where strpos(lower(l.name || ' ' || l.place), w) = 0)
      and not exists (select 1 from public.group_bans b where b.group_id = l.group_id and b.user_id = me)
    order by strpos(lower(l.name), q) = 0, l.name limit 20;
end $$;

-- As before, but someone who found a group in the search is not told how many are in it.
create or replace function public.preview_invite(p_hash text) returns jsonb language plpgsql security definer set search_path = ''
as $$
declare f record; i public.invites;
begin
  select * into f from private.find_invite(p_hash);
  if f.problem is not null then return jsonb_build_object('problem', f.problem); end if;
  i := f.inv;
  return (select jsonb_build_object('group_id', g.id, 'kind', g.kind, 'broadcast', g.broadcast, 'label', i.label,
      'needs_approval', i.needs_approval, 'inviter', i.created_by, 'inviter_box', p.box_pub, 'inviter_sign', p.sign_pub,
      'members', case when not exists (select 1 from public.listings l where l.invite_id = i.id)
        then (select count(*) from public.group_members m where m.group_id = g.id and m.status = 'active') end)
    from public.groups g left join public.profiles p on p.id = i.created_by where g.id = i.group_id);
end $$;

create or replace function private.purge_expired() returns void language sql security definer set search_path = ''
as $$
  delete from public.envelopes where expires_at < now();
  delete from public.invites where expires_at < now() - interval '7 days';
  delete from private.join_attempts where at < now() - interval '1 day';
  delete from private.searches where at < now() - interval '1 day';
$$;

revoke execute on function private.unlist_cancelled() from public, anon, authenticated;
revoke execute on function public.list_group(uuid, uuid, text, text, text, text), public.unlist_group(uuid), public.renew_listings(), public.find_groups(text, text[]) from public, anon, authenticated;
grant execute on function public.list_group(uuid, uuid, text, text, text, text), public.unlist_group(uuid), public.renew_listings(), public.find_groups(text, text[]) to authenticated;
