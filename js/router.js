// Hash routes, because GitHub Pages cannot rewrite URLs.
export function startRouter(routes, fallback, view, onError) {
  async function render() {
    const name = location.hash.replace(/^#\//, '');
    const key = Object.hasOwn(routes, name) ? name : fallback;
    document.querySelectorAll('nav a').forEach((a) => {
      if (a.getAttribute('href') === `#/${key}`) a.setAttribute('aria-current', 'page');
      else a.removeAttribute('aria-current');
    });
    const page = document.createElement('div');
    view.replaceChildren(page);
    try {
      await routes[key](page);
    } catch (error) {
      if (page.isConnected) onError(error);
    }
    view.focus({ preventScroll: true });
    window.scrollTo(0, 0);
  }
  window.addEventListener('hashchange', render);
  return render();
}
