import { el } from '../utils/safe-dom.js';
import { toast } from '../components/toast.js';
import { getProfile, saveProfile, avatarUrl, replaceAvatar } from '../services/profile.js';
import { setPassword } from '../services/auth.js';
import { passwordProblem, imageProblem, friendlyError } from '../utils/validate.js';

const field = (label, input) => el('label', { textContent: label }, input);

function handle(form, work) {
  form.addEventListener('submit', async (event) => {
    event.preventDefault();
    const button = form.querySelector('button');
    button.disabled = true;
    try { await work(); } catch (error) { toast(friendlyError(error), true); }
    button.disabled = false;
  });
  return form;
}

export async function profileView(view, context) {
  const { user, roles } = context;
  const profile = context.profile = await getProfile(user.id);

  const picture = el('img', { className: 'avatar', alt: 'Your profile photo' });
  const url = await avatarUrl(profile.avatar_path).catch(() => null);
  if (url) picture.src = url; else picture.hidden = true;
  const file = el('input', { type: 'file', accept: 'image/jpeg,image/png,image/webp' });
  file.addEventListener('change', async () => {
    const chosen = file.files[0];
    if (!chosen) return;
    const problem = imageProblem(chosen);
    if (problem) return toast(problem, true);
    try {
      profile.avatar_path = await replaceAvatar(user.id, chosen, profile.avatar_path);
      picture.src = await avatarUrl(profile.avatar_path);
      picture.hidden = false;
      toast('Photo updated.');
    } catch (error) { toast(friendlyError(error), true); }
  });

  const name = el('input', { name: 'full_name', value: profile.full_name, maxLength: 120, required: true });
  const headline = el('input', { name: 'headline', value: profile.headline || '', maxLength: 200 });
  const zones = Intl.supportedValuesOf('timeZone');
  if (!zones.includes(profile.timezone)) zones.unshift(profile.timezone);
  const zone = el('select', { name: 'timezone' },
    ...zones.map((z) => el('option', { value: z, textContent: z })));
  zone.value = profile.timezone;

  const details = handle(el('form', {},
    field('Email', el('input', { value: user.email, readOnly: true })),
    field('Full name', name),
    field('Headline', headline),
    field('Time zone', zone),
    el('button', { className: 'btn', textContent: 'Save profile' })), async () => {
    if (!name.value.trim()) return toast('Enter your name.', true);
    const changes = { full_name: name.value.trim(), headline: headline.value.trim() || null, timezone: zone.value };
    await saveProfile(user.id, changes);
    Object.assign(profile, changes);
    toast('Profile saved.');
  });

  const first = el('input', { type: 'password', autocomplete: 'new-password', required: true, minLength: 8 });
  const second = el('input', { type: 'password', autocomplete: 'new-password', required: true, minLength: 8 });
  const password = handle(el('form', {},
    field('New password', first),
    field('Confirm password', second),
    el('button', { className: 'btn', textContent: 'Change password' })), async () => {
    const problem = passwordProblem(first.value, second.value);
    if (problem) return toast(problem, true);
    await setPassword(first.value);
    password.reset();
    toast('Password changed.');
  });

  view.append(
    el('h1', { textContent: 'Profile' }),
    el('section', { className: 'card' },
      el('div', { className: 'chips' }, ...roles.map((r) => el('span', { className: 'chip', textContent: r.replace('_', ' ') }))),
      picture, field('Profile photo (max 2 MB)', file), details),
    el('section', { className: 'card' }, el('h2', { textContent: 'Password' }), password),
  );
}
