import { el } from '../utils/safe-dom.js';
import { loadFilterOptions, searchCourses } from '../services/catalogue.js';
import { friendlyError } from '../utils/validate.js';

export const PRICE = { free: 'Free', conditional: 'Free with conditions', paid: 'Paid', unverified: 'Price not verified' };
export const LEVEL = { beginner: 'Beginner', intermediate: 'Intermediate', advanced: 'Advanced' };
export const DELIVERY = { self_paced: 'Self-paced', instructor_led: 'Instructor-led' };
export const CERT = { completion: 'Completion certificate', verified: 'Verified certificate', professional_exam: 'Certification exam' };
const RECHECK_AFTER_DAYS = 180;

// Kept while the app is open, so filters survive moving between pages.
let filters = {};

function field(label, control) {
  return el('label', { className: 'filter' }, el('span', { textContent: label }), control);
}

function select(name, choices, any) {
  const node = el('select', { name },
    el('option', { value: '', textContent: any }),
    ...choices.map(([value, textContent]) => el('option', { value, textContent })));
  node.value = filters[name] || '';
  return node;
}

function check(name, label) {
  return el('label', { className: 'check' },
    el('input', { type: 'checkbox', name, checked: Boolean(filters[name]) }), el('span', { textContent: label }));
}

function courseCard(course) {
  const checked = course.verified_at ? new Date(course.verified_at) : null;
  const stale = !checked || Date.now() - checked.getTime() > RECHECK_AFTER_DAYS * 86400000;
  const tags = [
    LEVEL[course.level],
    DELIVERY[course.delivery],
    course.duration_hours ? `${Number(course.duration_hours)} h` : null,
    CERT[course.certificate_type],
  ].filter(Boolean);
  return el('article', { className: 'card course' },
    el('p', { className: 'course-provider', textContent: [course.providers?.name, course.course_categories?.name].filter(Boolean).join(' · ') }),
    el('h2', {}, el('a', { href: `#/course/${course.id}`, textContent: course.title })),
    el('p', { textContent: course.description || '' }),
    el('div', { className: 'chips' }, ...tags.map((textContent) => el('span', { className: 'chip', textContent }))),
    el('p', { className: `price price-${course.price_type}`, textContent: PRICE[course.price_type] }),
    course.price_note ? el('p', { className: 'due', textContent: course.price_note }) : null,
    el('p', { className: stale ? 'due late' : 'due', textContent: stale
      ? 'Details need re-checking on the provider page'
      : `Checked ${checked.toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' })}` }),
    el('a', { className: 'btn course-details', href: `#/course/${course.id}`, textContent: 'View details', 'aria-label': `View details of ${course.title}` }),
    course.url ? el('a', { className: 'course-link', href: course.url, target: '_blank', rel: 'noopener noreferrer',
      textContent: 'Open official page', 'aria-label': `Open official page for ${course.title} (new tab)` }) : null);
}

export async function exploreView(view) {
  view.append(el('h1', { textContent: 'Course Explorer' }), el('p', { className: 'hint', textContent: 'Loading courses…' }));
  const options = await loadFilterOptions();

  const form = el('form', { className: 'card filters', role: 'search' },
    field('Search', el('input', { type: 'search', name: 'query', maxLength: 100, value: filters.query || '', placeholder: 'Name, topic, skill or provider' })),
    field('Provider', select('provider', options.providers.map((p) => [p.slug, p.name]), 'All providers')),
    field('Category', select('category', options.categories.map((c) => [c.slug, c.name]), 'All categories')),
    field('Level', select('level', Object.entries(LEVEL), 'Any level')),
    field('Price', select('price', Object.entries(PRICE), 'Any price')),
    field('Pace', select('delivery', Object.entries(DELIVERY), 'Any pace')),
    check('online', 'Online'),
    check('certificate', 'Certificate available'),
    el('button', { type: 'button', className: 'link', id: 'clear', textContent: 'Clear filters' }));

  const count = el('p', { className: 'hint', role: 'status' });
  const grid = el('div', { className: 'courses' });
  const more = el('button', { type: 'button', className: 'btn', textContent: 'Show more', hidden: true });
  view.replaceChildren(el('h1', { textContent: 'Course Explorer' }),
    el('p', {}, "Can't find your course? ", el('a', { href: '#/learning/add', textContent: 'Add your own course' })), form, count, grid, more);

  let shown = 0;
  let latest = 0;
  const load = async (reset) => {
    const request = ++latest;
    if (reset) { shown = 0; count.textContent = 'Searching…'; }
    more.disabled = true;
    try {
      const { courses, total } = await searchCourses(filters, shown);
      if (request !== latest) return; // a newer search has started
      if (reset) grid.replaceChildren();
      grid.append(...courses.map(courseCard));
      shown += courses.length;
      count.textContent = total ? `Showing ${shown} of ${total} ${total === 1 ? 'course' : 'courses'}` : 'No courses match. Try fewer filters.';
      more.hidden = shown >= total;
    } catch (error) {
      if (request === latest) count.textContent = friendlyError(error);
    } finally {
      if (request === latest) more.disabled = false;
    }
  };

  const read = () => {
    filters = Object.fromEntries(new FormData(form));
    if (filters.query) filters.query = filters.query.trim();
  };
  let timer;
  form.addEventListener('input', (event) => {
    clearTimeout(timer);
    timer = setTimeout(() => { read(); load(true); }, event.target.name === 'query' ? 300 : 0);
  });
  form.addEventListener('submit', (event) => { event.preventDefault(); clearTimeout(timer); read(); load(true); });
  form.querySelector('#clear').addEventListener('click', () => {
    clearTimeout(timer);
    for (const control of form.elements) {
      if (control.type === 'checkbox') control.checked = false;
      else if (control.name) control.value = '';
    }
    filters = {};
    load(true);
  });
  more.addEventListener('click', () => load(false));
  await load(true);
}
