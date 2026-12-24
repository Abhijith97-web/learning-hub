-- Removes file policies. Buckets and files are kept on purpose:
-- Supabase blocks deleting them with SQL; empty and delete them in the dashboard if needed.
begin;
drop policy if exists lh_own_files on storage.objects;
drop policy if exists lh_public_portfolio on storage.objects;
drop policy if exists lh_lesson_read on storage.objects;
drop policy if exists lh_lesson_write on storage.objects;
commit;
