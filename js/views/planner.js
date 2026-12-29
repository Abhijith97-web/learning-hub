import { el } from '../utils/safe-dom.js';
import * as api from '../services/planner.js';
import { toast } from '../components/toast.js';
import { friendlyError } from '../utils/validate.js';
import { todayIn, addDays, daysBetween, shortDate, duration } from '../utils/dates.js';

let historyCourse = '';

const field = (label, control) => el('label', { className: 'filter' }, el('span', { textContent: label }), control);
const input = (name, type, value, extra = {}) => el('input', { name, type, value: value ?? '', ...extra });
const area = (name, label, value) => field(label, el('textarea', { name, rows: 2, maxLength: 2000, value: value || '' }));
const card = (title, ...children) => el('section', { className: 'card wide' }, el('h2', { textContent: title }), ...children);
const hint = (textContent) => el('p', { className: 'hint', textContent });
const text = (value) => value.trim() || null;
const weekStartOf = (iso) => addDays(iso, -((new Date(`${iso}T00:00:00Z`).getUTCDay() + 6) % 7));

function courseSelect(courses, value) {
  const node = el('select', { name: 'enrolment_id', required: true },
    ...courses.map((c) => el('option', { value: c.id, textContent: c.courses?.title || 'Course' })));
  if (value) node.value = value;
  return node;
}

function timeFields(minutes) {
  return [
    field('Hours', input('hours', 'number', minutes ? Math.floor(minutes / 60) : '', { min: '0', max: '24', step: '1', placeholder: '0' })),
    field('Minutes', input('mins', 'number', minutes ? minutes % 60 : '', { min: '0', max: '59', step: '1', placeholder: '0' })),
  ];
}

function minutesFrom(values) {
  const total = Number(values.hours || 0) * 60 + Number(values.mins || 0);
  if (total < 1 || total > 1440) throw new Error('Enter a time between 1 minute and 24 hours.');
  return total;
}

async function attempt(control, work) {
  control.disabled = true;
  try {
    await work();
  } catch (error) {
    toast(friendlyError(error), true);
  } finally {
    control.disabled = false;
  }
}

function formWith(submitLabel, work, ...fields) {
  const form = el('form', { className: 'filters' }, ...fields,
    el('button', { type: 'submit', className: 'btn', textContent: submitLabel }));
  form.addEventListener('submit', (event) => {
    event.preventDefault();
    attempt(form.querySelector('button[type=submit]'), () => work(Object.fromEntries(new FormData(form))));
  });
  return form;
}

function action(label, work, danger) {
  const button = el('button', { type: 'button', className: danger ? 'link danger' : 'link', textContent: label });
  button.addEventListener('click', () => attempt(button, work));
  return button;
}

export async function plannerView(view, { profile }) {
  const today = todayIn(profile.timezone);
  const weekStart = weekStartOf(today);
  view.append(el('h1', { textContent: 'Study Planner' }), hint('Loading…'));

  async function draw(prefill = null) {
    const data = await api.loadPlanner(weekStart, addDays(today, 30));
    const heading = el('h1', { textContent: 'Study Planner' });
    const studyable = data.enrolments.filter((e) => e.status !== 'cancelled');
    if (!studyable.length) {
      view.replaceChildren(heading, card('No courses yet', hint('Add a course first, then plan and record your study here.'),
        el('a', { href: '#/explore', textContent: 'Open Course Explorer' })));
      return;
    }
    const titles = new Map(data.enrolments.map((e) => [e.id, e.courses?.title || 'Course']));

    // ---- weekly targets ----
    const active = studyable.filter((e) => e.status !== 'completed');
    const targets = card('This week', hint(`Monday ${shortDate(weekStart)} to Sunday ${shortDate(addDays(weekStart, 6))}`),
      ...(active.length ? active.map((e) => {
        const done = data.weekLogs.filter((l) => l.enrolment_id === e.id).reduce((s, l) => s + l.minutes, 0);
        const goal = Math.round(Number(e.weekly_target_hours || 0) * 60);
        const total = data.totals.find((t) => t.enrolment_id === e.id)?.total_minutes || 0;
        const due = e.target_date ? daysBetween(today, e.target_date) : null;
        return el('div', { className: 'target' },
          el('strong', { textContent: titles.get(e.id) }),
          el('span', { className: 'due', textContent: [
            goal ? `${duration(done)} of ${duration(goal)} this week` : `${duration(done)} this week`,
            `${duration(total)} in total`,
            due === null ? 'No target date' : due < 0 ? `⚠ Target ${shortDate(e.target_date)} has passed` : `Target ${shortDate(e.target_date)} (${due} days left)`,
          ].join(' · ') }),
          goal ? el('progress', { max: goal, value: Math.min(done, goal), 'aria-label': `Weekly target for ${titles.get(e.id)}` }) : null,
          el('details', {}, el('summary', { textContent: 'Set weekly target' }),
            formWith('Save target', async (v) => {
              await api.setWeeklyTarget(e.id, v.weekly === '' ? null : Number(v.weekly));
              toast('Target saved.');
              await draw();
            }, field('Hours per week', input('weekly', 'number', e.weekly_target_hours, { min: '0', max: '168', step: '0.5' })))));
      }) : [hint('All your courses are completed.')]),
      el('a', { href: '#/learning', textContent: 'Change start and target dates in My Learning' }));

    // ---- log a session ----
    const logForm = formWith('Save session', async (v) => {
      await api.addLog({ enrolment_id: v.enrolment_id, studied_on: v.studied_on, minutes: minutesFrom(v),
        topics: text(v.topics), practical_work: text(v.practical_work), notes: text(v.notes) });
      if (prefill?.id) await api.setPlanDone(prefill.id, true);
      toast('Study session saved.');
      await draw();
    },
    field('Course', courseSelect(studyable, prefill?.enrolment_id)),
    field('Date', input('studied_on', 'date', today, { required: true, max: today })),
    ...timeFields(prefill?.minutes),
    area('topics', 'Topics studied', prefill?.topic),
    area('practical_work', 'Practical work'),
    area('notes', 'Notes'));
    const log = card('Record a study session', logForm);

    // ---- plan ----
    const planForm = formWith('Add to plan', async (v) => {
      await api.addPlan({ enrolment_id: v.enrolment_id, planned_date: v.planned_date, minutes: minutesFrom(v), topic: text(v.topic) });
      toast('Added to your plan.');
      await draw();
    },
    field('Course', courseSelect(active.length ? active : studyable)),
    field('Day', input('planned_date', 'date', today, { required: true, min: today, max: addDays(today, 30) })),
    ...timeFields(),
    field('Topic (optional)', input('topic', 'text', '', { maxLength: 200 })));

    const dates = [...new Set(data.plan.map((p) => p.planned_date))];
    const days = dates.map((day) => {
      const items = data.plan.filter((p) => p.planned_date === day);
      const planned = items.reduce((s, p) => s + p.minutes, 0);
      return el('div', { className: 'day' },
        el('h3', { textContent: `${day === today ? 'Today · ' : day < today ? 'Earlier · ' : ''}${shortDate(day)} · ${duration(planned)}` }),
        el('ul', { className: 'list' }, ...items.map((p) => el('li', {},
          el('span', { textContent: `${p.is_done ? '✓ ' : ''}${titles.get(p.enrolment_id) || 'Course'}` }),
          el('span', { className: day < today && !p.is_done ? 'due late' : 'due',
            textContent: [duration(p.minutes), p.topic, p.is_done ? 'Done' : day < today ? 'Missed' : null].filter(Boolean).join(' · ') }),
          el('span', { className: 'row-actions' },
            p.is_done ? null : action('Record it', async () => {
              await draw(p);
              const section = view.querySelector('.log-card');
              section.scrollIntoView();
              section.querySelector('[name=hours]').focus();
            }),
            action(p.is_done ? 'Undo done' : 'Mark done', async () => { await api.setPlanDone(p.id, !p.is_done); await draw(); }),
            action('Delete', async () => { await api.deletePlan(p.id); await draw(); }, true))))));
    });
    const plan = card('Study plan', hint('Plan up to 30 days ahead. “Record it” fills in the session form; change the time to what you really studied.'),
      planForm, ...(days.length ? days : [hint('Nothing planned yet.')]));
    log.classList.add('log-card');

    // ---- history ----
    const list = el('ul', { className: 'list' });
    const count = el('p', { className: 'hint', role: 'status' });
    let shown = 0;
    let latest = 0;
    const more = action('Show older sessions', () => loadMore(false));
    const entry = (row) => el('li', {},
      el('strong', { textContent: titles.get(row.enrolment_id) || 'Course' }),
      el('span', { className: 'due', textContent: `${shortDate(row.studied_on)} ${row.studied_on.slice(0, 4)} · ${duration(row.minutes)}` }),
      row.topics ? el('span', { className: 'notes', textContent: row.topics }) : null,
      row.practical_work ? el('span', { className: 'notes', textContent: `Practical: ${row.practical_work}` }) : null,
      row.notes ? el('span', { className: 'notes due', textContent: row.notes }) : null,
      el('details', {}, el('summary', { textContent: 'Edit' }),
        formWith('Save changes', async (v) => {
          await api.updateLog(row.id, { studied_on: v.studied_on, minutes: minutesFrom(v),
            topics: text(v.topics), practical_work: text(v.practical_work), notes: text(v.notes) });
          toast('Session updated.');
          await draw();
        },
        field('Date', input('studied_on', 'date', row.studied_on, { required: true, max: today })),
        ...timeFields(row.minutes),
        area('topics', 'Topics studied', row.topics),
        area('practical_work', 'Practical work', row.practical_work),
        area('notes', 'Notes', row.notes)),
        action('Delete session', async () => {
          if (!window.confirm('Delete this study session? Your study hours will be reduced.')) return;
          await api.deleteLog(row.id);
          toast('Session deleted.');
          await draw();
        }, true)));
    async function loadMore(reset) {
      const request = ++latest;
      if (reset) shown = 0;
      const { logs, total } = await api.loadHistory(historyCourse, shown);
      if (request !== latest) return;
      if (reset) list.replaceChildren();
      list.append(...logs.map(entry));
      shown += logs.length;
      count.textContent = total ? `Showing ${shown} of ${total} ${total === 1 ? 'session' : 'sessions'}` : 'No study sessions recorded yet.';
      more.hidden = shown >= total;
    }
    if (!titles.has(historyCourse)) historyCourse = '';
    const filter = el('select', {},
      el('option', { value: '', textContent: 'All courses' }),
      ...data.enrolments.map((e) => el('option', { value: e.id, textContent: titles.get(e.id) })));
    filter.value = historyCourse;
    filter.addEventListener('change', () => { historyCourse = filter.value; attempt(filter, () => loadMore(true)); });
    const history = card('Study history', field('Course', filter), count, list, more);
    await loadMore(true);

    if (view.isConnected) view.replaceChildren(heading, targets, log, plan, history);
  }
  await draw();
}
