import { db } from './client.js';

export const PAGE_SIZE = 12;

export async function loadFilterOptions() {
  const [providers, categories] = await Promise.all([
    db.from('providers').select('name, slug').eq('is_active', true).order('name'),
    db.from('course_categories').select('name, slug').order('name'),
  ]);
  if (providers.error) throw providers.error;
  if (categories.error) throw categories.error;
  return { providers: providers.data, categories: categories.data };
}

export async function searchCourses(filters, from) {
  const args = {
    p_query: filters.query || null,
    p_provider: filters.provider || null,
    p_category: filters.category || null,
    p_level: filters.level || null,
    p_price: filters.price || null,
    p_delivery: filters.delivery || null,
    p_online: Boolean(filters.online),
    p_certificate: Boolean(filters.certificate),
  };
  const { data, error, count } = await db.rpc('search_courses', args, { count: 'exact' })
    .select('id, title, description, level, delivery, format, duration_hours, url, price_type, price_note, certificate_type, verified_at, providers(name), course_categories(name)')
    .range(from, from + PAGE_SIZE - 1);
  if (error) throw error;
  return { courses: data, total: count ?? data.length };
}
