-- Sunward: "In short", one AI summary of a whole topic, next to the sides' own.
-- Run in Supabase after 20261024000000_demo.sql:
--   Dashboard → SQL Editor → paste supabase/editor/in_short.sql → Run.
-- One transaction; safe to run again; keeps existing data.
--
-- The whole-topic summary is stored in side_summaries as side -1, so it is
-- read, written (editors only) and removed exactly like a side's summary.

begin;

alter table public.side_summaries drop constraint if exists side_summaries_side_check;
alter table public.side_summaries add constraint side_summaries_side_check check (side between -1 and 11);

commit;
