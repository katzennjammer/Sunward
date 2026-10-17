begin;

alter table public.side_summaries drop constraint if exists side_summaries_side_check;
alter table public.side_summaries add constraint side_summaries_side_check check (side between -1 and 11);

commit;
