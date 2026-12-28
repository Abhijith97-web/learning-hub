-- Phase 4: course search. Adds one read-only function; no table or data changes.
-- SECURITY INVOKER (the default): Row Level Security applies to whoever calls it.
create or replace function public.search_courses(
  p_query text default null, p_provider text default null, p_category text default null,
  p_level text default null, p_price text default null, p_delivery text default null,
  p_online boolean default false, p_certificate boolean default false
) returns setof public.courses
language sql stable security invoker set search_path = '' as $$
  with q as (
    select nullif(btrim(left(p_query, 100)), '') as text
  ), pat as (
    select text, '%' || replace(replace(replace(text, '\', '\\'), '%', '\%'), '_', '\_') || '%' as likes from q
  )
  select c.*
  from public.courses c
  join public.providers p on p.id = c.provider_id
  left join public.course_categories g on g.id = c.category_id
  cross join pat
  where c.status = 'published'
    and (p_provider is null or p.slug = p_provider)
    and (p_category is null or g.slug = p_category)
    and (p_level is null or c.level = p_level)
    and (p_price is null or c.price_type = p_price)
    and (p_delivery is null or c.delivery = p_delivery)
    and (not coalesce(p_online, false) or c.format = 'online')
    and (not coalesce(p_certificate, false) or c.certificate_type <> 'none')
    and (pat.text is null
      or c.search_vector @@ websearch_to_tsquery('english', pat.text)
      or c.title ilike pat.likes
      or p.name ilike pat.likes
      or g.name ilike pat.likes
      or array_to_string(c.topics, ' ') ilike pat.likes
      or exists (select 1 from public.course_skills cs join public.skills s on s.id = cs.skill_id
                 where cs.course_id = c.id and s.name ilike pat.likes))
  order by
    case when pat.text is null then 0
         else ts_rank(c.search_vector, websearch_to_tsquery('english', pat.text)) end desc,
    c.title, c.id
$$;
revoke all on function public.search_courses(text,text,text,text,text,text,boolean,boolean) from public;
grant execute on function public.search_courses(text,text,text,text,text,text,boolean,boolean) to anon, authenticated;
notify pgrst, 'reload schema';
