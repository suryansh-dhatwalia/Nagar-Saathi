/** URL helpers. */

/** Returns the normalised URL if it is http(s), otherwise ''. Blocks javascript:/data: links. */
export function sanitizeUrl(url) {
  try {
    const parsed = new URL(String(url || '').trim());
    return parsed.protocol === 'https:' || parsed.protocol === 'http:' ? parsed.href : '';
  } catch {
    return '';
  }
}

/** The listing's own map link, or a Google Maps search for it. */
export function mapUrlFor(item, activeCity) {
  const own = item.mapLink && sanitizeUrl(item.mapLink);
  if (own) return own;
  const query = [item.name, item.locality, item.city || activeCity].filter(Boolean).join(', ');
  return 'https://www.google.com/maps/search/?api=1&query=' + encodeURIComponent(query);
}

/** Extracts a YouTube video id from watch / share / Shorts / embed / live links. */
export function youTubeId(url) {
  try {
    const parsed = new URL(url);
    const host = parsed.hostname.replace(/^www\./, '');
    if (host === 'youtu.be') return parsed.pathname.slice(1).split('/')[0];
    if (host.endsWith('youtube.com') || host.endsWith('youtube-nocookie.com')) {
      if (parsed.searchParams.get('v')) return parsed.searchParams.get('v');
      const match = parsed.pathname.match(/\/(shorts|embed|live)\/([\w-]{6,})/);
      if (match) return match[2];
    }
  } catch {
    /* not a URL */
  }
  return '';
}

export const isDirectVideo = (url) => /\.(mp4|webm)(\?|$)/i.test(url);

export const googleWeatherUrl = (city) => 'https://www.google.com/search?q=weather+' + encodeURIComponent(city);

/** Shareable deep link to a profile, e.g. `#listing=lst-123`. */
export const profileShareUrl = (kind, id) => window.location.href.split('#')[0] + '#' + kind + '=' + encodeURIComponent(id);
