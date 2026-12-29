-- Phase 6: learners can add their own courses, visible only to themselves.
-- Adds one column, one hidden provider and two functions. Existing records are not changed.
begin;
alter table public.courses add column if not exists provider_label text
  check (char_length(provider_label) <= 120);
alter table public.courses drop constraint if exists courses_status_check;
alter table public.courses add constraint courses_status_check
  check (status in ('draft','review','published','archived','private'));

-- the same link may be in the catalogue once, and once per learner as a private course
alter table public.courses drop constraint if exists courses_url_key;
create unique index if not exists courses_url_catalogue on public.courses (url) where status <> 'private';
create unique index if not exists courses_url_private on public.courses (owner_id, url) where status = 'private';

insert into public.providers (name, slug, website_url, is_active)
values ('Added by learner', 'self-added', 'https://example.org', false) on conflict (slug) do nothing;

-- RESTRICTIVE: applies on top of every other rule, administrators included
drop policy if exists private_owner_only on public.courses;
create policy private_owner_only on public.courses as restrictive for all to anon, authenticated
  using (status <> 'private' or owner_id = auth.uid())
  with check (status <> 'private' or owner_id = auth.uid());

create or replace function private.guard_course() returns trigger
language plpgsql set search_path = '' as $$
begin
  -- auth.uid() is null only for the SQL editor and server-side keys
  if auth.uid() is null or private.is_admin() then return new; end if;
  -- a learner's own private course (created through add_my_course)
  if new.status = 'private' and new.owner_id = auth.uid() and new.verified_at is null
     and new.verified_by is null and new.price_type = 'unverified'
     and (tg_op = 'INSERT' or old.status = 'private') then return new; end if;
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

create or replace function public.add_my_course(
  p_title text, p_url text, p_provider text default null,
  p_hours numeric default null, p_category uuid default null
) returns uuid
language plpgsql security definer set search_path = '' as $$
declare me uuid := auth.uid(); cid uuid; link text := btrim(p_url); new_title text := btrim(p_title);
begin
  if me is null or not private.is_active() then
    raise exception 'Sign in with an active account' using errcode = '42501'; end if;
  if new_title is null or char_length(new_title) not between 3 and 200 then
    raise exception 'Enter a title of 3 to 200 characters'; end if;
  if link is null or link !~ '^https://[^[:space:]]+$' or char_length(link) > 2000 then
    raise exception 'Enter a full link that starts with https://'; end if;
  perform pg_advisory_xact_lock(hashtextextended(me::text || 'add_course', 0));

  -- use the catalogue course or the learner's earlier copy when the link matches
  select id into cid from public.courses where url = link
    and (status = 'published' or (status = 'private' and owner_id = me))
    order by status = 'published' desc limit 1;

  if cid is null then
    if (select count(*) from public.courses where owner_id = me and status = 'private') >= 200 then
      raise exception 'You have reached the limit of 200 own courses'; end if;
    insert into public.courses (provider_id, category_id, title, slug, url, provider_label,
                                duration_hours, status, owner_id)
    select p.id, p_category, new_title, 'my-' || replace(gen_random_uuid()::text, '-', ''), link,
           nullif(left(btrim(p_provider), 120), ''), p_hours, 'private', me
    from public.providers p where p.slug = 'self-added'
    returning id into cid;
  end if;

  insert into public.enrolments (user_id, course_id) values (me, cid)
  on conflict (user_id, course_id) do nothing;
  return cid;
end $$;
revoke all on function public.add_my_course(text,text,text,numeric,uuid) from public, anon;
grant execute on function public.add_my_course(text,text,text,numeric,uuid) to authenticated;

-- removing your own course from My Learning also deletes its private record
create or replace function private.drop_private_course() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  delete from public.courses c where c.id = old.course_id and c.status = 'private'
    and not exists (select 1 from public.enrolments e where e.course_id = c.id);
  return null;
end $$;
revoke execute on function private.drop_private_course() from public;
drop trigger if exists drop_private_course on public.enrolments;
create trigger drop_private_course after delete on public.enrolments
  for each row execute function private.drop_private_course();
commit;
notify pgrst, 'reload schema';
