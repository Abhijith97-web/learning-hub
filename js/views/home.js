import { el } from '../utils/safe-dom.js';

export function homeView(view, { profile }) {
  view.append(
    el('h1', { textContent: `Welcome${profile.full_name ? `, ${profile.full_name}` : ''}` }),
    el('section', { className: 'card' },
      el('h2', { textContent: 'Your account is ready' }),
      el('p', { textContent: 'Your dashboard arrives in the next phase. For now, you can complete your profile.' }),
      el('a', { href: '#/profile', textContent: 'Edit profile' })),
  );
}
