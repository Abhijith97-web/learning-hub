-- DESTRUCTIVE: deletes all platform data. Export first (see docs/PHASE1_SETUP.md).
begin;
drop table if exists public.user_skills, public.portfolio_files, public.portfolio_items,
  public.certificates, public.user_bookmarks, public.user_notes, public.assessment_attempts,
  public.lesson_progress, public.study_logs, public.study_schedules, public.enrolments,
  public.assessment_answer_keys, public.assessment_questions, public.assessments, public.lessons,
  public.course_modules, public.course_skills, public.skills, public.courses,
  public.course_categories, public.providers, public.audit_log, public.user_roles, public.profiles;
commit;
