-- Sunward: fuller profiles, like Facebook's.
-- Run in Supabase after 20261017000000_messages.sql:
--   Dashboard → SQL Editor → paste this whole file → Run (with nothing selected).
-- One transaction; safe to run again; keeps existing data.
--
-- * A short bio and a cover painting (picked from the paintings Sunward ships with).
-- * Follower / following counts (counts only: who follows whom stays private).
-- * "People you may know": people who answered the same questions as you.

begin;

alter table public.profiles add column if not exists bio text check (char_length(bio) <= 300);
alter table public.profiles add column if not exists cover text check (cover ~ '^[a-z-]{1,40}$');
grant update (bio, cover) on public.profiles to authenticated;

-- How many people follow someone, and how many they follow.
create or replace function public.person_stats(p_user uuid)
returns table (followers integer, following integer)
language sql
stable
security definer
set search_path = ''
as $$
  select
    (select count(*) from public.follows f where f.followee = p_user)::integer,
    (select count(*) from public.follows f where f.follower = p_user)::integer;
$$;
grant execute on function public.person_stats(uuid) to anon, authenticated;

-- People who answered the same questions as the signed-in person, that they don't follow yet.
-- With no answers of their own, the people answering most lately.
create or replace function public.people_you_may_know(p_limit integer default 8)
returns table (id uuid, display_name text, role text, country text, shared integer)
language sql
stable
security definer
set search_path = ''
as $$
  with me as (select auth.uid() as id),
  mine as (select a.topic_slug from public.answers a, me where a.user_id = me.id),
  candidates as (
    select a.user_id, count(*) filter (where a.topic_slug in (select topic_slug from mine))::integer as shared, max(a.created_at) as last_at
    from public.answers a
    where coalesce(a.hidden, false) = false
    group by a.user_id
  )
  select p.id, p.display_name, p.role, p.country, c.shared
  from candidates c
  join public.profiles p on p.id = c.user_id
  cross join me
  where p.id <> me.id
    and not exists (select 1 from public.follows f where f.follower = me.id and f.followee = p.id)
    and not exists (select 1 from public.blocks b where (b.blocker = me.id and b.blocked = p.id) or (b.blocker = p.id and b.blocked = me.id))
  order by c.shared desc, c.last_at desc
  limit least(greatest(p_limit, 1), 24);
$$;
revoke execute on function public.people_you_may_know(integer) from public, anon;
grant execute on function public.people_you_may_know(integer) to authenticated;

commit;
