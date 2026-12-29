import { el } from '../utils/safe-dom.js';
import * as api from '../services/learn.js';
import { getCourse } from '../services/enrolment.js';
import { bookmarkButton } from '../components/bookmark.js';
import { embedUrl } from '../utils/video.js';
import { toast } from '../components/toast.js';
import { friendlyError } from '../utils/validate.js';

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

async function attempt(control, work) {
  control.disabled = true;
  try {
    await work();
  } catch (error) {
    toast(friendlyError(error), true);
    control.disabled = false;
  }
}

const external = (href, textContent) => el('a', { href, target: '_blank', rel: 'noopener noreferrer', textContent });

function material(lesson) {
  const parts = [];
  if (lesson.type === 'video' && lesson.url) {
    const src = embedUrl(lesson.url);
    if (src) {
      parts.push(el('iframe', { className: 'video', src, title: lesson.title, loading: 'lazy',
        allow: 'fullscreen; encrypted-media; picture-in-picture' }));
    }
  }
  if (lesson.body) parts.push(el('div', { className: 'lesson-body', textContent: lesson.body }));
  if (lesson.url) parts.push(el('p', {}, external(lesson.url, lesson.type === 'video' ? 'Watch on the video site (new tab)' : 'Open the resource (new tab)')));
  if (lesson.file_path) {
    const open = el('button', { type: 'button', className: 'btn', textContent: lesson.type === 'pdf' ? 'Get PDF link' : 'Get download link' });
    open.addEventListener('click', () => attempt(open, async () => {
      const url = await api.fileUrl(lesson.file_path);
      open.replaceWith(external(url, 'Open file (link valid for 5 minutes)'));
    }));
    parts.push(open);
  }
  return parts;
}

function quizCard(quiz, onPassed, redraw) {
  const best = Math.max(0, ...quiz.attempts.map((a) => a.score));
  const passed = quiz.attempts.some((a) => a.passed);
  const left = Math.max(0, quiz.max_attempts - quiz.attempts.length);
  const form = el('form', {},
    ...quiz.assessment_questions.map((question, i) => el('fieldset', { className: 'question' },
      el('legend', { textContent: `${i + 1}. ${question.prompt}` }),
      ...question.options.map((option, n) => el('label', { className: 'check' },
        el('input', { type: 'radio', name: question.id, value: String(n), required: true }),
        el('span', { textContent: option }))))),
    el('button', { type: 'submit', className: 'btn', textContent: 'Submit answers' }));
  form.addEventListener('submit', (event) => {
    event.preventDefault();
    const button = form.querySelector('button');
    attempt(button, async () => {
      const answers = Object.fromEntries([...new FormData(form)].map(([key, value]) => [key, Number(value)]));
      const result = await api.submitQuiz(quiz.id, answers);
      toast(`You scored ${result.score}%. ${result.passed ? 'Passed.' : 'Not passed yet.'}`, !result.passed);
      if (result.passed) await onPassed();
      await redraw();
    });
  });
  return el('section', { className: 'card wide' },
    el('h2', { textContent: quiz.title }),
    el('p', { className: 'hint', role: 'status', textContent: [
      `Pass mark ${quiz.pass_mark}%`,
      quiz.attempts.length ? `Best score ${best}%${passed ? ' (passed)' : ''}` : 'Not attempted',
      `${left} of ${quiz.max_attempts} attempts left`,
    ].join(' · ') }),
    left && !passed ? form : null);
}

async function notesCard(lessonId) {
  const list = el('ul', { className: 'list' });
  const load = async () => {
    const notes = await api.listNotes(lessonId);
    list.replaceChildren(...notes.map((note) => {
      const remove = el('button', { type: 'button', className: 'link danger', textContent: 'Delete note' });
      remove.addEventListener('click', () => attempt(remove, async () => { await api.deleteNote(note.id); await load(); }));
      return el('li', {}, el('span', { className: 'notes', textContent: note.body }), remove);
    }));
  };
  const area = el('textarea', { name: 'body', rows: 3, maxLength: 10000, required: true, 'aria-label': 'New note' });
  const save = el('button', { type: 'submit', className: 'btn', textContent: 'Save note' });
  const form = el('form', { className: 'filters' }, area, save);
  form.addEventListener('submit', (event) => {
    event.preventDefault();
    if (!area.value.trim()) return;
    attempt(save, async () => {
      await api.addNote(lessonId, area.value.trim());
      area.value = '';
      await load();
      save.disabled = false;
    });
  });
  await load();
  return el('section', { className: 'card wide' }, el('h2', { textContent: 'My notes' }),
    el('p', { className: 'hint', textContent: 'Only you can see these.' }), list, form);
}

export async function learnView(view, param, { user }) {
  const [courseId, wanted] = (param || '').split('/');
  view.append(el('p', { className: 'hint', textContent: 'Loading lessons…' }));
  const course = UUID.test(courseId || '') ? await getCourse(courseId) : null;
  if (!course) {
    view.replaceChildren(el('h1', { textContent: 'Course not found' }), el('a', { href: '#/learning', textContent: 'Back to My Learning' }));
    return;
  }
  const back = el('a', { href: `#/course/${course.id}`, textContent: '← Course details' });

  async function draw() {
    const { modules, enrolment, done } = await api.loadCourseContent(user.id, course.id);
    const lessons = modules.flatMap((m) => m.lessons);
    if (!enrolment || !lessons.length) {
      view.replaceChildren(back, el('h1', { textContent: course.title }),
        el('p', { textContent: !enrolment ? 'Add this course to My Learning to open its lessons.' : 'This course has no lessons here. Use the provider page.' }));
      return;
    }
    const lesson = lessons.find((l) => l.id === wanted) || lessons.find((l) => !done.has(l.id)) || lessons[0];
    const index = lessons.indexOf(lesson);
    const finished = lessons.filter((l) => done.has(l.id)).length;

    // Keeps My Learning and the dashboard in step with the ticked lessons.
    async function setDone(value) {
      await api.setLessonDone(lesson.id, value);
      const count = finished + (value ? 1 : 0) - (done.has(lesson.id) ? 1 : 0);
      const progress = Math.round((count / lessons.length) * 100);
      const changes = { progress };
      if (progress === 100) changes.status = 'completed';
      else if (enrolment.status === 'completed' || (enrolment.status === 'planned' && progress > 0)) changes.status = 'in_progress';
      await api.saveCourseProgress(enrolment.id, changes);
    }

    const [quiz, notes, bookmark] = await Promise.all([api.loadQuiz(lesson.id), notesCard(lesson.id), bookmarkButton('lesson_id', lesson.id)]);
    let toggle = null;
    if (!quiz) {
      toggle = el('button', { type: 'button', className: 'btn', textContent: done.has(lesson.id) ? 'Mark as not complete' : 'Mark lesson complete' });
      toggle.addEventListener('click', () => attempt(toggle, async () => { await setDone(!done.has(lesson.id)); await draw(); }));
    }
    const step = (offset, label) => (lessons[index + offset]
      ? el('a', { href: `#/learn/${course.id}/${lessons[index + offset].id}`, textContent: label }) : el('span'));

    const outline = el('nav', { className: 'card outline', 'aria-label': 'Lessons' },
      el('p', { textContent: `${finished} of ${lessons.length} lessons complete` }),
      el('progress', { max: lessons.length, value: finished, 'aria-label': 'Lessons completed' }),
      ...modules.flatMap((m) => [el('h2', { textContent: m.title }),
        el('ul', {}, ...m.lessons.map((l) => el('li', {},
          el('a', { href: `#/learn/${course.id}/${l.id}`, textContent: `${done.has(l.id) ? '✓ ' : ''}${l.title}`,
            ...(l === lesson ? { 'aria-current': 'page' } : {}) }))))]));

    if (!view.isConnected) return;
    view.replaceChildren(back, el('h1', { textContent: course.title }),
      el('div', { className: 'learn' }, outline, el('div', {},
        el('article', { className: 'card wide' },
          el('h2', { textContent: lesson.title }), ...material(lesson),
          el('div', { className: 'detail-actions' }, toggle,
            done.has(lesson.id) ? el('strong', { textContent: '✓ Completed' }) : null, bookmark),
          el('div', { className: 'pager' }, step(-1, '← Previous'), step(1, 'Next →'))),
        quiz ? quizCard(quiz, () => setDone(true), draw) : null,
        notes,
        el('p', {}, el('a', { href: '#/planner', textContent: 'Record your study time in the Study Planner' })))));
  }
  await draw();
}
