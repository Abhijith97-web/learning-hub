-- Phase 1.4: grants and Row Level Security
begin;

-- start from nothing, then grant only what is needed
do $$
declare t text;
begin
  foreach t in array array['profiles','user_roles','audit_log','providers','course_categories',
    'courses','skills','course_skills','course_modules','lessons','assessments',
    'assessment_questions','assessment_answer_keys','enrolments','study_schedules','study_logs',
    'lesson_progress','assessment_attempts','user_notes','user_bookmarks','certificates',
    'portfolio_items','portfolio_files','user_skills']
  loop
    execute format('alter table public.%I enable row level security', t);
    execute format('revoke all on public.%I from anon, authenticated', t);
  end loop;
end $$;
revoke all on public.enrolment_study_totals, public.dashboard_summary from anon, authenticated;

-- visitors: published catalogue and public portfolio only
grant select on public.providers, public.course_categories, public.courses, public.skills,
  public.course_skills, public.course_modules, public.portfolio_items, public.portfolio_files to anon;

-- signed-in users (the policies below narrow these down to rows)
grant select on public.profiles, public.user_roles, public.audit_log, public.assessment_attempts,
  public.enrolment_study_totals, public.dashboard_summary to authenticated;
grant update (full_name, headline, avatar_path, timezone) on public.profiles to authenticated;
grant select, insert, update, delete on public.providers, public.course_categories, public.courses,
  public.skills, public.course_skills, public.course_modules, public.lessons, public.assessments,
  public.assessment_questions, public.assessment_answer_keys, public.study_schedules,
  public.study_logs, public.user_notes, public.user_bookmarks, public.certificates,
  public.portfolio_items, public.portfolio_files, public.user_skills to authenticated;
grant select, insert, delete on public.enrolments, public.lesson_progress to authenticated;
-- the owner and course of an enrolment can never be changed
grant update (status, start_date, target_date, completed_date, progress, weekly_target_hours, notes)
  on public.enrolments to authenticated;

-- functions: nobody by default
revoke execute on all functions in schema private from public;
grant execute on all functions in schema private to anon, authenticated;
revoke execute on function public.grant_role(uuid, text), public.revoke_role(uuid, text),
  public.set_user_active(uuid, boolean), public.admin_stats(),
  public.submit_assessment(uuid, jsonb), public.public_profile(uuid), public.current_streak()
  from public, anon;
grant execute on function public.grant_role(uuid, text), public.revoke_role(uuid, text),
  public.set_user_active(uuid, boolean), public.admin_stats(),
  public.submit_assessment(uuid, jsonb), public.current_streak() to authenticated;
grant execute on function public.public_profile(uuid) to anon, authenticated;

-- ---------- identity ----------
create policy profiles_read on public.profiles for select to authenticated
  using (id = auth.uid() or private.is_admin());
create policy profiles_update on public.profiles for update to authenticated
  using (id = auth.uid() and is_active) with check (id = auth.uid());
create policy roles_read on public.user_roles for select to authenticated
  using (user_id = auth.uid() or private.is_admin());
create policy audit_read on public.audit_log for select to authenticated using (private.is_admin());

-- ---------- catalogue ----------
create policy providers_read on public.providers for select to anon, authenticated
  using (is_active or private.is_admin());
create policy categories_read on public.course_categories for select to anon, authenticated using (true);
create policy skills_read on public.skills for select to anon, authenticated using (true);
do $$
declare t text;
begin
  foreach t in array array['providers','course_categories','skills'] loop
    execute format('create policy admin_insert on public.%I for insert to authenticated with check (private.is_admin())', t);
    execute format('create policy admin_update on public.%I for update to authenticated using (private.is_admin()) with check (private.is_admin())', t);
    execute format('create policy admin_delete on public.%I for delete to authenticated using (private.is_admin())', t);
  end loop;
end $$;

-- written against the row's own columns so INSERT ... RETURNING works
create policy courses_read on public.courses for select to anon, authenticated
  using (status = 'published' or private.is_admin() or private.is_enrolled(id)
         or (owner_id = auth.uid() and private.has_role(array['instructor'])));
create policy courses_insert on public.courses for insert to authenticated
  with check (private.is_admin() or (owner_id = auth.uid() and private.has_role(array['instructor'])));
create policy courses_update on public.courses for update to authenticated
  using (private.can_edit_course(id))
  with check (private.is_admin() or (owner_id = auth.uid() and private.has_role(array['instructor'])));
create policy courses_delete on public.courses for delete to authenticated using (private.can_edit_course(id));

create policy course_skills_read on public.course_skills for select to anon, authenticated
  using (private.can_view_course(course_id));
create policy course_skills_write on public.course_skills for all to authenticated
  using (private.can_edit_course(course_id)) with check (private.can_edit_course(course_id));

create policy modules_read on public.course_modules for select to anon, authenticated
  using (private.can_view_course(course_id));
create policy modules_write on public.course_modules for all to authenticated
  using (private.can_edit_course(course_id)) with check (private.can_edit_course(course_id));

create policy lessons_read on public.lessons for select to authenticated
  using (private.can_study_course(private.module_course(module_id)));
create policy lessons_write on public.lessons for all to authenticated
  using (private.can_edit_course(private.module_course(module_id)))
  with check (private.can_edit_course(private.module_course(module_id)));

create policy assessments_read on public.assessments for select to authenticated
  using (private.can_study_course(private.lesson_course(lesson_id)));
create policy assessments_write on public.assessments for all to authenticated
  using (private.can_edit_course(private.lesson_course(lesson_id)))
  with check (private.can_edit_course(private.lesson_course(lesson_id)));

create policy questions_read on public.assessment_questions for select to authenticated
  using (private.can_study_course(private.assessment_course(assessment_id)));
create policy questions_write on public.assessment_questions for all to authenticated
  using (private.can_edit_course(private.assessment_course(assessment_id)))
  with check (private.can_edit_course(private.assessment_course(assessment_id)));

-- answer keys: editors only, never learners
create policy keys_editors on public.assessment_answer_keys for all to authenticated
  using (private.can_edit_course(private.question_course(question_id)))
  with check (private.can_edit_course(private.question_course(question_id)));

-- ---------- private learner records: owner only, no admin access ----------
create policy enrolments_read on public.enrolments for select to authenticated using (user_id = auth.uid());
create policy enrolments_insert on public.enrolments for insert to authenticated
  with check (user_id = auth.uid() and private.course_is_published(course_id));
create policy enrolments_update on public.enrolments for update to authenticated
  using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy enrolments_delete on public.enrolments for delete to authenticated using (user_id = auth.uid());

do $$
declare t text;
begin
  foreach t in array array['study_schedules','study_logs','certificates','user_skills'] loop
    execute format('create policy owner_all on public.%I for all to authenticated
                    using (user_id = auth.uid()) with check (user_id = auth.uid())', t);
  end loop;
end $$;

create policy owner_all on public.lesson_progress for all to authenticated
  using (user_id = auth.uid())
  with check (user_id = auth.uid() and private.can_study_course(private.lesson_course(lesson_id)));

create policy owner_all on public.user_notes for all to authenticated
  using (user_id = auth.uid())
  with check (user_id = auth.uid()
    and (course_id is null or private.can_view_course(course_id))
    and (lesson_id is null or private.can_study_course(private.lesson_course(lesson_id))));

create policy owner_all on public.user_bookmarks for all to authenticated
  using (user_id = auth.uid())
  with check (user_id = auth.uid()
    and (course_id is null or private.can_view_course(course_id))
    and (lesson_id is null or private.can_study_course(private.lesson_course(lesson_id))));

create policy attempts_read on public.assessment_attempts for select to authenticated
  using (user_id = auth.uid());

-- ---------- portfolio ----------
create function private.owner_is_active(uid uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.profiles where id = uid and is_active) $$;
revoke execute on function private.owner_is_active(uuid) from public;
grant execute on function private.owner_is_active(uuid) to anon, authenticated;

create policy items_public on public.portfolio_items for select to anon, authenticated
  using (visibility = 'public' and private.owner_is_active(user_id));
create policy items_owner on public.portfolio_items for all to authenticated
  using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy files_public on public.portfolio_files for select to anon, authenticated
  using (exists (select 1 from public.portfolio_items i where i.id = item_id
                 and i.visibility = 'public' and private.owner_is_active(i.user_id)));
create policy files_owner on public.portfolio_files for all to authenticated
  using (user_id = auth.uid()) with check (user_id = auth.uid());

-- ---------- deactivated accounts lose private data access ----------
do $$
declare t text;
begin
  foreach t in array array['enrolments','study_schedules','study_logs','lesson_progress',
    'assessment_attempts','user_notes','user_bookmarks','certificates','user_skills'] loop
    execute format('create policy active_only on public.%I as restrictive for all to authenticated
                    using (private.is_active()) with check (private.is_active())', t);
  end loop;
  foreach t in array array['portfolio_items','portfolio_files'] loop
    execute format('create policy active_insert on public.%I as restrictive for insert to authenticated with check (private.is_active())', t);
    execute format('create policy active_update on public.%I as restrictive for update to authenticated using (private.is_active())', t);
    execute format('create policy active_delete on public.%I as restrictive for delete to authenticated using (private.is_active())', t);
  end loop;
end $$;
commit;
