import { linkInfo } from './services/client.js';
import * as auth from './services/auth.js';
import { passwordProblem, friendlyError } from './utils/validate.js';

const message = document.getElementById('message');
const forms = [...document.querySelectorAll('[data-view]')];
const resend = document.getElementById('resend');
const params = new URLSearchParams(location.search);
let recovering = params.get('mode') === 'reset' || linkInfo.type === 'recovery';

function say(text, isError = false) {
  message.textContent = text;
  message.className = isError ? 'message error' : 'message';
  message.hidden = !text;
}

function show(name) {
  forms.forEach((f) => { f.hidden = f.id !== name; });
}

function route() {
  const name = location.hash.slice(1);
  say('');
  show(['register', 'forgot'].includes(name) ? name : 'login');
}

function onSubmit(id, handler) {
  document.getElementById(id).addEventListener('submit', async (event) => {
    event.preventDefault();
    const form = event.currentTarget;
    const button = form.querySelector('.btn');
    button.disabled = true;
    say('');
    try {
      await handler(Object.fromEntries(new FormData(form)), form);
    } catch (error) {
      say(friendlyError(error), true);
      if (/email not confirmed/i.test(error.message)) resend.hidden = false;
    } finally {
      button.disabled = false;
    }
  });
}

onSubmit('login', async ({ email, password }) => {
  await auth.signIn(email.trim(), password);
  location.replace('index.html');
});

onSubmit('register', async (values, form) => {
  const problem = passwordProblem(values.password, values.confirm);
  if (problem) return say(problem, true);
  if (!values.full_name.trim()) return say('Enter your name.', true);
  const data = await auth.signUp(values.email.trim(), values.password, values.full_name.trim());
  if (data.session) return location.replace('index.html');
  form.reset();
  say('Check your email for a verification link. If you already have an account, sign in instead.');
});

onSubmit('forgot', async ({ email }) => {
  await auth.sendReset(email.trim());
  say('If an account exists for that address, a reset link is on its way.');
});

onSubmit('reset', async ({ password, confirm }, form) => {
  const problem = passwordProblem(password, confirm);
  if (problem) return say(problem, true);
  await auth.setPassword(password);
  form.hidden = true;
  say('Password saved. Opening your account…');
  setTimeout(() => location.replace('index.html'), 1200);
});

resend.addEventListener('click', async () => {
  const email = document.querySelector('#login [name=email]').value.trim();
  if (!email) return say('Enter your email above first.', true);
  try {
    await auth.resendVerification(email);
    say('Verification email sent.');
  } catch (error) {
    say(friendlyError(error), true);
  }
});

async function start() {
  if (linkInfo.error) {
    history.replaceState(null, '', location.pathname);
    route();
    return say(`${linkInfo.error}. Request a new link.`, true);
  }
  const session = await auth.getSession();
  if (recovering) {
    if (session) return show('reset');
    recovering = false;
    history.replaceState(null, '', location.pathname);
    route();
    return say('That reset link has expired or was already used. Request a new one.', true);
  }
  if (session) return location.replace('index.html');
  route();
}

window.addEventListener('hashchange', () => { if (!recovering) route(); });
start().catch((error) => { route(); say(friendlyError(error), true); });
