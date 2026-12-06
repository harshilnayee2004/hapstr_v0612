/**
 * Gallery-only listing photo selection.
 *
 * Zillow URL conventions (observed on live HDPs):
 *   - Property gallery: photos.zillowstatic.com/fp/*-p_*.{jpg,webp} or *-cc_ft_N.jpg
 *   - Agent / Premier Agent headshots: photos.zillowstatic.com/fp/*-h_*.jpg
 *
 * Never accept random page <img>, og:image alone, or stock placeholders.
 */

export const LISTING_PHOTO_DEBUG =
  (typeof localStorage !== 'undefined' && localStorage.getItem('hapstr-listing-photo-debug') === '1')
  || (typeof import.meta !== 'undefined' && import.meta.env?.DEV === true);

const STOCK_HINT = /unsplash\.com|picsum\.photos|placeholder\.com|placehold\.it|via\.placeholder|loremflickr|stock[_\-]?photo|demo[_\-]?listing|sample[_\-]?home/i;

/** Hard agent / lister / lender context — drop before scoring. */
const AGENT_CONTEXT = /listing\s*agent\s*matches|premier\s*agent|\bagent\b|\brealtor\b|\bbroker\b|\blender\b|profile|headshot|avatar|\bteam\b|\/profiles?\/|\/agents?\/|\/user\/\d+\/photo|profile[-_]?photo|kinetic\s*real\s*estate/i;

/** Zillow headshot / profile-photo path tokens. */
const ZILLOW_HEADSHOT = /photos\.zillowstatic\.com\/fp\/[^"'\\\s]*-h_[a-z0-9]+/i;

/** Allowed Zillow property-gallery path tokens. */
const ZILLOW_GALLERY = /photos\.zillowstatic\.com\/fp\/[^"'\\\s]*-(?:p_[a-z0-9]+|cc_ft_\d+|uncropped_scaled_within_\d+_\d+)/i;

const OTHER_GALLERY_CDN = /(?:ssl\.)?cdn-redfin\.com\/photo\/|ap\.rdcpix\.com\//i;

export function isStockPlaceholderUrl(url) {
  return STOCK_HINT.test(String(url || ''));
}

export function isZillowHeadshotUrl(url) {
  return ZILLOW_HEADSHOT.test(String(url || ''));
}

export function isZillowGalleryUrl(url) {
  const u = String(url || '');
  if (!/photos\.zillowstatic\.com\/fp\//i.test(u)) return false;
  if (isZillowHeadshotUrl(u)) return false;
  return ZILLOW_GALLERY.test(u);
}

export function isAllowedGalleryCdnUrl(url) {
  const u = String(url || '').trim();
  if (!/^https?:\/\//i.test(u)) return false;
  if (isStockPlaceholderUrl(u)) return false;
  if (isZillowHeadshotUrl(u)) return false;
  if (isZillowGalleryUrl(u)) return true;
  if (OTHER_GALLERY_CDN.test(u) && !AGENT_CONTEXT.test(u)) return true;
  // HapSTR-hosted copies of gallery photos are fine.
  if (/base44\.(app|com)/i.test(u) && !isStockPlaceholderUrl(u)) return true;
  return false;
}

export function isAgentPortraitUrl(url, alt = '', context = '') {
  const hay = `${String(url || '')} ${String(alt || '')} ${String(context || '')}`;
  if (isZillowHeadshotUrl(url)) return true;
  return AGENT_CONTEXT.test(hay);
}

/**
 * Evaluate one candidate. Returns { accept, score, reason }.
 * score is -Infinity when rejected.
 */
export function evaluateListingPhotoCandidate(url, {
  width,
  height,
  alt = '',
  context = '',
  source = 'unknown',
} = {}) {
  const raw = String(url || '').trim();
  const base = { url: raw, source, width: width || null, height: height || null, alt, context };

  if (!/^https?:\/\//i.test(raw)) {
    return { ...base, accept: false, score: Number.NEGATIVE_INFINITY, reason: 'not-http' };
  }
  if (isStockPlaceholderUrl(raw)) {
    return { ...base, accept: false, score: Number.NEGATIVE_INFINITY, reason: 'stock-placeholder' };
  }
  if (isZillowHeadshotUrl(raw)) {
    return { ...base, accept: false, score: Number.NEGATIVE_INFINITY, reason: 'zillow-h_-headshot' };
  }
  if (isAgentPortraitUrl(raw, alt, context)) {
    return { ...base, accept: false, score: Number.NEGATIVE_INFINITY, reason: 'agent-context' };
  }
  if (!isAllowedGalleryCdnUrl(raw) && !/base44\.(app|com)/i.test(raw)) {
    return { ...base, accept: false, score: Number.NEGATIVE_INFINITY, reason: 'not-gallery-cdn' };
  }

  const w = Number(width) || 0;
  const h = Number(height) || 0;
  if (w > 0 && w < 600) {
    return { ...base, accept: false, score: Number.NEGATIVE_INFINITY, reason: `width-lt-600 (${w})` };
  }
  if (w > 0 && h > 0 && w / h < 1.0) {
    return { ...base, accept: false, score: Number.NEGATIVE_INFINITY, reason: `portrait-ratio (${w}x${h})` };
  }

  let score = 10;
  if (isZillowGalleryUrl(raw)) score += 120;
  else if (OTHER_GALLERY_CDN.test(raw)) score += 90;
  else if (/base44\.(app|com)/i.test(raw)) score += 40;

  const ft = raw.match(/-cc_ft_(\d+)/i);
  if (ft) score += Math.min(50, Math.round(Number(ft[1]) / 30));
  if (/-p_e\b/i.test(raw)) score += 35;
  if (/-p_c\b/i.test(raw)) score += 25;
  if (/uncropped_scaled_within/i.test(raw)) score += 30;

  if (w >= 800 && h > 0 && w > h) score += 40;
  else if (w > h) score += 20;
  if (w >= 1200) score += 15;

  return { ...base, accept: true, score, reason: 'ok' };
}

/** @deprecated use evaluateListingPhotoCandidate — kept for callers expecting a number. */
export function scoreListingPhotoUrl(url, meta = {}) {
  const result = evaluateListingPhotoCandidate(url, meta);
  return result.accept ? result.score : -1000;
}

/**
 * Filter + rank gallery candidates. Drops rejects. Logs when debug is on.
 */
export function selectListingGalleryPhotos(candidates = [], { debug = LISTING_PHOTO_DEBUG } = {}) {
  const evaluated = (Array.isArray(candidates) ? candidates : []).map((item) => {
    if (typeof item === 'string') return evaluateListingPhotoCandidate(item, { source: 'url' });
    return evaluateListingPhotoCandidate(item.url || item.src || '', {
      width: item.width,
      height: item.height,
      alt: item.alt,
      context: item.context,
      source: item.source || 'object',
    });
  });

  if (debug && typeof console !== 'undefined') {
    console.info('[listingPhotoScore] candidates', evaluated.map((row) => ({
      url: row.url?.slice?.(0, 100),
      source: row.source,
      width: row.width,
      height: row.height,
      score: row.score,
      reason: row.reason,
    })));
  }

  const accepted = evaluated
    .filter((row) => row.accept)
    .sort((a, b) => b.score - a.score);

  // Dedupe by URL
  const seen = new Set();
  const photos = [];
  for (const row of accepted) {
    if (seen.has(row.url)) continue;
    seen.add(row.url);
    photos.push(row.url);
  }

  return {
    photos,
    cover: photos[0] || '',
    debug: evaluated,
  };
}

export function rankListingPhotoUrls(urls = [], metaByUrl = {}) {
  const candidates = (Array.isArray(urls) ? urls : []).map((url) => ({
    url,
    ...(metaByUrl[url] || {}),
    source: metaByUrl[url]?.source || 'rank',
  }));
  return selectListingGalleryPhotos(candidates).photos;
}

/**
 * Pull gallery CDN URLs from free text (Jina markdown / HTML).
 * Only keep allowlisted gallery paths — never headshots or random imgs.
 */
export function extractListingImageUrlsFromText(text, { context = '', source = 'text' } = {}) {
  if (!text) return [];
  const found = new Set();
  const patterns = [
    /https:\/\/photos\.zillowstatic\.com\/fp\/[a-zA-Z0-9_\-]+\.(?:jpg|jpeg|png|webp)/gi,
    /https:\/\/(?:ssl\.)?cdn-redfin\.com\/photo\/[^\s)"']+/gi,
    /https:\/\/ap\.rdcpix\.com\/[^\s)"']+/gi,
  ];
  for (const pattern of patterns) {
    for (const m of String(text).matchAll(pattern)) {
      found.add(m[0].replace(/[),.;]+$/, ''));
    }
  }

  // If the surrounding text is an agent carousel, drop everything from that slice.
  // Callers should pass narrowed gallery sections when possible; here we still
  // hard-filter by URL token so -h_ never survives.
  return selectListingGalleryPhotos(
    [...found].map((url) => ({ url, context, source })),
  ).photos;
}

/** Upgrade a Zillow gallery thumb to a larger crop when possible. */
export function preferLargeZillowCrop(url) {
  const raw = String(url || '');
  if (!/photos\.zillowstatic\.com\/fp\//i.test(raw)) return raw;
  if (/-p_c\./i.test(raw)) return raw.replace(/-p_c\./i, '-cc_ft_1536.');
  if (/-p_e\./i.test(raw)) return raw.replace(/-p_e\./i, '-cc_ft_1536.');
  const ft = raw.match(/-cc_ft_(\d+)\./i);
  if (ft && Number(ft[1]) < 1024) {
    return raw.replace(/-cc_ft_\d+\./i, '-cc_ft_1536.');
  }
  return raw;
}
