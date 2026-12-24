import { el } from '../utils/safe-dom.js';

export function toast(text, isError = false) {
  const node = el('div', { className: isError ? 'toast error' : 'toast', textContent: text });
  document.getElementById('toasts').append(node);
  setTimeout(() => node.remove(), 5000);
}
