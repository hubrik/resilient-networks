-- Limits for the online assistant. Counts only: no question is ever stored.
create table private.assistant_use (
  user_id uuid not null references auth.users (id) on delete cascade,
  day date not null default current_date,
  n integer not null default 1,
  primary key (day, user_id)
);
create index on private.assistant_use (user_id);
alter table private.assistant_use enable row level security;

-- Takes one question from today's allowance. False when this person, or everyone together, has used theirs.
create function public.claim_question(p_user uuid, p_each integer, p_all integer)
returns boolean language plpgsql security definer set search_path = ''
as $$
declare used integer;
begin
  -- One at a time, so questions asked together cannot slip past the limit.
  perform pg_advisory_xact_lock(hashtextextended('assistant_use', 0));
  delete from private.assistant_use where day < current_date - 1;
  if (select coalesce(sum(n), 0) from private.assistant_use where day = current_date) >= p_all then return false; end if;
  insert into private.assistant_use as a (user_id) values (p_user)
    on conflict (day, user_id) do update set n = a.n + 1 where a.n < p_each
    returning a.n into used;
  return used is not null;
end $$;
revoke execute on function public.claim_question(uuid, integer, integer) from public, anon, authenticated;
grant execute on function public.claim_question(uuid, integer, integer) to service_role;
