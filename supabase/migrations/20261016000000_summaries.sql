-- Sunward: AI summaries of what the people on each side said.
-- Run in Supabase after 20261015000000_truth.sql:
--   Dashboard → SQL Editor → paste this whole file → Run (with nothing selected).
-- One transaction; safe to run again; keeps existing data.
--
-- An editor presses "Write AI summaries" in /admin; the site asks the AI
-- service (AI_API_KEY on Vercel) to summarise each side's answers, the editor
-- checks and edits them, then saves them here. Everyone can read them; they
-- are always labelled as AI summaries, with how many answers they cover.

begin;

create table if not exists public.side_summaries (
  topic_slug text not null references public.topics (slug) on delete cascade on update cascade,
  side smallint not null check (side between 0 and 11),
  summary text not null check (char_length(btrim(summary)) between 1 and 600),
  -- How many answers the summary was written from.
  answers_used integer not null default 0,
  model text,
  created_by uuid default auth.uid() references public.profiles (id) on delete set null,
  updated_at timestamptz not null default now(),
  primary key (topic_slug, side)
);
alter table public.side_summaries enable row level security;

drop policy if exists "Summaries of published topics are public" on public.side_summaries;
create policy "Summaries of published topics are public" on public.side_summaries
  for select using (
    exists (select 1 from public.topics t where t.slug = topic_slug and t.status = 'published')
    or (select public.is_admin())
  );
drop policy if exists "Admins write summaries" on public.side_summaries;
create policy "Admins write summaries" on public.side_summaries
  for insert with check ((select public.is_admin()));
drop policy if exists "Admins edit summaries" on public.side_summaries;
create policy "Admins edit summaries" on public.side_summaries
  for update using ((select public.is_admin())) with check ((select public.is_admin()));
drop policy if exists "Admins remove summaries" on public.side_summaries;
create policy "Admins remove summaries" on public.side_summaries
  for delete using ((select public.is_admin()));

commit;
