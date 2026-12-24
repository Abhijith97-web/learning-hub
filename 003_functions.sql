-- Phase 1.3: role checks, triggers, callable functions, views
begin;

-- ---------- role and access checks (used by policies) ----------
create function private.is_active() returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.profiles where id = auth.uid() and is_active) $$;

create function private.has_role(wanted text[]) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.user_roles r join public.profiles p on p.id = r.user_id
                 where r.user_id = auth.uid() and p.is_active and r.role = any(wanted)) $$;

create function private.is_admin() returns boolean
language sql stable security definer set search_path = '' as $$
  select private.has_role(array['admin','super_admin']) $$;

create function private.is_super_admin() returns boolean
language sql stable security definer set search_path = '' as $$
  select private.has_role(array['super_admin']) $$;

create function private.is_enrolled(cid uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.enrolments where course_id = cid and user_id = auth.uid()) $$;

create function private.course_is_published(cid uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.courses where id = cid and status = 'published') $$;

create function private.can_view_course(cid uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.courses c where c.id = cid and
    (c.status = 'published' or private.is_admin() or private.is_enrolled(c.id)
     or (c.owner_id = auth.uid() and private.has_role(array['instructor'])))) $$;

-- admins always; instructors only for their own unpublished course
create function private.can_edit_course(cid uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select private.is_admin() or exists (select 1 from public.courses c
    where c.id = cid and c.owner_id = auth.uid() and c.status in ('draft','review')
      and private.has_role(array['instructor'])) $$;

-- lesson content: editors, the owning instructor, or enrolled learners of a live/archived course
create function private.can_study_course(cid uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select private.is_admin() or exists (select 1 from public.courses c where c.id = cid and
    ((c.owner_id = auth.uid() and private.has_role(array['instructor']))
     or (c.status in ('published','archived') and private.is_active() and private.is_enrolled(c.id)))) $$;

create function private.module_course(mid uuid) returns uuid
language sql stable security definer set search_path = '' as $$
  select course_id from public.course_modules where id = mid $$;
create function private.lesson_course(lid uuid) returns uuid
language sql stable security definer set search_path = '' as $$
  select m.course_id from public.lessons l join public.course_modules m on m.id = l.module_id
  where l.id = lid $$;
create function private.assessment_course(aid uuid) returns uuid
language sql stable security definer set search_path = '' as $$
  select private.lesson_course(lesson_id) from public.assessments where id = aid $$;
create function private.question_course(qid uuid) returns uuid
language sql stable security definer set search_path = '' as $$
  select private.assessment_course(assessment_id) from public.assessment_questions where id = qid $$;

-- ---------- new account: profile + learner role (sign-up metadata never sets a role) ----------
create function private.handle_new_user() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  insert into public.profiles (id, full_name)
  values (new.id, left(coalesce(new.raw_user_meta_data->>'full_name', ''), 120));
  insert into public.user_roles (user_id, role) values (new.id, 'learner');
  return new;
end $$;
create trigger on_auth_user_created after insert on auth.users
  for each row execute function private.handle_new_user();

-- ---------- course protection and search ----------
create function private.guard_course() returns trigger
language plpgsql set search_path = '' as $$
begin
  -- auth.uid() is null only for the SQL editor and server-side keys
  if auth.uid() is null or private.is_admin() then return new; end if;
  if new.status not in ('draft','review') then
    raise exception 'Only an administrator can publish or archive a course' using errcode = '42501';
  end if;
  if tg_op = 'INSERT' then
    if new.verified_at is not null or new.verified_by is not null
       or new.price_type <> 'unverified' or new.owner_id is distinct from auth.uid() then
      raise exception 'Price, verification and ownership are set by an administrator' using errcode = '42501';
    end if;
  elsif new.verified_at is distinct from old.verified_at
     or new.verified_by is distinct from old.verified_by
     or new.price_type is distinct from old.price_type
     or new.owner_id is distinct from old.owner_id then
    raise exception 'Price, verification and ownership are set by an administrator' using errcode = '42501';
  end if;
  return new;
end $$;
create trigger guard_course before insert or update on public.courses
  for each row execute function private.guard_course();

create function private.course_search() returns trigger
language plpgsql set search_path = '' as $$
begin
  new.search_vector :=
    setweight(to_tsvector('english', new.title), 'A') ||
    setweight(to_tsvector('english', array_to_string(new.topics, ' ')), 'B') ||
    setweight(to_tsvector('english', coalesce(new.description, '')), 'C');
  return new;
end $$;
create trigger course_search before insert or update on public.courses
  for each row execute function private.course_search();

-- ---------- enrolment rules ----------
create function private.enrolment_rules() returns trigger
language plpgsql set search_path = '' as $$
declare today date;
begin
  select (now() at time zone p.timezone)::date into today
    from public.profiles p where p.id = new.user_id;
  today := coalesce(today, current_date);

  if new.status = 'completed' then
    if tg_op = 'INSERT' or old.status <> 'completed' then
      new.progress := 100;                      -- later manual correction stays possible
      new.completed_date := coalesce(new.completed_date, today);
    end if;
  else
    new.completed_date := null;
  end if;
  if new.status = 'in_progress' and new.start_date is null
     and (new.target_date is null or new.target_date >= today) then
    new.start_date := today;
  end if;
  return new;
end $$;
create trigger enrolment_rules before insert or update on public.enrolments
  for each row execute function private.enrolment_rules();

-- ---------- audit ----------
create function private.audit() returns trigger
language plpgsql security definer set search_path = '' as $$
declare r jsonb := to_jsonb(case when tg_op = 'DELETE' then old else new end);
        actor uuid := (select id from public.profiles where id = auth.uid());
begin
  insert into public.audit_log (actor_id, action, target_table, target_id, details)
  values (actor, tg_op, tg_table_name, (r->>'id')::uuid,
          jsonb_strip_nulls(jsonb_build_object('user_id', r->'user_id', 'role', r->'role',
            'status', r->'status', 'is_active', r->'is_active')));
  return null;
end $$;
create trigger audit_roles after insert or delete on public.user_roles
  for each row execute function private.audit();
create trigger audit_course_status after update of status on public.courses
  for each row when (old.status is distinct from new.status) execute function private.audit();
create trigger audit_active after update of is_active on public.profiles
  for each row when (old.is_active is distinct from new.is_active) execute function private.audit();

-- ---------- functions the app may call ----------
create function public.grant_role(target uuid, new_role text) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if not private.is_super_admin() then
    raise exception 'Super Admin only' using errcode = '42501'; end if;
  insert into public.user_roles (user_id, role, granted_by)
  values (target, new_role, auth.uid()) on conflict (user_id, role) do nothing;
end $$;

create function public.revoke_role(target uuid, old_role text) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if not private.is_super_admin() then
    raise exception 'Super Admin only' using errcode = '42501'; end if;
  if old_role = 'super_admin' and target = auth.uid() then
    raise exception 'You cannot remove your own Super Admin role' using errcode = '42501'; end if;
  delete from public.user_roles where user_id = target and role = old_role;
end $$;

create function public.set_user_active(target uuid, active boolean) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if not private.is_admin() then
    raise exception 'Administrators only' using errcode = '42501'; end if;
  if target = auth.uid() then
    raise exception 'You cannot change your own account status' using errcode = '42501'; end if;
  if not private.is_super_admin() and exists (select 1 from public.user_roles
       where user_id = target and role in ('admin','super_admin')) then
    raise exception 'Only a Super Admin can change an administrator' using errcode = '42501'; end if;
  update public.profiles set is_active = active where id = target;
end $$;

create function public.admin_stats() returns jsonb
language plpgsql stable security definer set search_path = '' as $$
begin
  if not private.is_admin() then
    raise exception 'Administrators only' using errcode = '42501'; end if;
  return jsonb_build_object(
    'users', (select count(*) from public.profiles),
    'published_courses', (select count(*) from public.courses where status = 'published'),
    'enrolments', (select count(*) from public.enrolments),
    'completions', (select count(*) from public.enrolments where status = 'completed'));
end $$;

-- grading happens here so correct answers never reach the browser
create function public.submit_assessment(p_assessment uuid, p_answers jsonb)
returns table (score int, passed boolean)
language plpgsql security definer set search_path = '' as $$
#variable_conflict use_column
declare a public.assessments; total int; right_count int; s int;
begin
  select * into a from public.assessments where id = p_assessment;
  if a.id is null or auth.uid() is null
     or not private.can_study_course(private.assessment_course(p_assessment)) then
    raise exception 'Assessment not available' using errcode = '42501'; end if;
  perform pg_advisory_xact_lock(hashtextextended(auth.uid()::text || p_assessment::text, 0));
  if (select count(*) from public.assessment_attempts
      where user_id = auth.uid() and assessment_id = p_assessment) >= a.max_attempts then
    raise exception 'No attempts left'; end if;
  select count(*), count(*) filter (where p_answers->>(q.id::text) = k.correct_option::text)
    into total, right_count
    from public.assessment_questions q
    join public.assessment_answer_keys k on k.question_id = q.id
    where q.assessment_id = p_assessment;
  if total = 0 then raise exception 'Assessment has no questions'; end if;
  s := floor(right_count * 100.0 / total);
  insert into public.assessment_attempts (user_id, assessment_id, answers, score, passed)
  values (auth.uid(), p_assessment, p_answers, s, s >= a.pass_mark);
  return query select s, s >= a.pass_mark;
end $$;

-- name and headline of someone who has published at least one portfolio item
create function public.public_profile(target uuid)
returns table (full_name text, headline text)
language sql stable security definer set search_path = '' as $$
  select p.full_name, p.headline from public.profiles p
  where p.id = target and p.is_active and exists
    (select 1 from public.portfolio_items i where i.user_id = p.id and i.visibility = 'public') $$;

-- consecutive study days ending today or yesterday, in the user's timezone
create function public.current_streak() returns int
language sql stable security invoker set search_path = '' as $$
  with me as (select (now() at time zone timezone)::date as today
              from public.profiles where id = auth.uid()),
  days as (select distinct l.studied_on as d from public.study_logs l, me
           where l.user_id = auth.uid() and l.studied_on <= me.today),
  grouped as (select d, d + (row_number() over (order by d desc))::int as g from days)
  select coalesce((select count(*)::int from grouped where g = (select g from grouped
     where d >= (select today - 1 from me) order by d desc limit 1)), 0) $$;

-- ---------- views (security_invoker keeps RLS in force) ----------
create view public.enrolment_study_totals with (security_invoker = true) as
  select e.id as enrolment_id, e.user_id, e.course_id,
         coalesce(sum(l.minutes), 0)::int as total_minutes,
         max(l.studied_on) as last_studied_on
  from public.enrolments e left join public.study_logs l on l.enrolment_id = e.id
  group by e.id;

create view public.dashboard_summary with (security_invoker = true) as
  select p.id as user_id,
    count(e.id)::int as total_courses,
    count(*) filter (where e.status = 'planned')::int as not_started,
    count(*) filter (where e.status = 'in_progress')::int as in_progress,
    count(*) filter (where e.status = 'completed')::int as completed,
    coalesce(round(avg(e.progress) filter (where e.status <> 'cancelled')), 0)::int as overall_progress,
    (select coalesce(sum(minutes), 0)::int from public.study_logs s where s.user_id = p.id) as total_minutes,
    (select count(*)::int from public.certificates c where c.user_id = p.id) as certificates
  from public.profiles p left join public.enrolments e on e.user_id = p.id
  where p.id = auth.uid()
  group by p.id;
commit;
