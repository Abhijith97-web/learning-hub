-- DESTRUCTIVE: deletes every learner-added course with its enrolment and study logs.
-- Export public.courses, public.enrolments and public.study_logs first.
begin;
drop trigger if exists drop_private_course on public.enrolments;
drop function if exists private.drop_private_course();
delete from public.enrolments where course_id in (select id from public.courses where status = 'private');
delete from public.courses where status = 'private';
drop function if exists public.add_my_course(text,text,text,numeric,uuid);
drop policy if exists private_owner_only on public.courses;
create or replace function private.guard_course() returns trigger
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
delete from public.providers where slug = 'self-added';
drop index if exists public.courses_url_catalogue;
drop index if exists public.courses_url_private;
alter table public.courses add constraint courses_url_key unique (url);
alter table public.courses drop constraint courses_status_check;
alter table public.courses add constraint courses_status_check
  check (status in ('draft','review','published','archived'));
alter table public.courses drop column if exists provider_label;
commit;
notify pgrst, 'reload schema';
