-- Removes only the sample course, its enrolment and its study sessions.
begin;
delete from public.enrolments where course_id in
  (select id from public.courses where slug = 'sample-dashboard-test');
delete from public.courses where slug = 'sample-dashboard-test';
commit;
