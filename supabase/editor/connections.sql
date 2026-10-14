begin;

alter table public.profiles add column if not exists city text check (char_length(city) <= 60);
alter table public.profiles add column if not exists languages text check (char_length(languages) <= 80);
alter table public.profiles add column if not exists show_connections boolean not null default true;
grant update (city, languages, show_connections) on public.profiles to authenticated;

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
