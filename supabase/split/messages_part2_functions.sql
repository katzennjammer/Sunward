-- Sunward messages, PART 2 of 2: the chat functions (start, accept, delete, read, list).
-- Run after messages_part1_tables.sql. Safe to run again.

begin;

-- ------------------------------------------------------------- functions
-- Open (or find) the chat with someone. It's a request for them unless they follow you.
create or replace function public.start_conversation(p_other uuid)
returns bigint
language plpgsql
security definer
set search_path = ''
as $$
declare
  me uuid := auth.uid();
  lo uuid;
  hi uuid;
  cid bigint;
  they_follow boolean;
begin
  if me is null then raise exception 'Sign in first' using errcode = '42501'; end if;
  if p_other is null or p_other = me then raise exception 'Pick someone else' using errcode = '22023'; end if;
  if not exists (select 1 from public.profiles p where p.id = p_other) then raise exception 'No such person' using errcode = '22023'; end if;
  if public.is_blocked(me, p_other) then raise exception 'You can''t message this person' using errcode = '42501'; end if;
  lo := least(me, p_other);
  hi := greatest(me, p_other);
  select c.id into cid from public.conversations c where c.a = lo and c.b = hi;
  if cid is not null then
    update public.conversations c set
      a_accepted = case when c.a = me then true else c.a_accepted end,
      b_accepted = case when c.b = me then true else c.b_accepted end,
      a_hidden = case when c.a = me then false else c.a_hidden end,
      b_hidden = case when c.b = me then false else c.b_hidden end
    where c.id = cid;
    return cid;
  end if;
  if (select count(*) from public.conversations c where c.started_by = me and c.created_at > now() - interval '1 day') >= 20 then
    raise exception 'You''ve started a lot of chats today. Try again tomorrow.' using errcode = '42501';
  end if;
  they_follow := exists (select 1 from public.follows f where f.follower = p_other and f.followee = me);
  insert into public.conversations (a, b, started_by, a_accepted, b_accepted)
  values (lo, hi, me, (lo = me) or they_follow, (hi = me) or they_follow)
  returning id into cid;
  return cid;
end;
$$;

create or replace function public.accept_conversation(p_conversation bigint)
returns void
language sql
security definer
set search_path = ''
as $$
  update public.conversations c set
    a_accepted = case when c.a = (select auth.uid()) then true else c.a_accepted end,
    b_accepted = case when c.b = (select auth.uid()) then true else c.b_accepted end,
    a_hidden = case when c.a = (select auth.uid()) then false else c.a_hidden end,
    b_hidden = case when c.b = (select auth.uid()) then false else c.b_hidden end
  where c.id = p_conversation and (select auth.uid()) in (c.a, c.b);
$$;

-- "Delete" a chat or a request: hides it for you (it comes back if they write again after you accepted).
create or replace function public.hide_conversation(p_conversation bigint)
returns void
language sql
security definer
set search_path = ''
as $$
  update public.conversations c set
    a_hidden = case when c.a = (select auth.uid()) then true else c.a_hidden end,
    b_hidden = case when c.b = (select auth.uid()) then true else c.b_hidden end
  where c.id = p_conversation and (select auth.uid()) in (c.a, c.b);
$$;

create or replace function public.mark_conversation_read(p_conversation bigint)
returns void
language sql
security definer
set search_path = ''
as $$
  update public.conversations c set
    a_read_at = case when c.a = (select auth.uid()) then now() else c.a_read_at end,
    b_read_at = case when c.b = (select auth.uid()) then now() else c.b_read_at end
  where c.id = p_conversation and (select auth.uid()) in (c.a, c.b);
$$;

-- The signed-in person's chats, newest first, with the other person and the last message.
drop function if exists public.my_conversations();
create function public.my_conversations()
returns table (
  id bigint,
  other_id uuid,
  other_name text,
  other_role text,
  other_country text,
  last_body text,
  last_sender uuid,
  last_at timestamptz,
  unread integer,
  is_request boolean,
  waiting boolean,
  blocked boolean,
  other_read_at timestamptz
)
language sql
stable
security definer
set search_path = ''
as $$
  with me as (select auth.uid() as id)
  select
    c.id,
    o.id,
    o.display_name,
    o.role,
    o.country,
    lm.body,
    lm.sender,
    c.last_message_at,
    (select count(*) from public.messages m
      where m.conversation_id = c.id and m.sender <> me.id
        and m.created_at > coalesce(case when c.a = me.id then c.a_read_at else c.b_read_at end, '-infinity'))::integer,
    not (case when c.a = me.id then c.a_accepted else c.b_accepted end),
    not (case when c.a = me.id then c.b_accepted else c.a_accepted end),
    public.is_blocked(c.a, c.b),
    case when c.a = me.id then c.b_read_at else c.a_read_at end
  from public.conversations c
  cross join me
  join public.profiles o on o.id = case when c.a = me.id then c.b else c.a end
  left join lateral (
    select m.body, m.sender from public.messages m where m.conversation_id = c.id order by m.created_at desc, m.id desc limit 1
  ) lm on true
  where me.id in (c.a, c.b)
    and not (case when c.a = me.id then c.a_hidden else c.b_hidden end)
    -- An empty request (no message yet) isn't shown to the other person.
    and (lm.body is not null or c.started_by = me.id)
  order by c.last_message_at desc
  limit 100;
$$;

-- How many chats have unread messages (for the header badge); requests counted separately.
create or replace function public.my_unread_chats(out chats integer, out requests integer)
language sql
stable
security definer
set search_path = ''
as $$
  select
    (count(*) filter (where unread > 0 and not is_request))::integer,
    (count(*) filter (where is_request and not blocked))::integer
  from public.my_conversations();
$$;

revoke execute on function public.start_conversation(uuid) from public, anon;
grant execute on function public.start_conversation(uuid) to authenticated;
revoke execute on function public.accept_conversation(bigint) from public, anon;
grant execute on function public.accept_conversation(bigint) to authenticated;
revoke execute on function public.hide_conversation(bigint) from public, anon;
grant execute on function public.hide_conversation(bigint) to authenticated;
revoke execute on function public.mark_conversation_read(bigint) from public, anon;
grant execute on function public.mark_conversation_read(bigint) to authenticated;
revoke execute on function public.my_conversations() from public, anon;
grant execute on function public.my_conversations() to authenticated;
revoke execute on function public.my_unread_chats() from public, anon;
grant execute on function public.my_unread_chats() to authenticated;

commit;
