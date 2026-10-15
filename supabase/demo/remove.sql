begin;
delete from auth.users where id in (select id from public.profiles where is_demo);
commit;
