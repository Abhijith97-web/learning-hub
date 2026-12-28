import { el } from '../utils/safe-dom.js';

export const upcoming = (title, phase) => (view) => {
  view.append(el('h1', { textContent: title }),
    el('section', { className: 'card' },
      el('p', { textContent: `This section is not built yet. It arrives in Phase ${phase}.` }),
      el('a', { href: '#/home', textContent: 'Back to dashboard' })));
};
