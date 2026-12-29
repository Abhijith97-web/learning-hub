import { db } from './client.js';

async function run(promise) {
  const { data, error } = await promise;
  if (error) throw error;
  return data;
}

// Lessons are returned only to enrolled learners; the database enforces this.
export async function loadCourseContent(userId, courseId) {
  const [modules, enrolment] = await Promise.all([
    run(db.from('course_modules').select('id, title, position, lessons(id, title, type, body, url, file_path, position)')
      .eq('course_id', courseId).order('position').order('position', { referencedTable: 'lessons' })),
    run(db.from('enrolments').select('id, status, progress').eq('user_id', userId).eq('course_id', courseId).maybeSingle()),
  ]);
  const ids = modules.flatMap((m) => m.lessons.map((l) => l.id));
  const done = ids.length ? await run(db.from('lesson_progress').select('lesson_id').in('lesson_id', ids)) : [];
  return { modules, enrolment, done: new Set(done.map((r) => r.lesson_id)) };
}

export async function setLessonDone(lessonId, done) {
  if (!done) return run(db.from('lesson_progress').delete().eq('lesson_id', lessonId));
  const { error } = await db.from('lesson_progress').insert({ lesson_id: lessonId });
  if (error && error.code !== '23505') throw error;
  return null;
}

export const saveCourseProgress = (enrolmentId, changes) =>
  run(db.from('enrolments').update(changes).eq('id', enrolmentId));

export async function loadQuiz(lessonId) {
  const quiz = (await run(db.from('assessments')
    .select('id, title, pass_mark, max_attempts, assessment_questions(id, prompt, options, position)')
    .eq('lesson_id', lessonId).order('position', { referencedTable: 'assessment_questions' }).limit(1)))[0];
  if (!quiz) return null;
  const attempts = await run(db.from('assessment_attempts').select('score, passed').eq('assessment_id', quiz.id));
  return { ...quiz, attempts };
}

export const submitQuiz = async (id, answers) =>
  (await run(db.rpc('submit_assessment', { p_assessment: id, p_answers: answers })))[0];

export const listNotes = (lessonId) =>
  run(db.from('user_notes').select('id, body, created_at').eq('lesson_id', lessonId).order('created_at'));
export const addNote = (lessonId, body) => run(db.from('user_notes').insert({ lesson_id: lessonId, body }));
export const deleteNote = (id) => run(db.from('user_notes').delete().eq('id', id));

// column is 'course_id' or 'lesson_id'
export async function isBookmarked(column, id) {
  return (await run(db.from('user_bookmarks').select('id').eq(column, id))).length > 0;
}
export async function setBookmark(column, id, on) {
  if (!on) return run(db.from('user_bookmarks').delete().eq(column, id));
  const { error } = await db.from('user_bookmarks').insert({ [column]: id });
  if (error && error.code !== '23505') throw error;
  return null;
}
export const listBookmarks = () => run(db.from('user_bookmarks')
  .select('id, courses(id, title), lessons(id, title, course_modules(course_id, courses(title)))')
  .order('created_at', { ascending: false }));

// Private files are opened with a link that expires after five minutes.
export async function fileUrl(path) {
  const data = await run(db.storage.from('lesson-files').createSignedUrl(path, 300));
  return data.signedUrl;
}
