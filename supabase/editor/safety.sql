begin;

revoke execute on function public.is_blocked(uuid, uuid) from public, anon, authenticated;

create or replace function public.message_is_reported(p_message bigint)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select public.is_admin() and exists (select 1 from public.message_reports r where r.message_id = p_message);
$$;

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
  join public.topics t on t.slug = a.topic_slug and t.status = 'published'
  where a.user_id = p_user and not a.hidden
  order by a.created_at desc;
$$;

create or replace function public.delete_my_account()
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  me uuid := auth.uid();
begin
  if me is null then
    raise exception 'Sign in first' using errcode = '42501';
  end if;
  delete from public.notifications n using public.replies r where n.reply_id = r.id and r.user_id = me;
  delete from auth.users u where u.id = me;
end;
$$;
revoke execute on function public.delete_my_account() from public, anon;
grant execute on function public.delete_my_account() to authenticated;

commit;
