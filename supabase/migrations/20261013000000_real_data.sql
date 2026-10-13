-- Sunward: real data.
-- Run in Supabase, after 20261003000000_init.sql:
--   Dashboard → SQL Editor → paste this whole file → Run (with nothing selected,
--   so the whole file runs). It runs as one transaction: either all of it is
--   applied or none of it. Safe to run again; it keeps existing data.
-- Then run supabase/seed/topics.sql to add the first topics.
--
-- Adds:
--   * topics in the database (content as JSON), editable by admins
--   * hard-truth updates, with notifications to followers and answerers
--   * the side each answer belongs to, and whether it supports the hard truth
--   * reports and hidden answers (moderation)
--   * private search history, notifications, and "Ask a question" requests
--   * public numbers: per-topic stats and each person's contribution
--
-- Make someone an admin (Table Editor → profiles → is_admin = true), or:
--   update public.profiles set is_admin = true where id = '<their user id>';

begin;

-- ------------------------------------------------------------------ helpers

-- Does `body` match the topic's key-word pattern? A broken pattern counts as no match instead of failing.
create or replace function public.safe_match(body text, pattern text)
returns boolean
language plpgsql
immutable
set search_path = ''
as $$
begin
  if pattern is null or pattern = '' then
    return false;
  end if;
  return body ~* pattern;
exception when others then
  return false;
end;
$$;

-- ------------------------------------------------------------------ admins

alter table public.profiles add column if not exists is_admin boolean not null default false;

-- People may only change their name and role, never is_admin.
revoke update on public.profiles from anon, authenticated;
grant update (display_name, role) on public.profiles to authenticated;

create or replace function public.is_admin()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce((select p.is_admin from public.profiles p where p.id = (select auth.uid())), false);
$$;

-- -------------------------------------------------------------------- topics
-- `content` holds the editorial parts of a topic:
--   { hardTruth: {text, claim, note}, key0: {word, idea, match}, key1: {word},
--     disagreement, sides: [{name, claim, claimNote, summary, keywords[], sources[]}] }
-- Text that should be highlighted marks the key word with [brackets].
create table if not exists public.topics (
  slug text primary key check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$' and char_length(slug) <= 80),
  title text not null check (char_length(title) between 5 and 160),
  category text not null check (char_length(category) between 1 and 40),
  health boolean not null default false,
  status text not null default 'draft' check (status in ('draft', 'published', 'hidden')),
  content jsonb not null check (jsonb_typeof(content -> 'sides') = 'array'),
  created_by uuid references public.profiles (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  -- When an editor last posted a new hard truth (shown as "New hard truth · 2 days ago"); null until then.
  truth_updated_at timestamptz
);
alter table public.topics enable row level security;
drop policy if exists "Published topics are public" on public.topics;
create policy "Published topics are public" on public.topics
  for select using (status = 'published' or (select public.is_admin()));
drop policy if exists "Admins add topics" on public.topics;
create policy "Admins add topics" on public.topics
  for insert with check ((select public.is_admin()));
drop policy if exists "Admins edit topics" on public.topics;
create policy "Admins edit topics" on public.topics
  for update using ((select public.is_admin())) with check ((select public.is_admin()));
drop policy if exists "Admins delete topics" on public.topics;
create policy "Admins delete topics" on public.topics
  for delete using ((select public.is_admin()));

-- ------------------------------------------------------------------- answers

-- Which side of the topic the answer belongs to (index into content.sides).
alter table public.answers add column if not exists side smallint check (side between 0 and 11);
-- Hidden by an admin after a report.
alter table public.answers add column if not exists hidden boolean not null default false;
-- Mentions the hard truth's key idea (set by the trigger below from the topic's pattern).
alter table public.answers add column if not exists supports_truth boolean not null default false;
create index if not exists answers_user_idx on public.answers (user_id, created_at desc);

-- Answers can only be added to published topics.
drop policy if exists "People add their own answers" on public.answers;
create policy "People add their own answers" on public.answers
  for insert with check (
    (select auth.uid()) = user_id
    and exists (select 1 from public.topics t where t.slug = topic_slug and t.status = 'published')
  );

-- Hidden answers are only visible to their author and admins.
drop policy if exists "Answers are public" on public.answers;
drop policy if exists "Answers are public unless hidden" on public.answers;
create policy "Answers are public unless hidden" on public.answers
  for select using (not hidden or user_id = (select auth.uid()) or (select public.is_admin()));

-- Authors edit their words and side; only admins (through set_answer_hidden) hide answers.
revoke update on public.answers from anon, authenticated;
-- (topic_slug and user_id are included because an upsert re-sets them; the policies keep both your own.)
grant update (topic_slug, user_id, topic_title, viewpoint, explanation, source, role, side, updated_at) on public.answers to authenticated;

create or replace function public.answers_supports_truth()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  new.supports_truth := public.safe_match(
    new.viewpoint || ' ' || new.explanation,
    (select t.content -> 'key0' ->> 'match' from public.topics t where t.slug = new.topic_slug)
  );
  return new;
end;
$$;
drop trigger if exists answers_supports_truth on public.answers;
create trigger answers_supports_truth
  before insert or update of viewpoint, explanation, topic_slug on public.answers
  for each row execute function public.answers_supports_truth();

-- When a topic's key-word pattern changes, re-check its answers.
create or replace function public.topics_recheck_answers()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.content -> 'key0' ->> 'match' is distinct from old.content -> 'key0' ->> 'match' then
    update public.answers a
      set supports_truth = public.safe_match(a.viewpoint || ' ' || a.explanation, new.content -> 'key0' ->> 'match')
      where a.topic_slug = new.slug;
  end if;
  return new;
end;
$$;
drop trigger if exists topics_recheck_answers on public.topics;
create trigger topics_recheck_answers
  after update of content on public.topics
  for each row execute function public.topics_recheck_answers();

-- Recompute for answers that existed before this migration.
update public.answers a
  set supports_truth = public.safe_match(a.viewpoint || ' ' || a.explanation, t.content -> 'key0' ->> 'match')
  from public.topics t
  where t.slug = a.topic_slug;

-- Admins hide or show an answer.
create or replace function public.set_answer_hidden(p_answer_id bigint, p_hidden boolean)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not public.is_admin() then
    raise exception 'Only admins can hide answers' using errcode = '42501';
  end if;
  update public.answers set hidden = p_hidden where id = p_answer_id;
  update public.reports set resolved_at = now() where answer_id = p_answer_id and resolved_at is null;
end;
$$;

-- -------------------------------------------------------------------- agrees

-- No agreeing with your own answer.
drop policy if exists "People add their own agree" on public.agrees;
create policy "People add their own agree" on public.agrees
  for insert with check (
    (select auth.uid()) = user_id
    and not exists (select 1 from public.answers a where a.id = answer_id and a.user_id = (select auth.uid()))
  );

-- ------------------------------------------------------------- topic updates
-- A new hard truth (or other news) on a topic. Inserting one notifies everyone
-- who follows or answered the topic.
create table if not exists public.topic_updates (
  id bigint generated always as identity primary key,
  topic_slug text not null references public.topics (slug) on delete cascade on update cascade,
  kind text not null default 'hard_truth' check (kind in ('hard_truth', 'sides', 'note')),
  title text not null check (char_length(title) between 1 and 160),
  body text check (char_length(body) <= 1000),
  created_by uuid default auth.uid() references public.profiles (id) on delete set null,
  created_at timestamptz not null default now()
);
create index if not exists topic_updates_topic_idx on public.topic_updates (topic_slug, created_at desc);
alter table public.topic_updates enable row level security;
drop policy if exists "Updates on published topics are public" on public.topic_updates;
create policy "Updates on published topics are public" on public.topic_updates
  for select using (
    exists (select 1 from public.topics t where t.slug = topic_slug and t.status = 'published')
    or (select public.is_admin())
  );
drop policy if exists "Admins post updates" on public.topic_updates;
create policy "Admins post updates" on public.topic_updates
  for insert with check ((select public.is_admin()));
drop policy if exists "Admins remove updates" on public.topic_updates;
create policy "Admins remove updates" on public.topic_updates
  for delete using ((select public.is_admin()));

-- ------------------------------------------------------------- notifications
create table if not exists public.notifications (
  id bigint generated always as identity primary key,
  user_id uuid not null references public.profiles (id) on delete cascade,
  kind text not null check (kind in ('topic_update', 'agrees', 'request')),
  topic_slug text,
  answer_id bigint references public.answers (id) on delete cascade,
  update_id bigint references public.topic_updates (id) on delete cascade,
  -- topic_update: the update's title; agrees and request: the topic's title.
  title text not null,
  body text,
  -- agrees: how many people agreed since the person last read it.
  count integer not null default 1,
  created_at timestamptz not null default now(),
  read_at timestamptz
);
create index if not exists notifications_user_idx on public.notifications (user_id, created_at desc);
alter table public.notifications enable row level security;
drop policy if exists "Own notifications" on public.notifications;
create policy "Own notifications" on public.notifications
  for select using ((select auth.uid()) = user_id);
drop policy if exists "Mark own notifications read" on public.notifications;
create policy "Mark own notifications read" on public.notifications
  for update using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
drop policy if exists "Delete own notifications" on public.notifications;
create policy "Delete own notifications" on public.notifications
  for delete using ((select auth.uid()) = user_id);
-- Only the triggers below create notifications; people can only mark them read.
revoke insert, update on public.notifications from anon, authenticated;
grant update (read_at) on public.notifications to authenticated;

create or replace function public.notify_topic_update()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.notifications (user_id, kind, topic_slug, update_id, title, body)
  select u.user_id, 'topic_update', new.topic_slug, new.id, new.title, new.body
  from (
    select f.user_id from public.topic_follows f where f.topic_slug = new.topic_slug
    union
    select a.user_id from public.answers a where a.topic_slug = new.topic_slug
  ) u
  where u.user_id is distinct from new.created_by;

  if new.kind = 'hard_truth' then
    update public.topics set truth_updated_at = new.created_at where slug = new.topic_slug;
  end if;
  return new;
end;
$$;
drop trigger if exists notify_topic_update on public.topic_updates;
create trigger notify_topic_update
  after insert on public.topic_updates
  for each row execute function public.notify_topic_update();

-- "3 people agree with your answer": one unread notification per answer, counting up.
create or replace function public.notify_agree()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  owner uuid;
  slug text;
  topic_title text;
begin
  select a.user_id, a.topic_slug, a.topic_title into owner, slug, topic_title
  from public.answers a where a.id = new.answer_id;
  if owner is null or owner = new.user_id then
    return new;
  end if;
  update public.notifications n
    set count = n.count + 1, created_at = now()
    where n.user_id = owner and n.kind = 'agrees' and n.answer_id = new.answer_id and n.read_at is null;
  if not found then
    insert into public.notifications (user_id, kind, topic_slug, answer_id, title)
    values (owner, 'agrees', slug, new.answer_id, topic_title);
  end if;
  return new;
end;
$$;
drop trigger if exists notify_agree on public.agrees;
create trigger notify_agree
  after insert on public.agrees
  for each row execute function public.notify_agree();

-- ----------------------------------------------------------- topic requests
-- "Ask a question": a signed-in person asks for a topic; admins publish or decline it.
create table if not exists public.topic_requests (
  id bigint generated always as identity primary key,
  user_id uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  title text not null check (char_length(title) between 5 and 160),
  details text check (char_length(details) <= 1000),
  status text not null default 'new' check (status in ('new', 'published', 'declined')),
  topic_slug text references public.topics (slug) on delete set null on update cascade,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists topic_requests_status_idx on public.topic_requests (status, created_at desc);
alter table public.topic_requests enable row level security;
-- How many questions the signed-in person asked in the last day (a policy can't count its own table directly).
create or replace function public.my_requests_today()
returns integer
language sql
stable
security definer
set search_path = ''
as $$
  select count(*)::integer from public.topic_requests r
  where r.user_id = (select auth.uid()) and r.created_at > now() - interval '1 day';
$$;
-- At most 5 questions a day per person (spam).
drop policy if exists "People ask questions" on public.topic_requests;
create policy "People ask questions" on public.topic_requests
  for insert with check (
    (select auth.uid()) = user_id
    and status = 'new'
    and (select public.my_requests_today()) < 5
  );
drop policy if exists "Own requests and admins" on public.topic_requests;
create policy "Own requests and admins" on public.topic_requests
  for select using ((select auth.uid()) = user_id or (select public.is_admin()));
drop policy if exists "Admins handle requests" on public.topic_requests;
create policy "Admins handle requests" on public.topic_requests
  for update using ((select public.is_admin())) with check ((select public.is_admin()));

-- When a request is published as a topic: tell the person and follow the topic for them.
create or replace function public.notify_request_published()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.status = 'published' and new.topic_slug is not null
     and (old.status is distinct from 'published' or old.topic_slug is distinct from new.topic_slug) then
    insert into public.notifications (user_id, kind, topic_slug, title)
    select new.user_id, 'request', new.topic_slug, t.title from public.topics t where t.slug = new.topic_slug;
    insert into public.topic_follows (user_id, topic_slug) values (new.user_id, new.topic_slug)
      on conflict do nothing;
  end if;
  return new;
end;
$$;
drop trigger if exists notify_request_published on public.topic_requests;
create trigger notify_request_published
  after update on public.topic_requests
  for each row execute function public.notify_request_published();

-- ------------------------------------------------------------------ reports
create table if not exists public.reports (
  id bigint generated always as identity primary key,
  answer_id bigint not null references public.answers (id) on delete cascade,
  reporter uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  reason text not null check (char_length(reason) between 1 and 500),
  created_at timestamptz not null default now(),
  resolved_at timestamptz,
  unique (answer_id, reporter)
);
alter table public.reports enable row level security;
drop policy if exists "People report answers" on public.reports;
create policy "People report answers" on public.reports
  for insert with check ((select auth.uid()) = reporter);
drop policy if exists "Own reports and admins" on public.reports;
create policy "Own reports and admins" on public.reports
  for select using ((select auth.uid()) = reporter or (select public.is_admin()));
drop policy if exists "Admins resolve reports" on public.reports;
create policy "Admins resolve reports" on public.reports
  for update using ((select public.is_admin())) with check ((select public.is_admin()));

-- ------------------------------------------------------------ search history
-- Private to each person; only the latest 50 searches are kept.
create table if not exists public.search_history (
  id bigint generated always as identity primary key,
  user_id uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  query text not null check (char_length(query) between 1 and 200),
  topic_slug text,
  created_at timestamptz not null default now()
);
create index if not exists search_history_user_idx on public.search_history (user_id, created_at desc);
alter table public.search_history enable row level security;
drop policy if exists "Own search history" on public.search_history;
create policy "Own search history" on public.search_history
  for all using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);

create or replace function public.trim_search_history()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  delete from public.search_history h
  where h.user_id = new.user_id
    and h.id not in (
      select k.id from public.search_history k where k.user_id = new.user_id order by k.created_at desc, k.id desc limit 50
    );
  return new;
end;
$$;
drop trigger if exists trim_search_history on public.search_history;
create trigger trim_search_history
  after insert on public.search_history
  for each row execute function public.trim_search_history();

-- ------------------------------------------------------------ public numbers

-- Per published topic: answers, answers per side, how many support the hard truth, followers, activity.
create or replace function public.topic_stats()
returns table (
  slug text,
  answers integer,
  sides integer[],
  supports integer,
  followers integer,
  week_answers integer,
  last_answer_at timestamptz
)
language sql
stable
security definer
set search_path = ''
as $$
  select
    t.slug,
    count(a.id)::integer,
    array(
      select count(b.id)::integer
      from generate_series(0, greatest(jsonb_array_length(t.content -> 'sides') - 1, 0)) s(i)
      left join public.answers b on b.topic_slug = t.slug and b.side = s.i and not b.hidden
      group by s.i
      order by s.i
    ),
    (count(a.id) filter (where a.supports_truth))::integer,
    (select count(*) from public.topic_follows f where f.topic_slug = t.slug)::integer,
    (count(a.id) filter (where a.created_at > now() - interval '7 days'))::integer,
    max(a.created_at)
  from public.topics t
  left join public.answers a on a.topic_slug = t.slug and not a.hidden
  where t.status = 'published'
  group by t.slug, t.content;
$$;

-- A topic's visible answers with the writer's public name and the agree count.
create or replace function public.topic_answers(p_slug text)
returns table (
  id bigint,
  user_id uuid,
  name text,
  role text,
  side smallint,
  viewpoint text,
  explanation text,
  source text,
  supports_truth boolean,
  agrees integer,
  created_at timestamptz
)
language sql
stable
security definer
set search_path = ''
as $$
  select a.id, a.user_id, p.display_name, coalesce(nullif(a.role, ''), p.role), a.side, a.viewpoint, a.explanation,
    a.source, a.supports_truth, (select count(*) from public.agrees g where g.answer_id = a.id)::integer, a.created_at
  from public.answers a
  join public.profiles p on p.id = a.user_id
  join public.topics t on t.slug = a.topic_slug and t.status = 'published'
  where a.topic_slug = p_slug and not a.hidden
  order by a.created_at desc;
$$;

-- One person's visible answers, newest first (profile pages).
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
  where a.user_id = p_user and not a.hidden
  order by a.created_at desc;
$$;

-- How one person helped find the common truth (public, like a profile's karma).
create or replace function public.contribution(p_user uuid)
returns table (
  answers integer,
  topics integer,
  agrees_received integer,
  supports integer,
  early integer
)
language sql
stable
security definer
set search_path = ''
as $$
  select
    count(a.id)::integer,
    count(distinct a.topic_slug)::integer,
    coalesce(sum((select count(*) from public.agrees g where g.answer_id = a.id)), 0)::integer,
    (count(a.id) filter (where a.supports_truth))::integer,
    -- Among the first 50 answers on a topic.
    (count(a.id) filter (where (
      select count(*) from public.answers b
      where b.topic_slug = a.topic_slug and not b.hidden and b.created_at < a.created_at
    ) < 50))::integer
  from public.answers a
  where a.user_id = p_user and not a.hidden;
$$;

-- When an admin reorders or removes a topic's sides: p_map[old side + 1] is the
-- new side (null when removed; the site then shows the answer on the closest side).
create or replace function public.remap_answer_sides(p_slug text, p_map smallint[])
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not public.is_admin() then
    raise exception 'Only admins can change sides' using errcode = '42501';
  end if;
  update public.answers set side = p_map[side + 1] where topic_slug = p_slug and side is not null;
end;
$$;

-- Only admins may call the admin functions.
revoke execute on function public.set_answer_hidden(bigint, boolean) from public, anon;
grant execute on function public.set_answer_hidden(bigint, boolean) to authenticated;
revoke execute on function public.remap_answer_sides(text, smallint[]) from public, anon;
grant execute on function public.remap_answer_sides(text, smallint[]) to authenticated;

commit;
