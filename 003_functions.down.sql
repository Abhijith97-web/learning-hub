begin;
drop view if exists public.dashboard_summary, public.enrolment_study_totals;
drop trigger if exists on_auth_user_created on auth.users;
drop trigger if exists guard_course on public.courses;
drop trigger if exists course_search on public.courses;
drop trigger if exists enrolment_rules on public.enrolments;
drop trigger if exists audit_roles on public.user_roles;
drop trigger if exists audit_course_status on public.courses;
drop trigger if exists audit_active on public.profiles;
drop function if exists public.grant_role(uuid,text), public.revoke_role(uuid,text),
  public.set_user_active(uuid,boolean), public.admin_stats(), public.submit_assessment(uuid,jsonb),
  public.public_profile(uuid), public.current_streak();
drop function if exists private.handle_new_user(), private.guard_course(), private.course_search(),
  private.enrolment_rules(), private.audit(), private.question_course(uuid),
  private.assessment_course(uuid), private.lesson_course(uuid), private.module_course(uuid),
  private.can_study_course(uuid), private.can_edit_course(uuid), private.can_view_course(uuid),
  private.course_is_published(uuid), private.is_enrolled(uuid), private.is_super_admin(),
  private.is_admin(), private.has_role(text[]), private.is_active();
commit;
