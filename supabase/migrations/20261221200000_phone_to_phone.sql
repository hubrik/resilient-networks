-- Phone to phone (docs/phone-to-phone.md): a phone that was handed sealed
-- envelopes by other phones hands them in when it reaches the server.
--
-- The server cannot check the signature inside an envelope, and does not need
-- to: every phone checks it before reading. What the server checks is that the
-- author is an active member, the epoch has existed, and nothing already there
-- is replaced, so a carrier can only add, never change or remove.
create function public.relay_envelopes(p jsonb) returns integer language plpgsql security definer set search_path = ''
as $$
declare me uuid := private.require_user(); n integer;
begin
  if jsonb_typeof(p) <> 'array' or jsonb_array_length(p) > 100 then raise exception 'at most 100 at a time'; end if;
  insert into public.envelopes (group_id, sender, id, epoch, body, expires_at)
  select (x ->> 'g')::uuid, (x ->> 's')::uuid, (x ->> 'i')::uuid, (x ->> 'e')::integer, x ->> 'b',
    case when x ->> 'x' is null then null else to_timestamp((x ->> 'x')::bigint / 1000.0) end
  from jsonb_array_elements(p) x
  join public.groups g on g.id = (x ->> 'g')::uuid and (x ->> 'e')::integer between 1 and g.epoch
  join public.group_members m on m.group_id = g.id and m.user_id = (x ->> 's')::uuid and m.status = 'active'
  where char_length(x ->> 'b') <= 24000
    and (x ->> 'x' is null or to_timestamp((x ->> 'x')::bigint / 1000.0) > now())
  on conflict (group_id, sender, id) do nothing;
  get diagnostics n = row_count;
  return n;
end $$;
revoke execute on function public.relay_envelopes(jsonb) from public, anon;
grant execute on function public.relay_envelopes(jsonb) to authenticated;
