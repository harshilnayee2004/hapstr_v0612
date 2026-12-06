import { base44 } from '@/api/base44Client';

export function isBase44HostedUrl(url) {
  return typeof url === 'string' && /base44\.(app|com)/i.test(url);
}

function extractResults(res) {
  const body = res?.data ?? res;
  if (Array.isArray(body?.results)) return body.results;
  if (Array.isArray(body?.data?.results)) return body.data.results;
  if (Array.isArray(body)) return body;
  return [];
}

/**
 * Download remote listing photos server-side.
 * Returns { map, errors, results } — map is original → hosted URL for successes only.
 */
export async function rehostListingPhotosDetailed(urls = []) {
  const list = [...new Set(
    (Array.isArray(urls) ? urls : [])
      .map((u) => String(u || '').trim())
      .filter((u) => /^https?:\/\//i.test(u)),
  )].slice(0, 25);

  const map = {};
  const errors = [];
  const results = [];
  if (!list.length) return { map, errors, results };

  const alreadyHosted = list.filter(isBase44HostedUrl);
  for (const url of alreadyHosted) {
    map[url] = url;
    results.push({ original: url, url, error: null });
  }

  const need = list.filter((u) => !isBase44HostedUrl(u));
  if (!need.length) return { map, errors, results };

  try {
    const res = await base44.functions.invoke('rehostListingImages', { urls: need });
    const rows = extractResults(res);
    if (!rows.length) {
      const msg = res?.data?.error || res?.error || 'rehostListingImages returned no results';
      errors.push({ original: null, error: String(msg) });
      console.warn('[rehostListingPhotos]', msg, res);
    }
    for (const row of rows) {
      const original = row?.original;
      const hosted = row?.url;
      const error = row?.error ? String(row.error) : null;
      results.push({ original, url: hosted || null, error });
      if (original && hosted && isBase44HostedUrl(hosted)) {
        map[original] = hosted;
      } else if (original) {
        errors.push({ original, error: error || 'upload failed or non-hosted URL' });
      }
    }
  } catch (err) {
    const message = err?.message || String(err);
    console.warn('[rehostListingPhotos] invoke failed', err);
    for (const url of need) {
      errors.push({ original: url, error: message });
      results.push({ original: url, url: null, error: message });
    }
  }
  return { map, errors, results };
}

/**
 * Download remote listing photos server-side and return a map original → hosted URL.
 * Only successful rehosts are included — callers must not persist CDN originals.
 */
export async function rehostListingPhotos(urls = []) {
  const { map } = await rehostListingPhotosDetailed(urls);
  return map;
}

export function pickHostedCover(map, preferredUrls = []) {
  for (const url of preferredUrls) {
    const hosted = map[url];
    if (hosted && isBase44HostedUrl(hosted)) return hosted;
  }
  return Object.values(map).find((u) => isBase44HostedUrl(u)) || '';
}
