-- Live chat: new messages, read receipts and "typing…" arrive instantly
-- through Supabase Realtime instead of the site checking every few seconds.
--
-- Each signed-in person listens on a private channel "user:<their id>". When
-- a message is sent or removed, or a chat is read or accepted, the database
-- sends a small note there ("something changed in chat 12"); the site then
-- loads it as usual, so the note itself carries no message text.
-- "Typing…" goes over a private channel per chat, "chat:<id>", that only its
-- two members (and only while neither has blocked the other) can use.
-- Safe to run again.
begin;

-- Is the signed-in person in this chat, with no block either way? For the channel rules below.
create or replace function public.is_chat_member(p_topic text)
returns boolean language sql stable security definer set search_path = '' as $$
  select p_topic ~ '^chat:[0-9]{1,18}$' and exists (
    select 1 from public.conversations c
    where c.id = substring(p_topic from 6)::bigint
      and (select auth.uid()) in (c.a, c.b)
      and not public.is_blocked(c.a, c.b)
  );
$$;
revoke execute on function public.is_chat_member(text) from public, anon;
grant execute on function public.is_chat_member(text) to authenticated;

-- Who may listen and send on which private channel.
drop policy if exists "sunward: listen to own inbox" on realtime.messages;
create policy "sunward: listen to own inbox" on realtime.messages for select to authenticated
  using (realtime.topic() = 'user:' || (select auth.uid())::text);
drop policy if exists "sunward: chat members listen" on realtime.messages;
create policy "sunward: chat members listen" on realtime.messages for select to authenticated
  using ((select public.is_chat_member(realtime.topic())));
drop policy if exists "sunward: chat members send" on realtime.messages;
create policy "sunward: chat members send" on realtime.messages for insert to authenticated
  with check (realtime.messages.extension = 'broadcast' and (select public.is_chat_member(realtime.topic())));

-- A note to both people's inboxes. Never stops a message from saving if live updates are down.
create or replace function public.chat_notify(p_conversation bigint, p_event text)
returns void language plpgsql security definer set search_path = '' as $$
declare c record;
begin
  select a, b into c from public.conversations where id = p_conversation;
  if not found then return; end if;
  perform realtime.send(jsonb_build_object('conversation_id', p_conversation), p_event, 'user:' || c.a::text, true);
  perform realtime.send(jsonb_build_object('conversation_id', p_conversation), p_event, 'user:' || c.b::text, true);
exception when others then
  return;
end;
$$;
revoke execute on function public.chat_notify(bigint, text) from public, anon, authenticated;

create or replace function public.chat_notify_message()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  perform public.chat_notify(coalesce(new.conversation_id, old.conversation_id), 'message');
  return null;
end;
$$;
revoke execute on function public.chat_notify_message() from public, anon, authenticated;
drop trigger if exists messages_live on public.messages;
create trigger messages_live after insert or delete on public.messages
  for each row execute function public.chat_notify_message();

create or replace function public.chat_notify_state()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  perform public.chat_notify(new.id, 'state');
  return null;
end;
$$;
revoke execute on function public.chat_notify_state() from public, anon, authenticated;
drop trigger if exists conversations_live on public.conversations;
create trigger conversations_live after update on public.conversations
  for each row
  when (old.a_read_at is distinct from new.a_read_at or old.b_read_at is distinct from new.b_read_at
        or old.a_accepted is distinct from new.a_accepted or old.b_accepted is distinct from new.b_accepted)
  execute function public.chat_notify_state();

commit;
