import { el } from '../utils/safe-dom.js';
import { listMyLearning, updateEnrolment, removeEnrolment, addOwnCourse, listCategories } from '../services/enrolment.js';
import { listBookmarks } from '../services/learn.js';
import { toast } from '../components/toast.js';
import { friendlyError } from '../utils/validate.js';
import { shortDate, duration } from '../utils/dates.js';

const STATUS = { planned: 'Planned', in_progress: 'In Progress', on_hold: 'On Hold', completed: 'Completed', cancelled: 'Cancelled' };
let showing = '';

const field = (label, control) => el('label', { className: 'filter' }, el('span', { textContent: label }), control);
const input = (name, type, value, extra = {}) => el('input', { name, type, value: value ?? '', ...extra });
const select = (name, choices, value) => {
  const node = el('select', { name }, ...choices.map(([v, textContent]) => el('option', { value: v, textContent })));
  node.value = value;
  return node;
};

function onSubmit(form, work) {
  form.addEventListener('submit', async (event) => {
    event.preventDefault();
    const button = form.querySelector('button[type=submit]');
    button.disabled = true;
    try {
      await work(Object.fromEntries(new FormData(form)));
    } catch (error) {
      toast(friendlyError(error), true);
    } finally {
      button.disabled = false;
    }
  });
}

function addForm(categories, open, reload) {
  const form = el('form', { className: 'filters' },
    field('Course title', input('title', 'text', '', { required: true, minLength: 3, maxLength: 200 })),
    field('Course link (https://)', input('url', 'url', '', { required: true, placeholder: 'https://', pattern: 'https://.+' })),
    field('Provider (optional)', input('provider', 'text', '', { maxLength: 120 })),
    field('Hours (optional)', input('hours', 'number', '', { min: '0.5', max: '9999', step: '0.5' })),
    field('Category (optional)', select('category', [['', 'None'], ...categories.map((c) => [c.id, c.name])], '')),
    el('button', { type: 'submit', className: 'btn', textContent: 'Add course' }));
  onSubmit(form, async (values) => {
    await addOwnCourse({ ...values, title: values.title.trim(), url: values.url.trim() });
    toast('Course is in My Learning.');
    showing = '';
    await reload();
  });
  return el('details', { className: 'card add-own', open },
    el('summary', { textContent: 'Add my own course' }),
    el('p', { className: 'hint', textContent: 'Only you can see courses you add.' }), form);
}

function courseCard(row, reload) {
  const course = row.courses;
  const provider = course.provider_label || course.providers?.name;
  const minutes = row.totals?.total_minutes || 0;
  const dates = [
    row.start_date && `Started ${shortDate(row.start_date)}`,
    row.target_date && `Target ${shortDate(row.target_date)}`,
    row.completed_date && `Completed ${shortDate(row.completed_date)}`,
  ].filter(Boolean).join(' · ');

  const completed = input('completed_date', 'date', row.completed_date);
  const status = select('status', Object.entries(STATUS), row.status);
  const progress = input('progress', 'number', row.progress, { min: '0', max: '100', step: '1', required: true });
  const syncDate = () => { completed.disabled = status.value !== 'completed'; };
  syncDate();
  status.addEventListener('change', () => {
    syncDate();
    if (status.value === 'completed') progress.value = 100;
  });

  const form = el('form', { className: 'filters' },
    field('Status', status),
    field('Progress %', progress),
    field('Start date', input('start_date', 'date', row.start_date)),
    field('Target date', input('target_date', 'date', row.target_date)),
    field('Completed on', completed),
    field('Notes', el('textarea', { name: 'notes', rows: 3, maxLength: 4000, value: row.notes || '' })),
    el('button', { type: 'submit', className: 'btn', textContent: 'Save' }));
  onSubmit(form, async (values) => {
    if (values.start_date && values.target_date && values.target_date < values.start_date) {
      toast('The target date is before the start date.', true);
      return;
    }
    await updateEnrolment(row.id, {
      status: values.status,
      progress: Number(values.progress),
      start_date: values.start_date || null,
      target_date: values.target_date || null,
      completed_date: values.status === 'completed' ? values.completed_date || null : null,
      notes: values.notes.trim() || null,
    });
    toast('Saved.');
    await reload();
  });

  const remove = el('button', { type: 'button', className: 'link danger', textContent: 'Remove from My Learning' });
  remove.addEventListener('click', async () => {
    const extra = course.status === 'private' ? ' You added this course, so it will be deleted.' : ' The course stays in Course Explorer.';
    if (!window.confirm(`Remove "${course.title}"? Its progress, notes and study sessions will be deleted.${extra}`)) return;
    remove.disabled = true;
    try {
      await removeEnrolment(row.id);
      toast('Removed.');
      await reload();
    } catch (error) {
      remove.disabled = false;
      toast(friendlyError(error), true);
    }
  });

  return el('article', { className: 'card course' },
    el('p', { className: 'course-provider', textContent: [provider, course.course_categories?.name, course.status === 'private' ? 'Added by you' : null].filter(Boolean).join(' · ') }),
    el('h2', {}, el('a', { href: `#/course/${course.id}`, textContent: course.title })),
    el('div', { className: 'chips' }, el('span', { className: 'chip', textContent: STATUS[row.status] })),
    el('progress', { max: 100, value: row.progress, 'aria-label': `Progress for ${course.title}` }),
    el('p', { className: 'due', textContent: `${row.progress}% · ${duration(minutes)} studied${row.totals?.last_studied_on ? ` · last on ${shortDate(row.totals.last_studied_on)}` : ''}` }),
    dates ? el('p', { className: 'due', textContent: dates }) : null,
    row.notes ? el('p', { className: 'notes', textContent: row.notes }) : null,
    el('details', {}, el('summary', { textContent: 'Update' }), form, remove),
    course.is_hosted ? el('a', { className: 'btn course-details', href: `#/learn/${course.id}`, textContent: 'Open lessons' }) : null,
    course.url ? el('a', { className: 'course-link', href: course.url, target: '_blank', rel: 'noopener noreferrer', textContent: 'Open course page (new tab)' }) : null);
}

export async function learningView(view, param) {
  view.append(el('h1', { textContent: 'My Learning' }), el('p', { className: 'hint', textContent: 'Loading…' }));
  const categories = await listCategories();
  const grid = el('div', { className: 'courses' });
  const count = el('p', { className: 'hint', role: 'status' });
  let rows = [];

  const draw = () => {
    const list = rows.filter((row) => !showing || row.status === showing);
    grid.replaceChildren(...list.map((row) => courseCard(row, reload)));
    count.textContent = !rows.length ? 'Nothing here yet. Add a course from Course Explorer, or add your own.'
      : !list.length ? 'No courses with this status.'
        : `${list.length} ${list.length === 1 ? 'course' : 'courses'}`;
  };
  async function reload() {
    rows = await listMyLearning();
    draw();
  }

  const filter = select('show', [['', 'All statuses'], ...Object.entries(STATUS)], showing);
  filter.addEventListener('change', () => { showing = filter.value; draw(); });
  const reloadAll = async () => { filter.value = showing; await reload(); };

  view.replaceChildren(el('h1', { textContent: 'My Learning' }),
    addForm(categories, param === 'add', reloadAll),
    el('div', { className: 'filters' }, field('Show', filter)), count, grid);
  await reload();

  const saved = await listBookmarks();
  const links = saved.map((row) => {
    if (row.courses) return el('li', {}, el('a', { href: `#/course/${row.courses.id}`, textContent: row.courses.title }));
    const module = row.lessons?.course_modules;
    return module ? el('li', {}, el('a', { href: `#/learn/${module.course_id}/${row.lessons.id}`, textContent: row.lessons.title }),
      el('span', { className: 'due', textContent: module.courses?.title || '' })) : null;
  }).filter(Boolean);
  if (links.length) view.append(el('section', { className: 'card wide' }, el('h2', { textContent: 'Bookmarks' }), el('ul', { className: 'list' }, ...links)));
}
