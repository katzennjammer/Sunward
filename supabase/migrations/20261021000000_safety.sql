-- Sunward: safety fixes before launch, and deleting your own account.
-- Run in Supabase after 20261020000000_feed_people.sql:
--   Dashboard, SQL Editor, paste this whole file, Run (with nothing selected).
-- One transaction. Safe to run again. Keeps existing data.
--
-- 1. is_blocked(x, y) could be called by anyone, which told strangers whether two
--    people had blocked each other. Now only the database's own functions use it.
-- 2. message_is_reported(id) now answers only for editors.
-- 3. Profiles no longer list answers on topics that editors have hidden.
-- 4. delete_my_account(): a signed-in person deletes their account and everything
--    they shared (answers, replies, votes, follows, chats, messages, history).

begin;

revoke execute on function public.is_blocked(uuid, uuid) from public, anon, authenticated;

create or replace function public.message_is_reported(p_message bigint)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select public.is_admin() and exists (select 1 from public.message_reports r where r.message_id = p_message);
$$;

create or replace function public.person_answers(p_user uuid)
returns table (
  id bigint,
  topic_slug text,
  topic_title text,
  side smallint,
  viewpoint text,
  explanation text,
  supports_truth boolean,
  agrees integer,
  created_at timestamptz
)
language sql
stable
security definer
set search_path = ''
as $$
  select a.id, a.topic_slug, a.topic_title, a.side, a.viewpoint, a.explanation, a.supports_truth,
    (select count(*) from public.agrees g where g.answer_id = a.id)::integer, a.created_at
  from public.answers a
  join public.topics t on t.slug = a.topic_slug and t.status = 'published'
  where a.user_id = p_user and not a.hidden
  order by a.created_at desc;
$$;

create or replace function public.delete_my_account()
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  me uuid := auth.uid();
begin
  if me is null then
    raise exception 'Sign in first' using errcode = '42501';
  end if;
  -- Other people's notifications that quote this person's replies.
  delete from public.notifications n using public.replies r where n.reply_id = r.id and r.user_id = me;
  -- Removing the login removes the profile, and with it everything linked to it.
  delete from auth.users u where u.id = me;
end;
$$;
revoke execute on function public.delete_my_account() from public, anon;
grant execute on function public.delete_my_account() to authenticated;

commit;
