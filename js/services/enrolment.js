import { db } from './client.js';

export async function getCourse(id) {
  const { data, error } = await db.from('courses')
    .select('*, providers(name), course_categories(name), course_skills(skills(name))')
    .eq('id', id).maybeSingle();
  if (error) throw error;
  return data;
}

export async function getEnrolment(userId, courseId) {
  const { data, error } = await db.from('enrolments').select('id, status, progress')
    .eq('user_id', userId).eq('course_id', courseId).maybeSingle();
  if (error) throw error;
  return data;
}

export async function listMyLearning() {
  const [list, totals] = await Promise.all([
    db.from('enrolments').select('id, status, progress, start_date, target_date, completed_date, notes, created_at, courses(id, title, url, status, is_hosted, provider_label, providers(name), course_categories(name))')
      .order('created_at', { ascending: false }),
    db.from('enrolment_study_totals').select('enrolment_id, total_minutes, last_studied_on'),
  ]);
  if (list.error) throw list.error;
  if (totals.error) throw totals.error;
  const byId = new Map(totals.data.map((row) => [row.enrolment_id, row]));
  return list.data.map((row) => ({ ...row, totals: byId.get(row.id) }));
}

export async function updateEnrolment(id, changes) {
  const { error } = await db.from('enrolments').update(changes).eq('id', id);
  if (error) throw error;
}

export async function removeEnrolment(id) {
  const { error } = await db.from('enrolments').delete().eq('id', id);
  if (error) throw error;
}

export async function addOwnCourse({ title, url, provider, hours, category }) {
  const { error } = await db.rpc('add_my_course', {
    p_title: title, p_url: url, p_provider: provider || null,
    p_hours: hours ? Number(hours) : null, p_category: category || null,
  });
  if (error) throw error;
}

export async function listCategories() {
  const { data, error } = await db.from('course_categories').select('id, name').order('name');
  if (error) throw error;
  return data;
}

// The database has one row per user and course, so a second add cannot create a duplicate.
export async function addToMyLearning(userId, courseId) {
  const { error } = await db.from('enrolments').insert({ user_id: userId, course_id: courseId });
  if (error && error.code !== '23505') throw error;
  return { added: !error, enrolment: await getEnrolment(userId, courseId) };
}
