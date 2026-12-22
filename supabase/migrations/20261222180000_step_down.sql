-- An organizer can hand over without leaving the group.

-- What someone wrote while they were an organizer stays valid. Phones that were offline at the time read it
-- later, when the person is an ordinary member, and without this they would refuse it.
alter table public.group_members add column organizer_until bigint;

create function public.step_down(gid uuid) returns void language plpgsql security definer set search_path = ''
as $$
declare me uuid := private.require_user();
begin
  -- The same order as a new message takes them (its trigger, then its foreign key), so the two cannot block each other.
  perform pg_advisory_xact_lock(hashtextextended('envelopes:' || gid::text, 0));
  -- One at a time, so the last two organizers cannot both step down.
  perform 1 from public.groups where id = gid for update;
  if not exists (select 1 from public.group_members where group_id = gid and user_id = me and role = 'organizer' and status = 'active')
    then return; end if; -- a retry
  if not exists (select 1 from public.group_members where group_id = gid and user_id <> me and role = 'organizer' and status = 'active')
    then raise exception 'last organizer'; end if;
  update public.group_members set role = 'member',
    organizer_until = (select coalesce(max(seq), 0) from public.envelopes where group_id = gid and sender = me)
    where group_id = gid and user_id = me;
  -- Only organizers may let people in, so invitations they made stop working.
  delete from public.invites where group_id = gid and created_by = me;
end $$;
revoke execute on function public.step_down(uuid) from public, anon, authenticated;
grant execute on function public.step_down(uuid) to authenticated;
