// Hash routes, because GitHub Pages cannot rewrite URLs.
export function startRouter(routes, fallback, view, onError) {
  async function render() {
    const [name, param] = location.hash.replace(/^#\//, '').split('/');
    const key = Object.hasOwn(routes, name) ? name : fallback;
    const section = key === 'course' ? 'explore' : key; // details belong to the Explorer menu item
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
