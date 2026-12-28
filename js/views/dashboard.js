import { el } from '../utils/safe-dom.js';
import { loadDashboard } from '../services/dashboard.js';
import { columnChart, barList } from '../components/chart.js';
import { todayIn, addDays, daysBetween, shortDate, duration } from '../utils/dates.js';

const tile = (label, value, note) => el('div', { className: 'tile' },
  el('span', { className: 'tile-label', textContent: label }),
  el('strong', { textContent: String(value) }),
  note ? el('span', { className: 'hint', textContent: note }) : null);

const card = (title, ...children) => el('section', { className: 'card' },
  el('h2', { textContent: title }), ...children);

const empty = (text) => el('p', { className: 'hint', textContent: text });

function deadlineRow(item, today) {
  const days = daysBetween(today, item.target_date);
  const when = days < 0 ? `Overdue by ${-days} day${days === -1 ? '' : 's'}`
    : days === 0 ? 'Due today' : `${days} day${days === 1 ? '' : 's'} left`;
  return el('li', {},
    el('span', { textContent: item.courses?.title || 'Course no longer listed' }),
    el('span', { className: days < 0 ? 'due late' : 'due',
      textContent: `${days < 0 ? '⚠ ' : ''}${shortDate(item.target_date)} · ${when} · ${item.progress}%` }));
}

export async function dashboardView(view, context) {
  const { user, profile } = context;
  const today = todayIn(profile.timezone);
  const since = addDays(today, -13);
  view.append(el('h1', { textContent: `Welcome${profile.full_name ? `, ${profile.full_name}` : ''}` }));
  const waiting = empty('Loading your figures…');
  view.append(waiting);
  let data;
  try {
    data = await loadDashboard(user.id, since);
  } catch (error) {
    waiting.textContent = 'Your figures could not be loaded. Reload the page to try again.';
    throw error;
  }
  waiting.remove();
  const s = data.summary;
  const overall = s.overall_progress || 0;

  const tiles = el('div', { className: 'tiles' },
    tile('Enrolled courses', s.total_courses || 0),
    tile('Not started', s.not_started || 0),
    tile('In progress', s.in_progress || 0),
    tile('Completed', s.completed || 0),
    tile('Study time', duration(s.total_minutes || 0)),
    tile('Certificates', s.certificates || 0),
    tile('Study streak', data.streak >= 2 ? `${data.streak} days` : '–',
      data.streak >= 2 ? null : 'Log 2 days in a row'));

  const progress = card('Overall completion',
    el('p', { className: 'big', textContent: `${overall}%` }),
    el('progress', { max: 100, value: overall, ariaLabel: 'Overall completion' }));

  const days = Array.from({ length: 14 }, (_, i) => addDays(since, i));
  const perDay = days.map((day) => ({
    label: shortDate(day),
    value: data.chartLogs.filter((l) => l.studied_on === day).reduce((sum, l) => sum + l.minutes, 0),
  }));
  const study = card('Study time, last 14 days', perDay.some((d) => d.value)
    ? columnChart({ label: 'Study time per day', data: perDay, format: duration, columns: ['Day', 'Time'] })
    : empty('No study sessions in the last 14 days.'));

  const statuses = [['planned', 'Planned'], ['in_progress', 'In progress'], ['on_hold', 'On hold'],
    ['completed', 'Completed'], ['cancelled', 'Cancelled']];
  const byStatus = card('Courses by status', data.enrolments.length
    ? barList({ label: 'Courses by status', columns: ['Status', 'Courses'],
      data: statuses.map(([key, label]) => ({ label, value: data.enrolments.filter((e) => e.status === key).length })) })
    : empty('You have not added any courses yet. Course Explorer arrives in the next phase.'));

  const deadlines = card('Upcoming deadlines', data.deadlines.length
    ? el('ul', { className: 'list' }, ...data.deadlines.map((d) => deadlineRow(d, today)))
    : empty('No target dates set.'));

  const recent = card('Recent study activity', data.recent.length
    ? el('ul', { className: 'list' }, ...data.recent.map((l) => el('li', {},
      el('span', { textContent: l.enrolments?.courses?.title || 'Course' }),
      el('span', { className: 'due', textContent:
        [shortDate(l.studied_on), duration(l.minutes), l.topics].filter(Boolean).join(' · ') }))))
    : empty('No study sessions recorded yet.'));

  const shortcuts = el('nav', { className: 'shortcuts', ariaLabel: 'Shortcuts' },
    ...[['explore', 'Course Explorer'], ['learning', 'My Learning'], ['planner', 'Study Planner'],
      ['certificates', 'Certificates'], ['portfolio', 'Portfolio']]
      .map(([route, label]) => el('a', { href: `#/${route}`, textContent: label })));

  view.append(shortcuts, tiles, progress, el('div', { className: 'columns' }, study, byStatus, deadlines, recent));
}
