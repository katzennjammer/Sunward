-- Sunward: private messages, like Facebook Messenger.
-- Run in Supabase after 20261016000000_summaries.sql:
--   Dashboard → SQL Editor → paste this whole file → Run (with nothing selected).
-- One transaction; safe to run again; keeps existing data.
--
-- * One-to-one chats. Anyone can message anyone, but a chat from someone you
--   don't follow starts as a message request: you accept, delete or block.
-- * Until a request is accepted the sender can send at most 3 messages.
-- * Blocking stops someone from messaging you (and you them).
-- * Limits against spam: 20 new chats and 300 messages a day per person.
-- * Messages are private to the two people. Editors only see a message when
--   someone reports it.

begin;

-- ------------------------------------------------------------------- blocks
create table if not exists public.blocks (
  blocker uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  blocked uuid not null references public.profiles (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (blocker, blocked),
  check (blocker <> blocked)
);
alter table public.blocks enable row level security;
drop policy if exists "Own blocks" on public.blocks;
create policy "Own blocks" on public.blocks
  for select using ((select auth.uid()) = blocker);
drop policy if exists "People block" on public.blocks;
create policy "People block" on public.blocks
  for insert with check ((select auth.uid()) = blocker);
drop policy if exists "People unblock" on public.blocks;
create policy "People unblock" on public.blocks
  for delete using ((select auth.uid()) = blocker);

-- Either one has blocked the other.
create or replace function public.is_blocked(x uuid, y uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (select 1 from public.blocks b where (b.blocker = x and b.blocked = y) or (b.blocker = y and b.blocked = x));
$$;

-- ------------------------------------------------------------ conversations
-- One row per pair of people (a < b). Each side has its own accepted / hidden / read state.
create table if not exists public.conversations (
  id bigint generated always as identity primary key,
  a uuid not null references public.profiles (id) on delete cascade,
  b uuid not null references public.profiles (id) on delete cascade,
  started_by uuid not null references public.profiles (id) on delete cascade,
  a_accepted boolean not null default false,
  b_accepted boolean not null default false,
  a_hidden boolean not null default false,
  b_hidden boolean not null default false,
  a_read_at timestamptz,
  b_read_at timestamptz,
  created_at timestamptz not null default now(),
  last_message_at timestamptz not null default now(),
  check (a < b),
  unique (a, b)
);
create index if not exists conversations_a_idx on public.conversations (a, last_message_at desc);
create index if not exists conversations_b_idx on public.conversations (b, last_message_at desc);
alter table public.conversations enable row level security;
drop policy if exists "Own conversations" on public.conversations;
create policy "Own conversations" on public.conversations
  for select using ((select auth.uid()) in (a, b));
-- Changes go through the functions below only.
revoke insert, update, delete on public.conversations from anon, authenticated;

-- --------------------------------------------------------------- messages
create table if not exists public.messages (
  id bigint generated always as identity primary key,
  conversation_id bigint not null references public.conversations (id) on delete cascade,
  sender uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  body text not null check (char_length(btrim(body)) between 1 and 2000),
  created_at timestamptz not null default now()
);
create index if not exists messages_conversation_idx on public.messages (conversation_id, created_at);
create index if not exists messages_sender_idx on public.messages (sender, created_at desc);
alter table public.messages enable row level security;

-- Message reports (an editor sees a message only once it's reported).
create table if not exists public.message_reports (
  id bigint generated always as identity primary key,
  message_id bigint not null references public.messages (id) on delete cascade,
  reporter uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  reason text not null check (char_length(reason) between 1 and 500),
  created_at timestamptz not null default now(),
  resolved_at timestamptz,
  unique (message_id, reporter)
);
alter table public.message_reports enable row level security;

create or replace function public.in_conversation(p_conversation bigint)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (select 1 from public.conversations c where c.id = p_conversation and (select auth.uid()) in (c.a, c.b));
$$;

-- May the signed-in person send in this chat now? (not blocked; at most 3 before the other accepts; 300 a day)
create or replace function public.can_send(p_conversation bigint)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.conversations c
    where c.id = p_conversation
      and (select auth.uid()) in (c.a, c.b)
      and not public.is_blocked(c.a, c.b)
      and (
        (case when c.a = (select auth.uid()) then c.b_accepted else c.a_accepted end)
        or (select count(*) from public.messages m where m.conversation_id = c.id and m.sender = (select auth.uid())) < 3
      )
  )
  and (select count(*) from public.messages m where m.sender = (select auth.uid()) and m.created_at > now() - interval '1 day') < 300;
$$;

-- (Helpers that read the other table, so the two tables' rules don't check each other in a loop.)
create or replace function public.message_is_reported(p_message bigint)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (select 1 from public.message_reports r where r.message_id = p_message);
$$;

create or replace function public.can_report_message(p_message bigint)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.messages m join public.conversations c on c.id = m.conversation_id
    where m.id = p_message and m.sender <> (select auth.uid()) and (select auth.uid()) in (c.a, c.b)
  );
$$;

drop policy if exists "Members read messages" on public.messages;
create policy "Members read messages" on public.messages
  for select using (
    (select public.in_conversation(conversation_id))
    or ((select public.is_admin()) and public.message_is_reported(id))
  );
drop policy if exists "Members send messages" on public.messages;
create policy "Members send messages" on public.messages
  for insert with check ((select auth.uid()) = sender and (select public.can_send(conversation_id)));
drop policy if exists "Senders delete their messages" on public.messages;
create policy "Senders delete their messages" on public.messages
  for delete using ((select auth.uid()) = sender or (select public.is_admin()));
revoke update on public.messages from anon, authenticated;

drop policy if exists "People report messages" on public.message_reports;
create policy "People report messages" on public.message_reports
  for insert with check ((select auth.uid()) = reporter and public.can_report_message(message_id));
drop policy if exists "Own message reports and admins" on public.message_reports;
create policy "Own message reports and admins" on public.message_reports
  for select using ((select auth.uid()) = reporter or (select public.is_admin()));
drop policy if exists "Admins resolve message reports" on public.message_reports;
create policy "Admins resolve message reports" on public.message_reports
  for update using ((select public.is_admin())) with check ((select public.is_admin()));

-- A new message moves the chat to the top, shows it again for the sender, and counts as read by them.
create or replace function public.messages_touch_conversation()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  update public.conversations c set
    last_message_at = new.created_at,
    a_hidden = case when c.a = new.sender then false else c.a_hidden end,
    b_hidden = case when c.b = new.sender then false else c.b_hidden end,
    a_read_at = case when c.a = new.sender then new.created_at else c.a_read_at end,
    b_read_at = case when c.b = new.sender then new.created_at else c.b_read_at end
  where c.id = new.conversation_id;
  return new;
end;
$$;
drop trigger if exists messages_touch_conversation on public.messages;
create trigger messages_touch_conversation
  after insert on public.messages
  for each row execute function public.messages_touch_conversation();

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
  if public.is_blocked(me, p_other) then raise exception 'You cannot message this person' using errcode = '42501'; end if;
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
    raise exception 'You have started a lot of chats today. Try again tomorrow.' using errcode = '42501';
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
