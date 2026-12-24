// Hash routes, because GitHub Pages cannot rewrite URLs.
export function startRouter(routes, fallback, view, onError) {
  async function render() {
    const name = location.hash.replace(/^#\//, '');
    const key = Object.hasOwn(routes, name) ? name : fallback;
    document.querySelectorAll('nav a').forEach((a) => {
      if (a.getAttribute('href') === `#/${key}`) a.setAttribute('aria-current', 'page');
      else a.removeAttribute('aria-current');
    });
    view.replaceChildren();
    try {
      await routes[key](view);
    } catch (error) {
      onError(error);
    }
    view.focus();
  }
  window.addEventListener('hashchange', render);
  return render();
}
