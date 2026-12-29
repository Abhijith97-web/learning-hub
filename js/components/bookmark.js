import { el } from '../utils/safe-dom.js';
import { isBookmarked, setBookmark } from '../services/learn.js';
import { toast } from './toast.js';
import { friendlyError } from '../utils/validate.js';

export async function bookmarkButton(column, id) {
  let on = await isBookmarked(column, id);
  const button = el('button', { type: 'button', className: 'link' });
  const paint = () => {
    button.textContent = on ? '★ Bookmarked (remove)' : '☆ Bookmark';
    button.setAttribute('aria-pressed', String(on));
  };
  button.addEventListener('click', async () => {
    button.disabled = true;
    try {
      await setBookmark(column, id, !on);
      on = !on;
      paint();
    } catch (error) {
      toast(friendlyError(error), true);
    } finally {
      button.disabled = false;
    }
  });
  paint();
  return button;
}
