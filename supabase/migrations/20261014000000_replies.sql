-- Sunward: replies on answers, and the signed-in home feed.
-- Run in Supabase after 20261013000000_real_data.sql:
--   Dashboard → SQL Editor → paste this whole file → Run (with nothing selected).
-- One transaction; safe to run again; keeps existing data.
--
-- Adds:
--   * replies under each answer (one level; a reply can name the reply it answers)
--   * notifications when someone replies to your answer or to your reply
--   * reporting and hiding replies
--   * my_feed(): what's new on the topics you follow or answered

begin;

-- ------------------------------------------------------------------ replies
create table if not exists public.replies (
  id bigint generated always as identity primary key,
  answer_id bigint not null references public.answers (id) on delete cascade,
  user_id uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  -- The reply this one answers ("@Ben ..."), if any. Shown in the same list.
  parent_id bigint references public.replies (id) on delete set null,
  body text not null check (char_length(btrim(body)) between 1 and 1000),
  hidden boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists replies_answer_idx on public.replies (answer_id, created_at);
create index if not exists replies_user_idx on public.replies (user_id, created_at desc);
alter table public.replies enable row level security;

-- How many replies the signed-in person wrote in the last day (spam limit: 30).
create or replace function public.my_replies_today()
returns integer
language sql
stable
security definer
set search_path = ''
as $$
  select count(*)::integer from public.replies r
  where r.user_id = (select auth.uid()) and r.created_at > now() - interval '1 day';
$$;

drop policy if exists "Replies are public unless hidden" on public.replies;
create policy "Replies are public unless hidden" on public.replies
  for select using (not hidden or user_id = (select auth.uid()) or (select public.is_admin()));
drop policy if exists "People reply" on public.replies;
create policy "People reply" on public.replies
  for insert with check (
    (select auth.uid()) = user_id
    and not hidden
    and exists (
      select 1 from public.answers a join public.topics t on t.slug = a.topic_slug
      where a.id = answer_id and not a.hidden and t.status = 'published'
    )
    and (select public.my_replies_today()) < 30
  );
drop policy if exists "People edit their replies" on public.replies;
create policy "People edit their replies" on public.replies
  for update using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
drop policy if exists "People delete their replies" on public.replies;
create policy "People delete their replies" on public.replies
  for delete using ((select auth.uid()) = user_id or (select public.is_admin()));
-- Writers may only change the text; hiding goes through set_reply_hidden.
revoke update on public.replies from anon, authenticated;
grant update (body, updated_at) on public.replies to authenticated;

-- ------------------------------------------------------------ notifications
alter table public.notifications add column if not exists reply_id bigint references public.replies (id) on delete cascade;
-- Who did it ("Ben replied to your answer").
alter table public.notifications add column if not exists actor_name text;
alter table public.notifications drop constraint if exists notifications_kind_check;
alter table public.notifications add constraint notifications_kind_check
  check (kind in ('topic_update', 'agrees', 'request', 'reply', 'reply_to_you'));

create or replace function public.notify_reply()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  answer_owner uuid;
  slug text;
  title text;
  parent_owner uuid;
  who text;
begin
  select a.user_id, a.topic_slug, a.topic_title into answer_owner, slug, title
  from public.answers a where a.id = new.answer_id;
  select p.display_name into who from public.profiles p where p.id = new.user_id;
  if answer_owner is not null and answer_owner <> new.user_id then
    insert into public.notifications (user_id, kind, topic_slug, answer_id, reply_id, title, body, actor_name)
    values (answer_owner, 'reply', slug, new.answer_id, new.id, title, left(new.body, 160), who);
  end if;
  if new.parent_id is not null then
    select r.user_id into parent_owner from public.replies r where r.id = new.parent_id;
    if parent_owner is not null and parent_owner <> new.user_id and parent_owner is distinct from answer_owner then
      insert into public.notifications (user_id, kind, topic_slug, answer_id, reply_id, title, body, actor_name)
      values (parent_owner, 'reply_to_you', slug, new.answer_id, new.id, title, left(new.body, 160), who);
    end if;
  end if;
  return new;
end;
$$;
drop trigger if exists notify_reply on public.replies;
create trigger notify_reply
  after insert on public.replies
  for each row execute function public.notify_reply();

-- ------------------------------------------------------------------ reports
-- A report is about an answer, or (with reply_id) about one reply under it.
alter table public.reports add column if not exists reply_id bigint references public.replies (id) on delete cascade;
alter table public.reports drop constraint if exists reports_answer_id_reporter_key;
create unique index if not exists reports_answer_once on public.reports (answer_id, reporter) where reply_id is null;
create unique index if not exists reports_reply_once on public.reports (reply_id, reporter) where reply_id is not null;

-- A reply report always points at the reply's own answer.
create or replace function public.reports_fill_answer()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.reply_id is not null then
    select r.answer_id into new.answer_id from public.replies r where r.id = new.reply_id;
  end if;
  return new;
end;
$$;
drop trigger if exists reports_fill_answer on public.reports;
create trigger reports_fill_answer
  before insert on public.reports
  for each row execute function public.reports_fill_answer();

-- Hiding an answer resolves the reports about the answer itself (not about its replies).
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
  update public.reports set resolved_at = now() where answer_id = p_answer_id and reply_id is null and resolved_at is null;
end;
$$;

create or replace function public.set_reply_hidden(p_reply_id bigint, p_hidden boolean)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not public.is_admin() then
    raise exception 'Only admins can hide replies' using errcode = '42501';
  end if;
  update public.replies set hidden = p_hidden where id = p_reply_id;
  update public.reports set resolved_at = now() where reply_id = p_reply_id and resolved_at is null;
end;
$$;
revoke execute on function public.set_reply_hidden(bigint, boolean) from public, anon;
grant execute on function public.set_reply_hidden(bigint, boolean) to authenticated;

-- --------------------------------------------------------- public reads
-- Answers now carry their number of visible replies (the return type changed, so drop first).
drop function if exists public.topic_answers(text);
create function public.topic_answers(p_slug text)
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
  replies integer,
  created_at timestamptz
)
language sql
stable
security definer
set search_path = ''
as $$
  select a.id, a.user_id, p.display_name, coalesce(nullif(a.role, ''), p.role), a.side, a.viewpoint, a.explanation,
    a.source, a.supports_truth,
    (select count(*) from public.agrees g where g.answer_id = a.id)::integer,
    (select count(*) from public.replies r where r.answer_id = a.id and not r.hidden)::integer,
    a.created_at
  from public.answers a
  join public.profiles p on p.id = a.user_id
  join public.topics t on t.slug = a.topic_slug and t.status = 'published'
  where a.topic_slug = p_slug and not a.hidden
  order by a.created_at desc;
$$;

-- An answer's visible replies, oldest first, with names.
create or replace function public.answer_replies(p_answer bigint)
returns table (
  id bigint,
  answer_id bigint,
  user_id uuid,
  name text,
  role text,
  parent_id bigint,
  parent_name text,
  body text,
  created_at timestamptz,
  updated_at timestamptz
)
language sql
stable
security definer
set search_path = ''
as $$
  select r.id, r.answer_id, r.user_id, p.display_name, p.role, r.parent_id, pp.display_name, r.body, r.created_at, r.updated_at
  from public.replies r
  join public.profiles p on p.id = r.user_id
  join public.answers a on a.id = r.answer_id and not a.hidden
  left join public.replies pr on pr.id = r.parent_id
  left join public.profiles pp on pp.id = pr.user_id
  where r.answer_id = p_answer and not r.hidden
  order by r.created_at, r.id;
$$;

-- --------------------------------------------------------- the "For you" feed
-- New hard truths and new answers on the topics you follow or answered, and
-- replies to you. Only ever about the signed-in person.
create or replace function public.my_feed(p_limit integer default 30)
returns table (
  kind text,
  topic_slug text,
  topic_title text,
  actor_id uuid,
  actor_name text,
  text text,
  answer_id bigint,
  created_at timestamptz
)
language sql
stable
security definer
set search_path = ''
as $$
  with me as (select auth.uid() as id),
  mine as (
    select f.topic_slug from public.topic_follows f cross join me where f.user_id = me.id
    union
    select a.topic_slug from public.answers a cross join me where a.user_id = me.id
  ),
  items as (
    select 'hard_truth'::text, u.topic_slug, t.title, null::uuid, null::text, coalesce(u.body, u.title), null::bigint, u.created_at
    from public.topic_updates u
    join public.topics t on t.slug = u.topic_slug and t.status = 'published'
    where u.kind = 'hard_truth' and u.topic_slug in (select topic_slug from mine)
    union all
    select 'answer', a.topic_slug, t.title, a.user_id, p.display_name, a.viewpoint, a.id, a.created_at
    from public.answers a
    join public.topics t on t.slug = a.topic_slug and t.status = 'published'
    join public.profiles p on p.id = a.user_id
    cross join me
    where a.topic_slug in (select topic_slug from mine) and not a.hidden and a.user_id <> me.id
      and a.created_at > now() - interval '60 days'
    union all
    select 'reply', a.topic_slug, t.title, r.user_id, p.display_name, r.body, a.id, r.created_at
    from public.replies r
    join public.answers a on a.id = r.answer_id and not a.hidden
    join public.topics t on t.slug = a.topic_slug and t.status = 'published'
    join public.profiles p on p.id = r.user_id
    cross join me
    left join public.replies pr on pr.id = r.parent_id
    where not r.hidden and r.user_id <> me.id and (a.user_id = me.id or pr.user_id = me.id)
  )
  select * from items order by 8 desc limit least(greatest(p_limit, 1), 100);
$$;
revoke execute on function public.my_feed(integer) from public, anon;
grant execute on function public.my_feed(integer) to authenticated;

commit;
