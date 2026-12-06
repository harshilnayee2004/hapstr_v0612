import { base44 } from '@/api/base44Client';
import { getDemoDesignIdeasForShowcase } from '@/data/demoBuyerIntelligence';
import { findDemoShowcaseByToken, isDemoShowcaseId } from '@/lib/demoShowcaseOverrides';
import {
  extractListingImageUrlsFromText,
  isStockPlaceholderUrl,
  rankListingPhotoUrls,
  scoreListingPhotoUrl,
} from '@/lib/listingPhotoScore';

function usableUrl(value) {
  const url = String(value || '').trim();
  if (!url || /^null$/i.test(url) || /^undefined$/i.test(url)) return '';
  if (url.startsWith('blob:')) return '';
  return url;
}

export function isLikelyListingPhotoUrl(url) {
  if (!usableUrl(url)) return false;
  if (isStockPlaceholderUrl(url)) return false;
  if (scoreListingPhotoUrl(url) <= 0) return false;
  const path = url.split('?')[0];
  if (/\.(jpg|jpeg|png|webp)$/i.test(path)) return true;
  return /zillowstatic\.com|rdcpix\.com|cdn-redfin\.com|cloudfront\.net|realtor\.com\/images|base44\.(app|com)/i.test(url);
}

function isHostedUrl(url) {
  return typeof url === 'string' && /base44\.(app|com)/i.test(url);
}

function needsHotlinkProxy(url) {
  return /zillowstatic\.com|rdcpix\.com|cdn-redfin\.com|realtor\.com\/images/i.test(url);
}

/** Browser-safe src — Zillow/Realtor CDNs often block hotlinking. */
export function displayablePhotoUrl(url) {
  const raw = usableUrl(url);
  if (!raw) return '';
  if (isStockPlaceholderUrl(raw)) return '';
  if (isHostedUrl(raw) || /weserv\.nl/i.test(raw)) return raw;
  if (!needsHotlinkProxy(raw)) return raw;
  const withoutProtocol = raw.replace(/^https?:\/\//i, '');
  return `https://images.weserv.nl/?url=${encodeURIComponent(withoutProtocol)}&w=640&h=480&fit=cover`;
}

/** Workspace gallery src — proxy hotlinks but still show demo/MLS thumbs (e.g. Unsplash). */
export function galleryPhotoSrc(url) {
  const raw = usableUrl(url);
  if (!raw) return '';
  const proxied = displayablePhotoUrl(raw);
  if (proxied) return proxied;
  if (needsHotlinkProxy(raw)) return '';
  return raw;
}

export function resolveListingCoverUrl(showcase, photos = []) {
  const fromShowcase = [
    showcase?.thumbnail_url,
    showcase?.cover_image_url,
    showcase?.cover_image,
    showcase?.image_url,
    showcase?.photo_url,
  ];
  for (const candidate of fromShowcase) {
    const url = usableUrl(candidate);
    if (url && !isStockPlaceholderUrl(url)) return url;
  }
  for (const photo of photos || []) {
    const url = usableUrl(photo?.image_url || photo?.url);
    if (url && !isStockPlaceholderUrl(url)) return url;
  }
  return '';
}

export async function loadPropertyPhotos(showcase) {
  if (!showcase?.id) return [];
  const demoId = isDemoShowcaseId(showcase.id)
    ? showcase.id
    : findDemoShowcaseByToken(showcase.share_token)?.id;
  if (demoId) {
    return getDemoDesignIdeasForShowcase(demoId);
  }
  try {
    const ideas = await base44.entities.DesignIdea.filter(
      { showcase_id: showcase.id },
      '-created_date',
      100,
    );
    return ideas;
  } catch {
    // empty
  }
  return [];
}

async function persistThumbnail(showcaseId, url) {
  if (!showcaseId || String(showcaseId).startsWith('demo') || !url) return;
  if (isStockPlaceholderUrl(url)) return;
  try {
    await base44.entities.Showcase.update(showcaseId, { thumbnail_url: url });
  } catch {
    // ignore
  }
}

/** Returns a Base44-hosted URL, or '' when the photo cannot actually be fetched. */
async function rehostOrEmpty(url) {
  const original = usableUrl(url);
  if (!original || isStockPlaceholderUrl(original)) return '';
  if (isHostedUrl(original)) return original;
  try {
    const rehost = await base44.functions.invoke('rehostListingImages', { urls: [original] });
    const body = rehost?.data ?? rehost;
    const rows = Array.isArray(body?.results) ? body.results : [];
    const hosted = rows[0]?.url;
    if (hosted && isHostedUrl(hosted)) return hosted;
    if (rows[0]?.error) console.warn('[rehostOrEmpty]', original, rows[0].error);
  } catch {
    // treat as unusable
  }
  return '';
}

export async function rehostListingPhoto(url) {
  const original = usableUrl(url);
  if (!original || isStockPlaceholderUrl(original)) return '';
  // Never fall back to the CDN/stock original — only HapSTR-hosted URLs.
  return rehostOrEmpty(original);
}

function zillowHomesUrl(address) {
  const slug = String(address || '')
    .replace(/,/g, ' ')
    .trim()
    .replace(/\s+/g, '-');
  if (!slug) return '';
  return `https://www.zillow.com/homes/${slug}_rb/`;
}

function pickCoverFromMeta(meta) {
  const candidates = [
    meta?.cover_image,
    meta?.cover_photo_url,
    meta?.image?.url,
    meta?.image,
    ...(Array.isArray(meta?.images) ? meta.images : []),
  ].filter((u) => typeof u === 'string');
  return rankListingPhotoUrls(candidates)[0] || '';
}

const MICROLINK_CACHE_KEY = 'hapstr-microlink-og-v3';
const MICROLINK_COOLDOWN_KEY = 'hapstr-microlink-429-until';
const GALLERY_CACHE_KEY = 'hapstr-listing-gallery-v2';

function readJsonMap(key) {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return {};
    const map = JSON.parse(raw);
    return map && typeof map === 'object' ? map : {};
  } catch {
    return {};
  }
}

function writeJsonMap(key, map, maxKeys = 40) {
  try {
    const keys = Object.keys(map);
    if (keys.length > maxKeys) {
      keys.slice(0, keys.length - maxKeys).forEach((k) => { delete map[k]; });
    }
    localStorage.setItem(key, JSON.stringify(map));
  } catch {
    // private mode
  }
}

function readMicrolinkCache(listingUrl) {
  const map = readJsonMap(MICROLINK_CACHE_KEY);
  const value = map?.[listingUrl];
  if (typeof value !== 'string' || isStockPlaceholderUrl(value) || scoreListingPhotoUrl(value) <= 0) {
    return '';
  }
  return value;
}

function writeMicrolinkCache(listingUrl, imageUrl) {
  if (!listingUrl || !imageUrl || isStockPlaceholderUrl(imageUrl)) return;
  const map = readJsonMap(MICROLINK_CACHE_KEY);
  map[listingUrl] = imageUrl;
  writeJsonMap(MICROLINK_CACHE_KEY, map);
}

function readGalleryCache(listingUrl) {
  const map = readJsonMap(GALLERY_CACHE_KEY);
  const value = map?.[listingUrl];
  return Array.isArray(value) ? rankListingPhotoUrls(value) : [];
}

function writeGalleryCache(listingUrl, urls) {
  if (!listingUrl || !urls?.length) return;
  const map = readJsonMap(GALLERY_CACHE_KEY);
  map[listingUrl] = urls.slice(0, 12);
  writeJsonMap(GALLERY_CACHE_KEY, map);
}

function microlinkOnCooldown() {
  try {
    const until = Number(localStorage.getItem(MICROLINK_COOLDOWN_KEY) || 0);
    return Number.isFinite(until) && Date.now() < until;
  } catch {
    return false;
  }
}

function markMicrolinkCooldown(ms = 15 * 60_000) {
  try {
    localStorage.setItem(MICROLINK_COOLDOWN_KEY, String(Date.now() + ms));
  } catch {
    // ignore
  }
}

async function fetchGalleryViaJina(listingUrl) {
  try {
    const res = await fetch(`https://r.jina.ai/${listingUrl}`, {
      headers: { Accept: 'text/plain' },
    });
    if (!res.ok) return [];
    const text = await res.text();
    // Gallery CDN allowlist only — strips -h_ headshots from "Listing agent matches".
    // Do NOT pass page-level "agent" context here — that would reject every candidate.
    return extractListingImageUrlsFromText(text, { source: 'jina' }).slice(0, 12);
  } catch {
    return [];
  }
}

/**
 * Ranked gallery URLs for a listing page (property shots ONLY).
 * Never falls back to og:image / Cardyb / microlink — those pull agent portraits.
 */
export async function fetchListingGalleryImages(listingUrl) {
  if (!listingUrl) return [];
  const cached = readGalleryCache(listingUrl);
  if (cached.length) return cached;

  const urls = await fetchGalleryViaJina(listingUrl);
  const ranked = rankListingPhotoUrls(urls);
  if (ranked.length) {
    writeGalleryCache(listingUrl, ranked);
    if (ranked[0]) writeMicrolinkCache(listingUrl, ranked[0]);
  }
  return ranked;
}

/**
 * Public cover lookup with local cache (best-scored property image).
 */
export async function fetchOgImage(listingUrl) {
  if (!listingUrl) return '';
  const cached = readMicrolinkCache(listingUrl);
  if (cached) return cached;
  const gallery = await fetchListingGalleryImages(listingUrl);
  return gallery[0] || '';
}

/**
 * Pull a real listing photo from the MLS/Zillow URL or address.
 * Never persists stock/Unsplash placeholders onto live listings.
 */
export async function ensureListingCoverUrl(showcase, { skipStored = false } = {}) {
  if (!skipStored) {
    const existing = resolveListingCoverUrl(showcase);
    if (existing && !isStockPlaceholderUrl(existing)) return existing;
  }

  const photos = await loadPropertyPhotos(showcase);
  const galleryUrls = rankListingPhotoUrls(
    (photos || []).map((p) => usableUrl(p?.image_url || p?.url)).filter(Boolean),
  );
  for (const candidate of galleryUrls) {
    const usableGallery = await rehostOrEmpty(candidate);
    if (usableGallery) {
      await persistThumbnail(showcase.id, usableGallery);
      return usableGallery;
    }
  }

  const mls = usableUrl(showcase?.mls_link);
  // Only look up covers from a real listing URL — never invent a Zillow search
  // from a QA title like "QA Test Home 1" (that sprayed stock/wrong photos).
  if (!(mls && /^https?:\/\//i.test(mls))) return '';

  const cover = await fetchOgImage(mls);
  if (!cover || isStockPlaceholderUrl(cover)) return '';

  const hosted = await rehostListingPhoto(cover);
  if (!hosted) return '';
  await persistThumbnail(showcase.id, hosted);
  return hosted;
}
