-- Fixes from the code review of encrypted groups.

-- 1. Messages could be missed. Phones read a group's messages in `seq` order and
-- remember the last number they saw. `seq` is one counter for every group, so a
-- write that took its number early but committed late could appear behind the
-- phone's cursor and never be read. Writes to one group now take turns until
-- they commit, so within a group a higher number always becomes visible later.
create or replace function private.stamp_envelope()
returns trigger language plpgsql security definer set search_path = ''
as $$
begin
  perform pg_advisory_xact_lock(hashtextextended('envelopes:' || new.group_id::text, 0));
  new.seq := nextval('public.envelope_seq');
  new.created_at := now();
  new.expires_at := least(new.expires_at, now() + interval '400 days');
  return new;
end $$;

-- 2. Short codes could be guessed by making many accounts, since the limit was
-- for each account. Wrong guesses from everyone together are now limited too.
-- QR codes and links are far too long to guess, so this only slows short codes.
create index on private.join_attempts (at);
create or replace function private.find_invite(p_hash text, out inv public.invites, out problem text)
language plpgsql security definer set search_path = ''
as $$
declare me uuid := private.require_user();
begin
  if (select count(*) from private.join_attempts where user_id = me and at > now() - interval '1 hour') >= 10
    or (select count(*) from private.join_attempts where at > now() - interval '1 hour') >= 2000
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

-- Invitations with a short code live at most 30 days, so fewer are there to be guessed.
create or replace function public.create_invite(p_id uuid, gid uuid, p_token_hash text, p_code_hash text, p_sealed text, p_epoch integer,
  p_label text, p_approval boolean, p_max_uses integer, p_expires timestamptz)
returns void language plpgsql security definer set search_path = ''
as $$
declare me uuid := private.require_organizer(gid);
begin
  if exists (select 1 from public.invites where id = p_id and created_by = me) then return; end if; -- a retry
  if (select count(*) from public.invites where created_by = me and created_at > now() - interval '1 day') >= 50
    then raise exception 'too many invitations today'; end if;
  insert into public.invites (id, group_id, created_by, token_hash, code_hash, sealed, sealed_epoch, label, needs_approval, max_uses, expires_at)
  values (p_id, gid, me, p_token_hash, p_code_hash, p_sealed, p_epoch, p_label, p_approval, p_max_uses,
    least(p_expires, now() + case when p_code_hash is null then interval '90 days' else interval '30 days' end));
end $$;

-- 3. Notifications: each account can wake its groups' phones at most 30 times an hour.
create index on public.envelopes (sender, notified_at) where notified_at is not null;
create or replace function public.claim_push_targets(p_sender uuid, p_envelopes uuid[])
returns table (token text) language plpgsql security definer set search_path = ''
as $$
begin
  if (select count(*) from public.envelopes where sender = p_sender and notified_at > now() - interval '1 hour') >= 30 then return; end if;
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

-- `create or replace` keeps the grants, but say them again so this file stands on its own.
revoke execute on function private.find_invite(text), private.stamp_envelope() from public, anon, authenticated;
revoke execute on function public.claim_push_targets(uuid, uuid[]) from public, anon, authenticated;
grant execute on function public.claim_push_targets(uuid, uuid[]) to service_role;
revoke execute on function public.create_invite(uuid, uuid, text, text, text, integer, text, boolean, integer, timestamptz) from public, anon;
grant execute on function public.create_invite(uuid, uuid, text, text, text, integer, text, boolean, integer, timestamptz) to authenticated;
