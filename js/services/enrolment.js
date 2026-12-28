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

// The database has one row per user and course, so a second add cannot create a duplicate.
export async function addToMyLearning(userId, courseId) {
  const { error } = await db.from('enrolments').insert({ user_id: userId, course_id: courseId });
  if (error && error.code !== '23505') throw error;
  return { added: !error, enrolment: await getEnrolment(userId, courseId) };
}
