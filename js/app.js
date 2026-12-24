import * as auth from './services/auth.js';
import { getProfile, getRoles } from './services/profile.js';
import { startRouter } from './router.js';
import { homeView } from './views/home.js';
import { profileView } from './views/profile.js';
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

  const context = { user, profile, roles };
  await startRouter({
    home: (view) => homeView(view, context),
    profile: (view) => profileView(view, context),
  }, 'home', document.getElementById('view'), (error) => toast(friendlyError(error), true));
}

start().catch((error) => {
  const loading = document.getElementById('loading');
  loading.hidden = false;
  loading.textContent = friendlyError(error);
});
