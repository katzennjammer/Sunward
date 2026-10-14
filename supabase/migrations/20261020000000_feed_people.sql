-- Sunward: the people behind each topic in the feed.
-- Run in Supabase after 20261019000000_connections.sql:
--   Dashboard, SQL Editor, paste this whole file, Run (with nothing selected).
-- One transaction. Safe to run again. Keeps existing data.
--
-- For every published topic: its top answer (most agreed, then newest) and
-- the next three people who answered, so feed posts can show who is talking
-- and link to their profiles. Hidden answers are left out.

begin;

create or replace function public.feed_people()
returns table (
  topic_slug text,
  answer_id bigint,
  user_id uuid,
  name text,
  role text,
  country text,
  viewpoint text,
  agrees integer,
  rank integer
)
language sql
stable
security definer
set search_path = ''
as $$
  with a as (
    select a.id, a.topic_slug, a.user_id, a.viewpoint, a.created_at, nullif(a.role, '') as answer_role,
      (select count(*) from public.agrees g where g.answer_id = a.id)::integer as agrees
    from public.answers a
    join public.topics t on t.slug = a.topic_slug and t.status = 'published'
    where not a.hidden
  ),
  ranked as (
    select a.*, row_number() over (partition by a.topic_slug order by a.agrees desc, a.created_at desc) as rn
    from a
  )
  select r.topic_slug, r.id, r.user_id, p.display_name, coalesce(r.answer_role, p.role), p.country, r.viewpoint, r.agrees, r.rn::integer
  from ranked r
  join public.profiles p on p.id = r.user_id
  where r.rn <= 4
  order by r.topic_slug, r.rn;
$$;

grant execute on function public.feed_people() to anon, authenticated;

commit;
