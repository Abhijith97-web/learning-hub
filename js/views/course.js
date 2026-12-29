import { el } from '../utils/safe-dom.js';
import { getCourse, getEnrolment, addToMyLearning } from '../services/enrolment.js';
import { bookmarkButton } from '../components/bookmark.js';
import { toast } from '../components/toast.js';
import { friendlyError } from '../utils/validate.js';
import { PRICE, LEVEL, DELIVERY, CERT } from './explore.js';

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const STATUS = { planned: 'Planned', in_progress: 'In progress', on_hold: 'On hold', completed: 'Completed', cancelled: 'Cancelled' };
const FORMAT = { online: 'Online', classroom: 'Classroom', blended: 'Blended' };

const back = () => el('a', { href: '#/explore', textContent: '← Back to Course Explorer' });
const section = (title, ...children) => el('section', { className: 'card' }, el('h2', { textContent: title }), ...children);
const chips = (items) => el('div', { className: 'chips' }, ...items.map((textContent) => el('span', { className: 'chip', textContent })));

export async function courseView(view, id, { user }) {
  view.append(el('p', { className: 'hint', textContent: 'Loading course…' }));
  const course = UUID.test(id || '') ? await getCourse(id) : null;
  if (!course) {
    view.replaceChildren(back(), el('h1', { textContent: 'Course not found' }),
      el('p', { textContent: 'It may have been removed or is no longer published.' }));
    return;
  }
  let enrolment = await getEnrolment(user.id, course.id);

  const action = el('div', { role: 'status' });
  const showAction = () => {
    if (enrolment) {
      action.replaceChildren(el('strong', { textContent: `✓ In My Learning (${STATUS[enrolment.status]}, ${enrolment.progress}%)` }),
        ...(course.is_hosted ? [' ', el('a', { className: 'btn', href: `#/learn/${course.id}`, textContent: 'Open lessons' })] : []));
      return;
    }
    if (course.status !== 'published') {
      action.replaceChildren(el('span', { textContent: 'This course is not open for enrolment.' }));
      return;
    }
    const button = el('button', { type: 'button', className: 'btn', textContent: 'Add to My Learning' });
    button.addEventListener('click', async () => {
      button.disabled = true;
      try {
        const result = await addToMyLearning(user.id, course.id);
        enrolment = result.enrolment;
        showAction();
        toast(result.added ? 'Added to My Learning.' : 'This course is already in My Learning.');
      } catch (error) {
        button.disabled = false;
        toast(friendlyError(error), true);
      }
    });
    action.replaceChildren(button);
  };
  showAction();
  const bookmark = await bookmarkButton('course_id', course.id);

  const checked = course.verified_at
    ? new Date(course.verified_at).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' })
    : 'Not yet checked';
  const facts = [
    ['Level', LEVEL[course.level]],
    ['Duration', course.duration_hours ? `${Number(course.duration_hours)} hours` : null],
    ['Language', course.language],
    ['Format', FORMAT[course.format]],
    ['Pace', DELIVERY[course.delivery]],
    ['Price', PRICE[course.price_type]],
    ['Certificate', CERT[course.certificate_type] || 'None listed'],
    ['Last verified', checked],
  ];
  const skills = course.course_skills.map((row) => row.skills?.name).filter(Boolean);

  view.replaceChildren(el('div', { className: 'detail' },
    back(),
    el('p', { className: 'course-provider', textContent: [course.provider_label || course.providers?.name, course.course_categories?.name].filter(Boolean).join(' · ') }),
    el('h1', { textContent: course.title }),
    el('section', { className: 'card' },
      el('p', { textContent: course.status === 'private' ? 'You added this course. Only you can see it.' : course.description || 'No description yet.' }),
      course.price_note ? el('p', { className: 'due', textContent: course.price_note }) : null,
      el('div', { className: 'detail-actions' }, action, bookmark,
        course.url ? el('a', { href: course.url, target: '_blank', rel: 'noopener noreferrer', textContent: 'Open official page (new tab)' }) : null)),
    section('Course facts', el('dl', { className: 'facts' }, ...facts.map(([term, value]) =>
      el('div', {}, el('dt', { textContent: term }), el('dd', { textContent: value || 'Not stated' }))))),
    section('Syllabus', el('p', { className: 'syllabus', textContent: course.syllabus || 'See the official page for the syllabus.' })),
    section('Prerequisites', el('p', { textContent: course.prerequisites || 'Not stated. Check the official page.' })),
    course.topics.length ? section('Topics', chips(course.topics)) : null,
    skills.length ? section('Skills gained', chips(skills)) : null));
}
