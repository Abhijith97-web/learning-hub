// Only these two players may be embedded (see the Content-Security-Policy in index.html).
export function embedUrl(address) {
  let url;
  try { url = new URL(address); } catch { return null; }
  if (url.protocol !== 'https:') return null;
  const host = url.hostname.replace(/^www\./, '');
  let id = null;
  if (host === 'youtu.be') id = url.pathname.slice(1);
  else if (host === 'youtube.com' || host === 'youtube-nocookie.com') {
    id = url.pathname.startsWith('/embed/') ? url.pathname.slice(7) : url.searchParams.get('v');
  }
  if (id && /^[\w-]{6,20}$/.test(id)) return `https://www.youtube-nocookie.com/embed/${id}`;
  const vimeo = (host === 'vimeo.com' || host === 'player.vimeo.com') && url.pathname.match(/^\/(?:video\/)?(\d+)$/);
  return vimeo ? `https://player.vimeo.com/video/${vimeo[1]}` : null;
}
