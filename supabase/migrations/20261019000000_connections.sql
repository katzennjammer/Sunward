-- Sunward: who follows whom on profiles (like Facebook's friends list), and more profile details.
-- Run in Supabase after 20261018000000_profiles.sql:
--   Dashboard, SQL Editor, paste this whole file, Run (with nothing selected).
-- One transaction. Safe to run again. Keeps existing data.
--
-- Followers and Following lists show on profiles. Each person can hide
-- theirs (show_connections = false) and then only they see them.
-- New details: the city someone lives in and the languages they speak.

begin;

alter table public.profiles add column if not exists city text check (char_length(city) <= 60);
alter table public.profiles add column if not exists languages text check (char_length(languages) <= 80);
alter table public.profiles add column if not exists show_connections boolean not null default true;
grant update (city, languages, show_connections) on public.profiles to authenticated;

-- People who follow p_user, newest first (empty when they keep their lists private, unless it is you).
create or replace function public.person_followers(p_user uuid, p_limit integer default 60)
returns table (id uuid, display_name text, role text, country text, followed_at timestamptz)
language sql
stable
security definer
set search_path = ''
as $$
  select p.id, p.display_name, p.role, p.country, f.created_at
  from public.follows f
  join public.profiles p on p.id = f.follower
  join public.profiles o on o.id = p_user
  where f.followee = p_user
    and (o.show_connections or (select auth.uid()) = p_user)
  order by f.created_at desc
  limit least(greatest(p_limit, 1), 200);
$$;

-- People p_user follows, newest first (same rule).
create or replace function public.person_following(p_user uuid, p_limit integer default 60)
returns table (id uuid, display_name text, role text, country text, followed_at timestamptz)
language sql
stable
security definer
set search_path = ''
as $$
  select p.id, p.display_name, p.role, p.country, f.created_at
  from public.follows f
  join public.profiles p on p.id = f.followee
  join public.profiles o on o.id = p_user
  where f.follower = p_user
    and (o.show_connections or (select auth.uid()) = p_user)
  order by f.created_at desc
  limit least(greatest(p_limit, 1), 200);
$$;

grant execute on function public.person_followers(uuid, integer) to anon, authenticated;
grant execute on function public.person_following(uuid, integer) to anon, authenticated;

commit;
