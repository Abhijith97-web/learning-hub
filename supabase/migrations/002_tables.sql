-- Phase 1.2: tables, constraints, indexes
begin;

-- ---------- identity ----------
create table public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  full_name text not null default '' check (char_length(full_name) <= 120),
  headline text check (char_length(headline) <= 200),
  avatar_path text check (avatar_path like id::text || '/%'),
  timezone text not null default 'Asia/Kolkata',
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.user_roles (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  role text not null check (role in ('super_admin','admin','instructor','learner')),
  granted_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (user_id, role)
);

create table public.audit_log (
  id uuid primary key default gen_random_uuid(),
  actor_id uuid references public.profiles(id) on delete set null,
  action text not null,
  target_table text not null,
  target_id uuid,
  details jsonb not null default '{}',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- ---------- shared catalogue ----------
create table public.providers (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  slug text not null unique check (slug ~ '^[a-z0-9-]+$'),
  website_url text not null check (website_url ~ '^https://'),
  logo_path text,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.course_categories (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  slug text not null unique check (slug ~ '^[a-z0-9-]+$'),
  parent_id uuid references public.course_categories(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.courses (
  id uuid primary key default gen_random_uuid(),
  provider_id uuid not null references public.providers(id) on delete restrict,
  category_id uuid references public.course_categories(id) on delete set null,
  title text not null check (char_length(title) between 3 and 200),
  slug text not null check (slug ~ '^[a-z0-9-]+$'),
  description text,
  syllabus text,
  topics text[] not null default '{}',
  level text check (level in ('beginner','intermediate','advanced')),
  format text not null default 'online' check (format in ('online','classroom','blended')),
  delivery text check (delivery in ('self_paced','instructor_led')),
  language text not null default 'English',
  duration_hours numeric(6,1) check (duration_hours > 0),
  url text unique check (url ~ '^https://'),
  price_type text not null default 'unverified'
    check (price_type in ('free','paid','conditional','unverified')),
  price_note text,
  certificate_type text not null default 'none'
    check (certificate_type in ('none','completion','verified','professional_exam')),
  prerequisites text,
  is_hosted boolean not null default false,
  status text not null default 'draft'
    check (status in ('draft','review','published','archived')),
  owner_id uuid references public.profiles(id) on delete set null,
  verified_at timestamptz,
  verified_by uuid references public.profiles(id) on delete set null,
  search_vector tsvector,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (provider_id, slug),
  constraint free_needs_verification check (price_type <> 'free' or verified_at is not null),
  constraint external_needs_url check (is_hosted or url is not null)
);

create table public.skills (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(name) between 1 and 80),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create unique index skills_name_uq on public.skills (lower(name));

create table public.course_skills (
  course_id uuid not null references public.courses(id) on delete cascade,
  skill_id uuid not null references public.skills(id) on delete cascade,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  primary key (course_id, skill_id)
);

create table public.course_modules (
  id uuid primary key default gen_random_uuid(),
  course_id uuid not null references public.courses(id) on delete cascade,
  title text not null,
  position int not null check (position > 0),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (course_id, position)
);

create table public.lessons (
  id uuid primary key default gen_random_uuid(),
  module_id uuid not null references public.course_modules(id) on delete cascade,
  title text not null,
  type text not null check (type in ('text','video','pdf','download','link')),
  body text,
  url text check (url ~ '^https://'),
  file_path text,
  position int not null check (position > 0),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (module_id, position)
);

create table public.assessments (
  id uuid primary key default gen_random_uuid(),
  lesson_id uuid not null references public.lessons(id) on delete cascade,
  title text not null,
  pass_mark int not null default 60 check (pass_mark between 0 and 100),
  max_attempts int not null default 3 check (max_attempts > 0),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.assessment_questions (
  id uuid primary key default gen_random_uuid(),
  assessment_id uuid not null references public.assessments(id) on delete cascade,
  prompt text not null,
  options jsonb not null check (jsonb_typeof(options) = 'array' and jsonb_array_length(options) >= 2),
  position int not null check (position > 0),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (assessment_id, position)
);

create table public.assessment_answer_keys (
  question_id uuid primary key references public.assessment_questions(id) on delete cascade,
  correct_option int not null check (correct_option >= 0),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- ---------- private learner records ----------
create table public.enrolments (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references public.profiles(id) on delete cascade,
  course_id uuid not null references public.courses(id) on delete restrict,
  status text not null default 'planned'
    check (status in ('planned','in_progress','on_hold','completed','cancelled')),
  start_date date,
  target_date date,
  completed_date date,
  progress int not null default 0 check (progress between 0 and 100),
  weekly_target_hours numeric(4,1) check (weekly_target_hours between 0 and 168),
  notes text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (user_id, course_id),
  unique (id, user_id),
  check (target_date >= start_date),
  check (completed_date is null or status = 'completed')
);

create table public.study_schedules (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references public.profiles(id) on delete cascade,
  enrolment_id uuid not null,
  planned_date date not null,
  minutes int not null check (minutes between 1 and 1440),
  topic text,
  is_done boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  foreign key (enrolment_id, user_id)
    references public.enrolments(id, user_id) on delete cascade
);

create table public.study_logs (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references public.profiles(id) on delete cascade,
  enrolment_id uuid not null,
  studied_on date not null,
  minutes int not null check (minutes between 1 and 1440),
  topics text,
  practical_work text,
  notes text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  foreign key (enrolment_id, user_id)
    references public.enrolments(id, user_id) on delete cascade
);

create table public.lesson_progress (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references public.profiles(id) on delete cascade,
  lesson_id uuid not null references public.lessons(id) on delete cascade,
  completed_at timestamptz not null default now(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (user_id, lesson_id)
);

create table public.assessment_attempts (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  assessment_id uuid not null references public.assessments(id) on delete cascade,
  answers jsonb not null,
  score int not null check (score between 0 and 100),
  passed boolean not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.user_notes (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references public.profiles(id) on delete cascade,
  course_id uuid references public.courses(id) on delete cascade,
  lesson_id uuid references public.lessons(id) on delete cascade,
  body text not null check (char_length(body) between 1 and 10000),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.user_bookmarks (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references public.profiles(id) on delete cascade,
  course_id uuid references public.courses(id) on delete cascade,
  lesson_id uuid references public.lessons(id) on delete cascade,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (num_nonnulls(course_id, lesson_id) = 1),
  unique (user_id, course_id),
  unique (user_id, lesson_id)
);

create table public.certificates (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references public.profiles(id) on delete cascade,
  enrolment_id uuid,
  name text not null check (char_length(name) between 1 and 200),
  issuer text not null,
  provider_id uuid references public.providers(id) on delete set null,
  issue_date date not null,
  expiry_date date,
  credential_id text,
  verification_url text check (verification_url ~ '^https://'),
  file_path text check (file_path like user_id::text || '/%'),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (expiry_date >= issue_date),
  foreign key (enrolment_id, user_id)
    references public.enrolments(id, user_id) on delete set null (enrolment_id)
);

create table public.portfolio_items (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references public.profiles(id) on delete cascade,
  type text not null check (type in ('project','practical','skill','certification','other')),
  title text not null check (char_length(title) between 1 and 200),
  description text,
  start_date date,
  end_date date,
  links text[] not null default '{}',
  visibility text not null default 'private' check (visibility in ('private','public')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (id, user_id),
  check (end_date >= start_date)
);

create table public.portfolio_files (
  id uuid primary key default gen_random_uuid(),
  item_id uuid not null,
  user_id uuid not null default auth.uid() references public.profiles(id) on delete cascade,
  file_path text not null unique check (file_path like user_id::text || '/%'),
  mime_type text not null check (mime_type in ('application/pdf','image/jpeg','image/png','image/webp')),
  size_bytes int not null check (size_bytes between 1 and 2097152),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  foreign key (item_id, user_id)
    references public.portfolio_items(id, user_id) on delete cascade
);

create table public.user_skills (
  user_id uuid not null default auth.uid() references public.profiles(id) on delete cascade,
  skill_id uuid not null references public.skills(id) on delete cascade,
  self_rating int check (self_rating between 1 and 5),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  primary key (user_id, skill_id)
);

-- ---------- indexes ----------
create index on public.courses (provider_id);
create index on public.courses (category_id);
create index on public.courses (owner_id);
create index on public.courses (verified_by);
create index on public.courses (status, price_type, level);
create index on public.courses using gin (search_vector);
create index on public.courses using gin (topics);
create index on public.courses using gin (title extensions.gin_trgm_ops);
create index on public.course_categories (parent_id);
create index on public.course_skills (skill_id);
create index on public.user_roles (granted_by);
create index on public.audit_log (actor_id);
create index on public.assessments (lesson_id);
create index on public.enrolments (user_id, status);
create index on public.enrolments (course_id);
create index on public.study_schedules (user_id, planned_date);
create index on public.study_schedules (enrolment_id);
create index on public.study_logs (user_id, studied_on);
create index on public.study_logs (enrolment_id);
create index on public.lesson_progress (lesson_id);
create index on public.assessment_attempts (user_id, assessment_id);
create index on public.assessment_attempts (assessment_id);
create index on public.user_notes (user_id);
create index on public.user_notes (course_id);
create index on public.user_notes (lesson_id);
create index on public.user_bookmarks (course_id);
create index on public.user_bookmarks (lesson_id);
create index on public.certificates (user_id);
create index on public.certificates (enrolment_id);
create index on public.certificates (provider_id);
create index on public.portfolio_items (user_id);
create index on public.portfolio_items (visibility) where visibility = 'public';
create index on public.portfolio_files (item_id);
create index on public.user_skills (skill_id);

-- updated_at trigger on every table
do $$
declare t text;
begin
  foreach t in array array['profiles','user_roles','audit_log','providers','course_categories',
    'courses','skills','course_skills','course_modules','lessons','assessments',
    'assessment_questions','assessment_answer_keys','enrolments','study_schedules','study_logs',
    'lesson_progress','assessment_attempts','user_notes','user_bookmarks','certificates',
    'portfolio_items','portfolio_files','user_skills']
  loop
    execute format('create trigger set_updated_at before update on public.%I
                    for each row execute function private.set_updated_at()', t);
  end loop;
end $$;
commit;
