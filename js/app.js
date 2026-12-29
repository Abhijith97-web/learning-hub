import * as auth from './services/auth.js';
import { getProfile, getRoles } from './services/profile.js';
import { startRouter } from './router.js';
import { dashboardView } from './views/dashboard.js';
import { upcoming } from './views/upcoming.js';
import { profileView } from './views/profile.js';
import { exploreView } from './views/explore.js';
import { courseView } from './views/course.js';
import { learningView } from './views/learning.js';
import { learnView } from './views/learn.js';
import { plannerView } from './views/planner.js';
import { toast } from './components/toast.js';
import { friendlyError } from './utils/validate.js';

const toLogin = () => location.replace('auth.html');

async function start() {
  const session = await auth.getSession();
  if (!session) return toLogin();
  const user = session.user;
  const [profile, roles] = await Promise.all([getProfile(user.id), getRoles(user.id)]);

  if (!profile.is_active) {
    await auth.signOut();
    document.getElementById('loading').textContent = 'This account has been deactivated. Contact the administrator.';
    return;
  }

  auth.onSignedOut(toLogin);
  document.getElementById('signout').addEventListener('click', async () => {
    try { await auth.signOut(); } catch (error) { toast(friendlyError(error), true); }
  });
  document.getElementById('loading').hidden = true;
  document.getElementById('shell').hidden = false;

  const sidebar = document.querySelector('.sidebar');
  const menu = document.getElementById('menu');
  const setMenu = (open) => { sidebar.classList.toggle('open', open); menu.setAttribute('aria-expanded', String(open)); };
  menu.addEventListener('click', () => setMenu(!sidebar.classList.contains('open')));
  window.addEventListener('hashchange', () => setMenu(false));
  sidebar.addEventListener('keydown', (e) => { if (e.key === 'Escape') setMenu(false); });

  const context = { user, profile, roles };
  await startRouter({
    home: (view) => dashboardView(view, context),
    explore: exploreView,
    course: (view, id) => courseView(view, id, context),
    learning: learningView,
    learn: (view, param) => learnView(view, param, context),
    planner: (view) => plannerView(view, context),
    certificates: upcoming('Certificates', 9),
    portfolio: upcoming('Portfolio', 10),
    profile: (view) => profileView(view, context),
  }, 'home', document.getElementById('view'), (error) => toast(friendlyError(error), true));
}

start().catch((error) => {
  const loading = document.getElementById('loading');
  loading.hidden = false;
  loading.textContent = friendlyError(error);
});
