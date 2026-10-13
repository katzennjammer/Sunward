-- Sunward: how a hard truth earns (and loses) its name, voting on it, and countries.
-- Run in Supabase after 20261014000000_replies.sql:
--   Dashboard → SQL Editor → paste this whole file → Run (with nothing selected).
-- One transaction; safe to run again; keeps existing data.
--
-- The rules (change them in truth_status_for below):
--   * fewer than 30 people have a say ............ "draft"   (too few to call)
--   * 90% or more of them back it ................. "hard_truth"
--   * 50% to 89% ................................... "popular" (popular belief)
--   * under 50% .................................... "disputed"
-- "Having a say" = one voice per person: their answer (does it back the hard
-- truth?) or, if they press I agree / I disagree on the hard truth, that vote.
-- Every change of status is logged with its date, so a hard truth can show how
-- long it has held ("Hard truth for 1 year, never downgraded").

begin;

-- ------------------------------------------------------------------ countries
-- ISO 3166 two-letter codes ("HK", "PH"); optional, shown next to answers.
alter table public.profiles add column if not exists country text check (country ~ '^[A-Z]{2}$');
alter table public.answers add column if not exists country text check (country ~ '^[A-Z]{2}$');
grant update (country) on public.profiles to authenticated;
grant update (country) on public.answers to authenticated;

-- ------------------------------------------------------------- truth votes
-- I agree / I disagree on a topic's hard truth. Disagreeing needs a reason.
create table if not exists public.truth_votes (
  topic_slug text not null references public.topics (slug) on delete cascade on update cascade,
  user_id uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  agree boolean not null,
  reason text check (char_length(btrim(reason)) <= 500),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  primary key (topic_slug, user_id),
  constraint truth_votes_reason_needed check (agree or char_length(btrim(coalesce(reason, ''))) >= 10)
);
alter table public.truth_votes enable row level security;

-- Against vote spam: accounts must be at least an hour old, and at most 50 votes a day.
create or replace function public.can_vote_today()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (select 1 from auth.users u where u.id = (select auth.uid()) and u.created_at < now() - interval '1 hour')
    and (select count(*) from public.truth_votes v where v.user_id = (select auth.uid()) and v.updated_at > now() - interval '1 day') < 50;
$$;

drop policy if exists "Own truth votes" on public.truth_votes;
create policy "Own truth votes" on public.truth_votes
  for select using ((select auth.uid()) = user_id or (select public.is_admin()));
drop policy if exists "People vote on hard truths" on public.truth_votes;
create policy "People vote on hard truths" on public.truth_votes
  for insert with check (
    (select auth.uid()) = user_id
    and exists (select 1 from public.topics t where t.slug = topic_slug and t.status = 'published')
    and (select public.can_vote_today())
  );
drop policy if exists "People change their vote" on public.truth_votes;
create policy "People change their vote" on public.truth_votes
  for update using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id and (select public.can_vote_today()));
drop policy if exists "People take back their vote" on public.truth_votes;
create policy "People take back their vote" on public.truth_votes
  for delete using ((select auth.uid()) = user_id);
revoke update on public.truth_votes from anon, authenticated;
grant update (agree, reason, updated_at) on public.truth_votes to authenticated;

-- ------------------------------------------------------------ status of a hard truth
alter table public.topics add column if not exists truth_status text not null default 'draft'
  check (truth_status in ('draft', 'hard_truth', 'popular', 'disputed'));
alter table public.topics add column if not exists truth_status_since timestamptz not null default now();

create table if not exists public.truth_status_log (
  id bigint generated always as identity primary key,
  topic_slug text not null references public.topics (slug) on delete cascade on update cascade,
  status text not null,
  people integer not null,
  backing integer not null,
  created_at timestamptz not null default now()
);
create index if not exists truth_status_log_topic_idx on public.truth_status_log (topic_slug, created_at desc);
alter table public.truth_status_log enable row level security;
drop policy if exists "Status history is public" on public.truth_status_log;
create policy "Status history is public" on public.truth_status_log for select using (true);

-- The thresholds, in one place.
create or replace function public.truth_status_for(people integer, backing integer)
returns text
language sql
immutable
set search_path = ''
as $$
  select case
    when people < 30 then 'draft'
    when backing::numeric / people >= 0.9 then 'hard_truth'
    when backing::numeric / people >= 0.5 then 'popular'
    else 'disputed'
  end;
$$;

-- One voice per person: a vote on the hard truth wins over what their answer says.
create or replace function public.truth_numbers(p_slug text, out people integer, out backing integer, out disagree integer)
language sql
stable
security definer
set search_path = ''
as $$
  with voices as (
    select coalesce(v.agree, a.supports_truth) as backs, coalesce(not v.agree, false) as said_no
    from public.answers a
    left join public.truth_votes v on v.topic_slug = a.topic_slug and v.user_id = a.user_id
    where a.topic_slug = p_slug and not a.hidden
    union all
    select v.agree, not v.agree
    from public.truth_votes v
    where v.topic_slug = p_slug
      and not exists (select 1 from public.answers a where a.topic_slug = p_slug and a.user_id = v.user_id and not a.hidden)
  )
  select count(*)::integer, (count(*) filter (where backs))::integer, (count(*) filter (where said_no))::integer from voices;
$$;

-- Re-check a topic's status; log and tell followers when it becomes, or stops being, a hard truth.
create or replace function public.recompute_truth(p_slug text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  n record;
  next_status text;
  current_status text;
  label text;
begin
  select * into n from public.truth_numbers(p_slug);
  next_status := public.truth_status_for(n.people, n.backing);
  select t.truth_status into current_status from public.topics t where t.slug = p_slug;
  if not found or current_status = next_status then
    return;
  end if;
  update public.topics set truth_status = next_status, truth_status_since = now() where slug = p_slug;
  insert into public.truth_status_log (topic_slug, status, people, backing) values (p_slug, next_status, n.people, n.backing);
  if next_status = 'hard_truth' or current_status = 'hard_truth' then
    label := case next_status when 'hard_truth' then 'Now a hard truth' when 'popular' then 'Now a popular belief, no longer a hard truth'
      when 'disputed' then 'Now disputed, no longer a hard truth' else 'Back to a draft' end;
    insert into public.notifications (user_id, kind, topic_slug, title, body)
    select f.user_id, 'truth_status', p_slug, t.title,
      label || ': ' || round(100.0 * n.backing / greatest(n.people, 1)) || '% of ' || n.people || ' people back it.'
    from public.topic_follows f join public.topics t on t.slug = f.topic_slug
    where f.topic_slug = p_slug;
  end if;
end;
$$;
revoke execute on function public.recompute_truth(text) from public, anon, authenticated;

create or replace function public.answers_recompute_truth()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if tg_op <> 'INSERT' then perform public.recompute_truth(old.topic_slug); end if;
  if tg_op <> 'DELETE' and (tg_op = 'INSERT' or new.topic_slug is distinct from old.topic_slug or new.supports_truth is distinct from old.supports_truth or new.hidden is distinct from old.hidden) then
    perform public.recompute_truth(new.topic_slug);
  end if;
  return null;
end;
$$;
drop trigger if exists answers_recompute_truth on public.answers;
create trigger answers_recompute_truth
  after insert or update or delete on public.answers
  for each row execute function public.answers_recompute_truth();

create or replace function public.votes_recompute_truth()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform public.recompute_truth(coalesce(new.topic_slug, old.topic_slug));
  return null;
end;
$$;
drop trigger if exists votes_recompute_truth on public.truth_votes;
create trigger votes_recompute_truth
  after insert or update or delete on public.truth_votes
  for each row execute function public.votes_recompute_truth();

-- A new hard truth (posted by an editor) starts fresh: old votes were about the old wording.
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
    delete from public.truth_votes where topic_slug = new.topic_slug;
    perform public.recompute_truth(new.topic_slug);
  end if;
  return new;
end;
$$;

alter table public.notifications drop constraint if exists notifications_kind_check;
alter table public.notifications add constraint notifications_kind_check
  check (kind in ('topic_update', 'agrees', 'request', 'reply', 'reply_to_you', 'truth_status'));

-- --------------------------------------------------------------- public reads
-- Per published topic, now with the hard truth's standing.
drop function if exists public.topic_stats();
create function public.topic_stats()
returns table (
  slug text,
  answers integer,
  sides integer[],
  supports integer,
  followers integer,
  week_answers integer,
  last_answer_at timestamptz,
  people integer,
  backing integer,
  disagree integer,
  truth_status text,
  truth_status_since timestamptz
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
    max(a.created_at),
    n.people,
    n.backing,
    n.disagree,
    t.truth_status,
    t.truth_status_since
  from public.topics t
  cross join lateral public.truth_numbers(t.slug) n
  left join public.answers a on a.topic_slug = t.slug and not a.hidden
  where t.status = 'published'
  group by t.slug, t.content, n.people, n.backing, n.disagree, t.truth_status, t.truth_status_since;
$$;

-- One topic's standing, plus how long it has held it.
create or replace function public.topic_truth(p_slug text)
returns table (people integer, backing integer, disagree integer, truth_status text, truth_status_since timestamptz)
language sql
stable
security definer
set search_path = ''
as $$
  select n.people, n.backing, n.disagree, t.truth_status, t.truth_status_since
  from public.topics t cross join lateral public.truth_numbers(t.slug) n
  where t.slug = p_slug and t.status = 'published';
$$;

-- Why people disagree (public, with first names), newest first.
create or replace function public.truth_disagreements(p_slug text)
returns table (user_id uuid, name text, role text, country text, reason text, created_at timestamptz)
language sql
stable
security definer
set search_path = ''
as $$
  select v.user_id, p.display_name, p.role, p.country, v.reason, v.updated_at
  from public.truth_votes v
  join public.profiles p on p.id = v.user_id
  join public.topics t on t.slug = v.topic_slug and t.status = 'published'
  where v.topic_slug = p_slug and not v.agree
  order by v.updated_at desc
  limit 50;
$$;

-- Answers now carry the writer's country.
drop function if exists public.topic_answers(text);
create function public.topic_answers(p_slug text)
returns table (
  id bigint,
  user_id uuid,
  name text,
  role text,
  country text,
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
  select a.id, a.user_id, p.display_name, coalesce(nullif(a.role, ''), p.role), coalesce(a.country, p.country), a.side,
    a.viewpoint, a.explanation, a.source, a.supports_truth,
    (select count(*) from public.agrees g where g.answer_id = a.id)::integer,
    (select count(*) from public.replies r where r.answer_id = a.id and not r.hidden)::integer,
    a.created_at
  from public.answers a
  join public.profiles p on p.id = a.user_id
  join public.topics t on t.slug = a.topic_slug and t.status = 'published'
  where a.topic_slug = p_slug and not a.hidden
  order by a.created_at desc;
$$;

-- Editors only: where answers come from.
create or replace function public.country_stats()
returns table (country text, answers integer, people integer)
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if not public.is_admin() then
    raise exception 'Only admins can see country numbers' using errcode = '42501';
  end if;
  return query
    select coalesce(coalesce(a.country, p.country), '??'), count(*)::integer, count(distinct a.user_id)::integer
    from public.answers a join public.profiles p on p.id = a.user_id
    where not a.hidden
    group by 1
    order by 2 desc;
end;
$$;
revoke execute on function public.country_stats() from public, anon;
grant execute on function public.country_stats() to authenticated;

-- Work out every topic's standing now (and log it once).
do $$
declare s record;
begin
  for s in select slug from public.topics loop
    perform public.recompute_truth(s.slug);
  end loop;
end $$;

commit;
