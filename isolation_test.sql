-- Isolation tests. Run on a TEST project (or locally), never on live data.
-- Everything is rolled back. A failure stops with "FAIL: ..."; no error means every test passed.
begin;
create schema lh_test;
grant usage on schema lh_test to anon, authenticated;

create function lh_test.pass(label text) returns void language plpgsql as $$
begin
  perform set_config('lh_test.passed',
    (coalesce(nullif(current_setting('lh_test.passed', true), ''), '0')::int + 1)::text, true);
  raise notice 'PASS: %', label;
end $$;
-- row count of a SELECT, or rows affected by a write
create function lh_test.rows(label text, q text, expected int) returns void language plpgsql as $$
declare n int;
begin
  execute q; get diagnostics n = row_count;
  if n <> expected then raise exception 'FAIL: % (expected %, got %)', label, expected, n; end if;
  perform lh_test.pass(label);
end $$;
create function lh_test.denied(label text, q text) returns void language plpgsql as $$
begin
  begin execute q;
  exception when others then
    -- permission, unique, foreign key, check, or our own raised rule
    if sqlstate in ('42501','23505','23503','23514','P0001') then perform lh_test.pass(label); return; end if;
    raise exception 'FAIL: % (unexpected error % %)', label, sqlstate, sqlerrm;
  end;
  raise exception 'FAIL: % (statement was allowed)', label;
end $$;
create function lh_test.login(uid uuid) returns void language plpgsql as $$
begin
  perform set_config('request.jwt.claims',
    case when uid is null then '' else json_build_object('sub', uid, 'role', 'authenticated')::text end, true);
  perform set_config('role', case when uid is null then 'anon' else 'authenticated' end, true);
end $$;
grant execute on all functions in schema lh_test to anon, authenticated;

-- ---------- fixtures: A, B learners; I instructor; D admin; S super admin ----------
insert into auth.users (id, email, raw_user_meta_data) values
 ('a0000000-0000-0000-0000-000000000001','a@test.invalid','{"full_name":"A","role":"super_admin"}'),
 ('b0000000-0000-0000-0000-000000000002','b@test.invalid','{"full_name":"B"}'),
 ('10000000-0000-0000-0000-000000000003','i@test.invalid','{}'),
 ('d0000000-0000-0000-0000-000000000004','d@test.invalid','{}'),
 ('50000000-0000-0000-0000-000000000005','s@test.invalid','{}');
insert into public.user_roles (user_id, role) values
 ('10000000-0000-0000-0000-000000000003','instructor'),
 ('d0000000-0000-0000-0000-000000000004','admin'),
 ('50000000-0000-0000-0000-000000000005','super_admin');
insert into public.providers (id, name, slug, website_url) values
 ('f0000000-0000-0000-0000-000000000001','Test','lh-test-provider','https://example.invalid');
insert into public.courses (id, provider_id, title, slug, url, status, is_hosted) values
 ('c0000000-0000-0000-0000-000000000001','f0000000-0000-0000-0000-000000000001','Hosted course','hosted','https://example.invalid/1','published',true),
 ('c0000000-0000-0000-0000-000000000002','f0000000-0000-0000-0000-000000000001','Draft course','draft','https://example.invalid/2','draft',true);
insert into public.course_modules (id, course_id, title, position) values
 ('e0000000-0000-0000-0000-000000000001','c0000000-0000-0000-0000-000000000001','M1',1);
insert into public.lessons (id, module_id, title, type, position) values
 ('e1000000-0000-0000-0000-000000000001','e0000000-0000-0000-0000-000000000001','L1','text',1);
insert into public.assessments (id, lesson_id, title) values
 ('e2000000-0000-0000-0000-000000000001','e1000000-0000-0000-0000-000000000001','Quiz');
insert into public.assessment_questions (id, assessment_id, prompt, options, position) values
 ('e3000000-0000-0000-0000-000000000001','e2000000-0000-0000-0000-000000000001','1+1?','["1","2"]',1);
insert into public.assessment_answer_keys (question_id, correct_option) values
 ('e3000000-0000-0000-0000-000000000001',1);

select lh_test.rows('sign-up creates only the learner role, ignoring metadata',
  $q$select 1 from public.user_roles where user_id='a0000000-0000-0000-0000-000000000001' and role<>'learner'$q$, 0);

-- ---------- learner A creates private data ----------
select lh_test.login('a0000000-0000-0000-0000-000000000001');
select lh_test.rows('A enrols in a published course',
  $q$insert into public.enrolments (id, course_id) values ('aa000000-0000-0000-0000-000000000001','c0000000-0000-0000-0000-000000000001')$q$, 1);
select lh_test.denied('duplicate enrolment rejected',
  $q$insert into public.enrolments (course_id) values ('c0000000-0000-0000-0000-000000000001')$q$);
select lh_test.denied('cannot enrol in a draft course',
  $q$insert into public.enrolments (course_id) values ('c0000000-0000-0000-0000-000000000002')$q$);
select lh_test.rows('A logs study time',
  $q$insert into public.study_logs (enrolment_id, studied_on, minutes) values
     ('aa000000-0000-0000-0000-000000000001', (now() at time zone 'Asia/Kolkata')::date, 60),
     ('aa000000-0000-0000-0000-000000000001', (now() at time zone 'Asia/Kolkata')::date - 1, 30)$q$, 2);
select lh_test.rows('hours come from logs', $q$select 1 from public.enrolment_study_totals where total_minutes = 90$q$, 1);
select lh_test.rows('streak is 2 days', $q$select 1 where public.current_streak() = 2$q$, 1);
select lh_test.rows('A adds a certificate',
  $q$insert into public.certificates (enrolment_id,name,issuer,issue_date,file_path) values
     ('aa000000-0000-0000-0000-000000000001','Cert','Test',current_date,'a0000000-0000-0000-0000-000000000001/c.pdf')$q$, 1);
select lh_test.rows('A can upload a file in their folder',
  $q$insert into storage.objects (bucket_id,name) values ('certificates','a0000000-0000-0000-0000-000000000001/c.pdf')$q$, 1);
select lh_test.rows('A adds private and public portfolio items',
  $q$insert into public.portfolio_items (type,title,visibility) values ('project','secret','private'),('project','shown','public')$q$, 2);
select lh_test.rows('A sees lesson after enrolling', $q$select 1 from public.lessons$q$, 1);
select lh_test.rows('A cannot read answer keys', $q$select 1 from public.assessment_answer_keys$q$, 0);
select lh_test.rows('grading works server side',
  $q$select 1 from public.submit_assessment('e2000000-0000-0000-0000-000000000001','{"e3000000-0000-0000-0000-000000000001":1}') where score=100 and passed$q$, 1);
select lh_test.denied('A cannot write an attempt directly',
  $q$insert into public.assessment_attempts (user_id,assessment_id,answers,score,passed) values (auth.uid(),'e2000000-0000-0000-0000-000000000001','{}',100,true)$q$);
select lh_test.denied('A cannot grant itself a role',
  $q$insert into public.user_roles (user_id,role) values (auth.uid(),'admin')$q$);
select lh_test.denied('A cannot call grant_role',
  $q$select public.grant_role(auth.uid(),'super_admin')$q$);
select lh_test.denied('A cannot edit is_active', $q$update public.profiles set is_active = true$q$);
select lh_test.denied('A cannot call admin_stats', $q$select public.admin_stats()$q$);
select lh_test.rows('A cannot change a course', $q$update public.courses set title='hacked'$q$, 0);
select lh_test.denied('A cannot add a course',
  $q$insert into public.courses (provider_id,title,slug,url) values ('f0000000-0000-0000-0000-000000000001','Mine','mine','https://example.invalid/m')$q$);

-- completion rules
update public.enrolments set status='completed';
select lh_test.rows('completion sets 100% and a date', $q$select 1 from public.enrolments where progress=100 and completed_date is not null$q$, 1);
select lh_test.rows('owner can correct progress afterwards', $q$update public.enrolments set progress=90$q$, 1);
select lh_test.denied('enrolment cannot be moved to another course',
  $q$update public.enrolments set course_id='c0000000-0000-0000-0000-000000000002'$q$);

-- ---------- learner B must see none of it ----------
select lh_test.login('b0000000-0000-0000-0000-000000000002');
select lh_test.rows('B sees no enrolments', $q$select 1 from public.enrolments$q$, 0);
select lh_test.rows('B sees no study logs', $q$select 1 from public.study_logs$q$, 0);
select lh_test.rows('B sees no totals', $q$select 1 from public.enrolment_study_totals$q$, 0);
select lh_test.rows('B sees no certificates', $q$select 1 from public.certificates$q$, 0);
select lh_test.rows('B sees no certificate files', $q$select 1 from storage.objects$q$, 0);
select lh_test.rows('B sees only own profile', $q$select 1 from public.profiles$q$, 1);
select lh_test.rows('B sees only the public portfolio item', $q$select 1 from public.portfolio_items$q$, 1);
select lh_test.rows('B sees no lesson before enrolling', $q$select 1 from public.lessons$q$, 0);
select lh_test.rows('B cannot update A enrolment', $q$update public.enrolments set progress=1$q$, 0);
select lh_test.rows('B cannot delete A logs', $q$delete from public.study_logs$q$, 0);
select lh_test.rows('B cannot delete A certificate', $q$delete from public.certificates$q$, 0);
select lh_test.rows('B cannot edit A public item', $q$update public.portfolio_items set title='x'$q$, 0);
select lh_test.denied('B cannot log against A enrolment',
  $q$insert into public.study_logs (enrolment_id,studied_on,minutes) values ('aa000000-0000-0000-0000-000000000001',current_date,5)$q$);
select lh_test.denied('B cannot attach a certificate to A enrolment',
  $q$insert into public.certificates (enrolment_id,name,issuer,issue_date) values ('aa000000-0000-0000-0000-000000000001','x','x',current_date)$q$);
select lh_test.denied('B cannot write rows as A',
  $q$insert into public.user_notes (user_id,body) values ('a0000000-0000-0000-0000-000000000001','x')$q$);
select lh_test.denied('B cannot upload to the folder of A',
  $q$insert into storage.objects (bucket_id,name) values ('certificates','a0000000-0000-0000-0000-000000000001/evil.pdf')$q$);

-- ---------- visitor ----------
select lh_test.login(null);
select lh_test.rows('visitor sees published test course only', $q$select 1 from public.courses where provider_id='f0000000-0000-0000-0000-000000000001'$q$, 1);
select lh_test.rows('visitor sees public portfolio item only', $q$select 1 from public.portfolio_items where user_id='a0000000-0000-0000-0000-000000000001'$q$, 1);
select lh_test.denied('visitor cannot read enrolments', $q$select 1 from public.enrolments$q$);
select lh_test.denied('visitor cannot read profiles', $q$select 1 from public.profiles$q$);
select lh_test.rows('visitor sees no certificate files', $q$select 1 from storage.objects$q$, 0);

-- ---------- instructor ----------
select lh_test.login('10000000-0000-0000-0000-000000000003');
select lh_test.rows('instructor creates a draft',
  $q$insert into public.courses (id,provider_id,title,slug,url,owner_id) values ('c0000000-0000-0000-0000-000000000003','f0000000-0000-0000-0000-000000000001','Instructor draft','idraft','https://example.invalid/3',auth.uid()) returning id$q$, 1);
select lh_test.denied('instructor cannot publish', $q$update public.courses set status='published' where id='c0000000-0000-0000-0000-000000000003'$q$);
select lh_test.denied('instructor cannot mark verified free', $q$update public.courses set price_type='free', verified_at=now() where id='c0000000-0000-0000-0000-000000000003'$q$);
select lh_test.rows('instructor cannot edit another course', $q$update public.courses set title='zzz' where id='c0000000-0000-0000-0000-000000000001'$q$, 0);
select lh_test.rows('instructor sees no learner data', $q$select 1 from public.enrolments$q$, 0);

-- ---------- admin ----------
select lh_test.login('d0000000-0000-0000-0000-000000000004');
select lh_test.rows('admin publishes', $q$update public.courses set status='published' where id='c0000000-0000-0000-0000-000000000003'$q$, 1);
select lh_test.rows('admin cannot read learner enrolments', $q$select 1 from public.enrolments$q$, 0);
select lh_test.rows('admin cannot read learner certificates', $q$select 1 from public.certificates$q$, 0);
select lh_test.rows('admin gets counts', $q$select 1 where (public.admin_stats()->>'enrolments')::int >= 1$q$, 1);
select lh_test.denied('admin cannot grant roles', $q$select public.grant_role('d0000000-0000-0000-0000-000000000004','super_admin')$q$);
select lh_test.denied('admin cannot deactivate a super admin', $q$select public.set_user_active('50000000-0000-0000-0000-000000000005', false)$q$);
select public.set_user_active('a0000000-0000-0000-0000-000000000001', false);

-- ---------- deactivated account ----------
select lh_test.login('a0000000-0000-0000-0000-000000000001');
select lh_test.rows('deactivated user loses private data', $q$select 1 from public.enrolments$q$, 0);
select lh_test.rows('deactivated user loses files', $q$select 1 from storage.objects$q$, 0);
select lh_test.rows('deactivated user loses lessons', $q$select 1 from public.lessons$q$, 0);

-- ---------- super admin ----------
select lh_test.login('50000000-0000-0000-0000-000000000005');
select public.grant_role('b0000000-0000-0000-0000-000000000002','instructor');
select lh_test.rows('super admin grants a role', $q$select 1 from public.user_roles where user_id='b0000000-0000-0000-0000-000000000002' and role='instructor'$q$, 1);
select lh_test.denied('super admin cannot drop own role', $q$select public.revoke_role(auth.uid(),'super_admin')$q$);
select public.set_user_active('a0000000-0000-0000-0000-000000000001', true);

-- removing an enrolment keeps the course and the certificate
select lh_test.login('a0000000-0000-0000-0000-000000000001');
delete from public.enrolments;
select lh_test.rows('certificate survives, unlinked', $q$select 1 from public.certificates where enrolment_id is null$q$, 1);
select lh_test.rows('course survives', $q$select 1 from public.courses where id='c0000000-0000-0000-0000-000000000001'$q$, 1);
select lh_test.rows('logs removed with the enrolment', $q$select 1 from public.study_logs$q$, 0);

select set_config('role','none',true);
do $$ begin raise notice 'ALL % TESTS PASSED', current_setting('lh_test.passed'); end $$;
rollback;

-- reached only if nothing above failed
select 'ALL TESTS PASSED' as result;
