-- OPTIONAL. Adds one practice course, enrolment and three study sessions to YOUR account
-- so the dashboard has something to show. Remove it with phase3_sample_remove.sql.
-- Replace the email, then run once in the SQL editor.
do $$
declare uid uuid; pid uuid; cid uuid; eid uuid; today date;
begin
  select id into uid from auth.users where email = 'YOUR-EMAIL@example.com';
  if uid is null then raise exception 'No account with that email'; end if;
  select id into pid from public.providers where slug = 'bacnet-institute';
  if pid is null then raise exception 'Run supabase/seed/001_providers_categories.sql first'; end if;
  select (now() at time zone timezone)::date into today from public.profiles where id = uid;
  insert into public.courses (provider_id, title, slug, status, is_hosted)
  values (pid, 'SAMPLE - dashboard test course', 'sample-dashboard-test', 'published', true)
  returning id into cid;
  insert into public.enrolments (user_id, course_id, status, start_date, target_date, progress)
  values (uid, cid, 'in_progress', today - 3, today + 10, 40) returning id into eid;
  insert into public.study_logs (user_id, enrolment_id, studied_on, minutes, topics) values
    (uid, eid, today - 3, 45, 'Sample session 1'),
    (uid, eid, today - 1, 60, 'Sample session 2'),
    (uid, eid, today,     30, 'Sample session 3');
end $$;
