// Hash routes, because GitHub Pages cannot rewrite URLs.
export function startRouter(routes, fallback, view, onError) {
  async function render() {
    const [name, ...rest] = location.hash.replace(/^#\//, '').split('/');
    const param = rest.join('/');
    const key = Object.hasOwn(routes, name) ? name : fallback;
    // Detail pages belong to a menu item.
    const section = { course: 'explore', learn: 'learning' }[key] || key;
    document.querySelectorAll('nav a').forEach((a) => {
      if (a.getAttribute('href') === `#/${section}`) a.setAttribute('aria-current', 'page');
      else a.removeAttribute('aria-current');
    });
    const page = document.createElement('div');
    view.replaceChildren(page);
    try {
      await routes[key](page, param);
    } catch (error) {
      if (page.isConnected) onError(error);
    }
    view.focus({ preventScroll: true });
    window.scrollTo(0, 0);
  }
  window.addEventListener('hashchange', render);
  return render();
}
