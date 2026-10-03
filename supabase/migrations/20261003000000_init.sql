-- Sunward database: accounts, answers and personal lists.
-- Run once in Supabase: Dashboard → SQL Editor → paste this file → Run.
--
-- Rules the database enforces (not just the app):
--   * one answer per person per topic        (unique topic_slug + user_id)
--   * one "agree" per person per answer       (primary key answer_id + user_id)
--   * people can only write their own rows    (row level security below)
--   * emails are never public                 (they live only in auth.users)

-- ------------------------------------------------------------------ profiles
-- Public information about a person. Never the email.
create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  display_name text not null check (char_length(display_name) between 1 and 40),
  role text check (char_length(role) <= 40),
  created_at timestamptz not null default now()
);
alter table public.profiles enable row level security;
create policy "Profiles are public" on public.profiles
  for select using (true);
create policy "People edit their own profile" on public.profiles
  for update using ((select auth.uid()) = id) with check ((select auth.uid()) = id);

-- Create a profile when someone signs up (email or Google). Uses the name they
-- typed, or their first name from Google, or the start of their email.
create function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  given text := coalesce(
    new.raw_user_meta_data ->> 'display_name',
    split_part(new.raw_user_meta_data ->> 'full_name', ' ', 1),
    split_part(new.raw_user_meta_data ->> 'name', ' ', 1),
    ''
  );
begin
  insert into public.profiles (id, display_name)
  values (new.id, left(coalesce(nullif(trim(given), ''), split_part(new.email, '@', 1), 'Friend'), 40));
  return new;
end;
$$;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- ------------------------------------------------------------------- answers
create table public.answers (
  id bigint generated always as identity primary key,
  topic_slug text not null check (char_length(topic_slug) between 1 and 80),
  topic_title text not null check (char_length(topic_title) between 1 and 160),
  user_id uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  viewpoint text not null check (char_length(viewpoint) between 1 and 140),
  explanation text not null check (char_length(explanation) between 20 and 2000),
  source text check (char_length(source) <= 300),
  role text check (char_length(role) <= 40),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (topic_slug, user_id)
);
create index answers_topic_idx on public.answers (topic_slug, created_at desc);
alter table public.answers enable row level security;
create policy "Answers are public" on public.answers
  for select using (true);
create policy "People add their own answers" on public.answers
  for insert with check ((select auth.uid()) = user_id);
create policy "People edit their own answers" on public.answers
  for update using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
create policy "People delete their own answers" on public.answers
  for delete using ((select auth.uid()) = user_id);

-- -------------------------------------------------------------------- agrees
create table public.agrees (
  answer_id bigint not null references public.answers (id) on delete cascade,
  user_id uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (answer_id, user_id)
);
alter table public.agrees enable row level security;
create policy "Agree counts are public" on public.agrees
  for select using (true);
create policy "People add their own agree" on public.agrees
  for insert with check ((select auth.uid()) = user_id);
create policy "People remove their own agree" on public.agrees
  for delete using ((select auth.uid()) = user_id);

-- ------------------------------------------------- private lists (own rows only)
-- "Where do you stand?" choices.
create table public.stands (
  user_id uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  topic_slug text not null check (char_length(topic_slug) between 1 and 80),
  group_index smallint not null check (group_index between 0 and 11),
  key0 boolean,
  updated_at timestamptz not null default now(),
  primary key (user_id, topic_slug)
);
-- Topics a person follows.
create table public.topic_follows (
  user_id uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  topic_slug text not null check (char_length(topic_slug) between 1 and 80),
  created_at timestamptz not null default now(),
  primary key (user_id, topic_slug)
);
-- People a person follows. Only the follower can see the row, so there are no public follower counts.
create table public.follows (
  follower uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  followee uuid not null references public.profiles (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (follower, followee),
  check (follower <> followee)
);
-- Sources a person saved.
create table public.saved_sources (
  user_id uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  source text not null check (char_length(source) between 1 and 300),
  created_at timestamptz not null default now(),
  primary key (user_id, source)
);

alter table public.stands enable row level security;
alter table public.topic_follows enable row level security;
alter table public.follows enable row level security;
alter table public.saved_sources enable row level security;

create policy "Own stands" on public.stands
  for all using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
create policy "Own topic follows" on public.topic_follows
  for all using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
create policy "Own follows" on public.follows
  for all using ((select auth.uid()) = follower) with check ((select auth.uid()) = follower);
create policy "Own saved sources" on public.saved_sources
  for all using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
