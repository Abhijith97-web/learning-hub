import { db } from './client.js';

async function run(promise) {
  const { data, error } = await promise;
  if (error) throw error;
  return data;
}

// Row Level Security already limits every query to the signed-in user.
export async function loadDashboard(userId, since) {
  const [summary, streak, enrolments, deadlines, chartLogs, recent] = await Promise.all([
    run(db.from('dashboard_summary').select('*').maybeSingle()),
    run(db.rpc('current_streak')),
    run(db.from('enrolments').select('status').eq('user_id', userId)),
    run(db.from('enrolments').select('target_date, progress, courses(title)')
      .eq('user_id', userId).in('status', ['planned', 'in_progress', 'on_hold'])
      .not('target_date', 'is', null).order('target_date').limit(5)),
    run(db.from('study_logs').select('studied_on, minutes').eq('user_id', userId).gte('studied_on', since)),
    run(db.from('study_logs').select('studied_on, minutes, topics, enrolments(courses(title))')
      .eq('user_id', userId).order('studied_on', { ascending: false })
      .order('created_at', { ascending: false }).limit(5)),
  ]);
  return { summary: summary || {}, streak, enrolments, deadlines, chartLogs, recent };
}
