-- Example profiles (the demo accounts in supabase/demo/). They answer, reply
-- and agree like anyone else, but:
--   * they are left out of hard-truth numbers, so they never decide a topic's standing
--   * nobody can start a chat with them (the site says it is an example profile)
--   * nobody can sign in as them (they have no password)
-- Only the database owner can mark a profile as an example.
-- Safe to run again.
begin;

alter table public.profiles add column if not exists is_demo boolean not null default false;

-- Example profiles use the drawn faces shipped with the site (public/assets/avatars/demo/).
alter table public.profiles drop constraint if exists profiles_avatar_path_own;
alter table public.profiles add constraint profiles_avatar_path_own
  check (avatar_path is null
    or avatar_path ~ ('^' || id::text || '/[0-9]{10,16}[.](webp|jpg)$')
    or (is_demo and avatar_path ~ '^demo/[0-9]{2}[.]svg$'));

-- One voice per real person: as before, without example profiles.
create or replace function public.truth_numbers(p_slug text, out people integer, out backing integer, out disagree integer)
language sql
stable
security definer
set search_path = ''
as $$
  with voices as (
    select coalesce(v.agree, a.supports_truth) as backs, coalesce(not v.agree, false) as said_no
    from public.answers a
    join public.profiles p on p.id = a.user_id and not p.is_demo
    left join public.truth_votes v on v.topic_slug = a.topic_slug and v.user_id = a.user_id
    where a.topic_slug = p_slug and not a.hidden
    union all
    select v.agree, not v.agree
    from public.truth_votes v
    join public.profiles p on p.id = v.user_id and not p.is_demo
    where v.topic_slug = p_slug
      and not exists (select 1 from public.answers a where a.topic_slug = p_slug and a.user_id = v.user_id and not a.hidden)
  )
  select count(*)::integer, (count(*) filter (where backs))::integer, (count(*) filter (where said_no))::integer from voices;
$$;

-- No chats with example profiles.
create or replace function public.conversations_no_demo()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if exists (select 1 from public.profiles p where p.id in (new.a, new.b) and p.is_demo) then
    raise exception 'This is an example profile, so it does not take messages.' using errcode = '42501';
  end if;
  return new;
end;
$$;
revoke execute on function public.conversations_no_demo() from public, anon, authenticated;
drop trigger if exists conversations_no_demo on public.conversations;
create trigger conversations_no_demo before insert on public.conversations
  for each row execute function public.conversations_no_demo();

commit;
