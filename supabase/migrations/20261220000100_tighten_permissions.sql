-- Creators can read their new group straight away (before the membership
-- trigger row is visible), and members can only change their own sharing
-- choices, never their role.
drop policy "groups: members read" on public.groups;
create policy "groups: members read" on public.groups for select to authenticated
  using (created_by = (select auth.uid()) or id in (select public.my_group_ids()));

revoke update on public.group_members from authenticated, anon;
grant update (share_status, share_location, share_needs) on public.group_members to authenticated;
revoke insert on public.group_members from authenticated, anon;
revoke update on public.groups from authenticated, anon;
grant update (name, kind) on public.groups to authenticated;
revoke update on public.checkins from authenticated, anon;
revoke delete on public.checkins from anon;
revoke execute on function public.on_group_created() from public, anon, authenticated;
