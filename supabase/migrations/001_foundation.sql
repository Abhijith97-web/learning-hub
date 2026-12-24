-- Phase 1.1: extensions, private schema, shared helpers
begin;
create schema if not exists extensions;
create extension if not exists pg_trgm with schema extensions;

create schema if not exists private;          -- not exposed through the API
grant usage on schema private to anon, authenticated;

create function private.set_updated_at() returns trigger
language plpgsql set search_path = '' as $$
begin
  new.updated_at := now();
  return new;
end $$;
commit;
