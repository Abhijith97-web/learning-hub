-- Phase 1.5: private buckets and file policies. Paths: <user_id>/<file>, lesson files <course_id>/<file>
begin;
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types) values
  ('certificates','certificates',false,2097152,array['application/pdf','image/jpeg','image/png','image/webp']),
  ('portfolio','portfolio',false,2097152,array['application/pdf','image/jpeg','image/png','image/webp']),
  ('avatars','avatars',false,2097152,array['image/jpeg','image/png','image/webp']),
  ('lesson-files','lesson-files',false,2097152,array['application/pdf','image/jpeg','image/png','image/webp'])
on conflict (id) do update set public = excluded.public,
  file_size_limit = excluded.file_size_limit, allowed_mime_types = excluded.allowed_mime_types;

create policy lh_own_files on storage.objects for all to authenticated
  using (bucket_id in ('certificates','portfolio','avatars')
         and (storage.foldername(name))[1] = auth.uid()::text and private.is_active())
  with check (bucket_id in ('certificates','portfolio','avatars')
         and (storage.foldername(name))[1] = auth.uid()::text and private.is_active());

create policy lh_public_portfolio on storage.objects for select to anon, authenticated
  using (bucket_id = 'portfolio' and exists (
    select 1 from public.portfolio_files f join public.portfolio_items i on i.id = f.item_id
    where f.file_path = storage.objects.name and i.visibility = 'public'
      and private.owner_is_active(i.user_id)));

create policy lh_lesson_read on storage.objects for select to authenticated
  using (bucket_id = 'lesson-files' and exists (select 1 from public.courses c
    where c.id::text = (storage.foldername(storage.objects.name))[1] and private.can_study_course(c.id)));

create policy lh_lesson_write on storage.objects for all to authenticated
  using (bucket_id = 'lesson-files' and exists (select 1 from public.courses c
    where c.id::text = (storage.foldername(storage.objects.name))[1] and private.can_edit_course(c.id)))
  with check (bucket_id = 'lesson-files' and exists (select 1 from public.courses c
    where c.id::text = (storage.foldername(storage.objects.name))[1] and private.can_edit_course(c.id)));
commit;
