-- Removes policies and grants. RLS stays ON, so the tables are locked, not exposed.
begin;
do $$
declare p record;
begin
  for p in select policyname, tablename from pg_policies where schemaname = 'public' and tablename in
   ('profiles','user_roles','audit_log','providers','course_categories','courses','skills',
    'course_skills','course_modules','lessons','assessments','assessment_questions',
    'assessment_answer_keys','enrolments','study_schedules','study_logs','lesson_progress',
    'assessment_attempts','user_notes','user_bookmarks','certificates','portfolio_items',
    'portfolio_files','user_skills')
  loop
    execute format('drop policy %I on public.%I', p.policyname, p.tablename);
    execute format('revoke all on public.%I from anon, authenticated', p.tablename);
  end loop;
end $$;
drop function if exists private.owner_is_active(uuid);
commit;
