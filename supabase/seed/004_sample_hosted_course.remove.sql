-- Deletes the sample course AND everyone's progress, quiz attempts, notes and study sessions for it.
begin;
delete from public.enrolments where course_id = 'c8000000-0000-4000-8000-000000000001';
delete from public.courses where id = 'c8000000-0000-4000-8000-000000000001';
delete from public.providers where slug = 'learning-hub';
commit;
