-- Profile photos: a public "avatars" storage bucket where each person can
-- only add, replace or delete files in their own folder (named after their
-- user id), and profiles.avatar_path pointing at their current photo.
-- Safe to run again.
begin;

alter table public.profiles add column if not exists avatar_path text;
alter table public.profiles drop constraint if exists profiles_avatar_path_own;
alter table public.profiles add constraint profiles_avatar_path_own
  check (avatar_path is null or avatar_path ~ ('^' || id::text || '/[0-9]{10,16}[.](webp|jpg)$'));
grant update (avatar_path) on public.profiles to authenticated;

-- Public so photos load with a plain link; at most 512 KB, WebP or JPEG (the site resizes to 320 px before uploading).
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('avatars', 'avatars', true, 524288, array['image/webp', 'image/jpeg'])
on conflict (id) do update set public = true, file_size_limit = excluded.file_size_limit, allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists "avatars: read own folder" on storage.objects;
create policy "avatars: read own folder" on storage.objects for select to authenticated
  using (bucket_id = 'avatars' and (storage.foldername(name))[1] = (select auth.uid())::text);
drop policy if exists "avatars: add to own folder" on storage.objects;
create policy "avatars: add to own folder" on storage.objects for insert to authenticated
  with check (bucket_id = 'avatars' and (storage.foldername(name))[1] = (select auth.uid())::text);
drop policy if exists "avatars: replace in own folder" on storage.objects;
create policy "avatars: replace in own folder" on storage.objects for update to authenticated
  using (bucket_id = 'avatars' and (storage.foldername(name))[1] = (select auth.uid())::text);
drop policy if exists "avatars: delete from own folder" on storage.objects;
create policy "avatars: delete from own folder" on storage.objects for delete to authenticated
  using (bucket_id = 'avatars' and (storage.foldername(name))[1] = (select auth.uid())::text);

commit;
