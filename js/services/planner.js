import { db } from './client.js';

export const HISTORY_PAGE = 10;

async function run(promise) {
  const { data, error } = await promise;
  if (error) throw error;
  return data;
}

// Row Level Security limits every row to the signed-in user.
export async function loadPlanner(weekStart, until) {
  const [enrolments, totals, weekLogs, plan] = await Promise.all([
    run(db.from('enrolments').select('id, status, start_date, target_date, weekly_target_hours, courses(title)')
      .order('created_at', { ascending: false })),
    run(db.from('enrolment_study_totals').select('enrolment_id, total_minutes')),
    run(db.from('study_logs').select('enrolment_id, minutes').gte('studied_on', weekStart)),
    run(db.from('study_schedules').select('id, enrolment_id, planned_date, minutes, topic, is_done')
      .lte('planned_date', until).or(`planned_date.gte.${weekStart},is_done.eq.false`)
      .order('planned_date').order('created_at').limit(200)),
  ]);
  return { enrolments, totals, weekLogs, plan };
}

export async function loadHistory(enrolmentId, from) {
  let query = db.from('study_logs')
    .select('id, enrolment_id, studied_on, minutes, topics, practical_work, notes', { count: 'exact' })
    .order('studied_on', { ascending: false }).order('created_at', { ascending: false }).order('id');
  if (enrolmentId) query = query.eq('enrolment_id', enrolmentId);
  const { data, error, count } = await query.range(from, from + HISTORY_PAGE - 1);
  if (error) throw error;
  return { logs: data, total: count ?? data.length };
}

export const addLog = (row) => run(db.from('study_logs').insert(row));
export const updateLog = (id, row) => run(db.from('study_logs').update(row).eq('id', id));
export const deleteLog = (id) => run(db.from('study_logs').delete().eq('id', id));
export const addPlan = (row) => run(db.from('study_schedules').insert(row));
export const setPlanDone = (id, done) => run(db.from('study_schedules').update({ is_done: done }).eq('id', id));
export const deletePlan = (id) => run(db.from('study_schedules').delete().eq('id', id));
export const setWeeklyTarget = (id, hours) =>
  run(db.from('enrolments').update({ weekly_target_hours: hours }).eq('id', id));
