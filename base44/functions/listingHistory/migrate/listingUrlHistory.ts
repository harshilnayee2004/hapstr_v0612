/**
 * URL-type detection + normalization for ListingURLHistory dedup.
 * Local to this function (bundler cannot reach a shared dir).
 */

export type UrlType =
  | 'Zillow'
  | 'Realtor.com'
  | 'Realtor.ca'
  | 'Zolo'
  | 'Redfin'
  | 'MLS'
  | 'Hapstr'
  | 'Other';

const HOST_TO_TYPE: Record<string, UrlType> = {
  'zillow.com': 'Zillow',
  'realtor.com': 'Realtor.com',
  'realtor.ca': 'Realtor.ca',
  'zolo.ca': 'Zolo',
  'redfin.com': 'Redfin',
};

const TRACKING_PARAMS = [
  'utm_source',
  'utm_medium',
  'utm_campaign',
  'utm_term',
  'utm_content',
  'gclid',
  'fbclid',
  'ref',
  'source',
  'mvt',
  'srpt',
];

export function detectUrlType(url: string): UrlType {
  if (!url) return 'Other';
  const u = url.toLowerCase();
  if (
    /hapstr/.test(u) ||
    /base44\.app/.test(u) ||
    /\/workspace\//.test(u) ||
    /\/open-house\//.test(u)
  ) {
    return 'Hapstr';
  }
  for (const [host, type] of Object.entries(HOST_TO_TYPE)) {
    if (u.includes(host)) return type;
  }
  if (/mls|idx|parlex|flexmls|matrix|crmls|bridgeinteractive/.test(u)) return 'MLS';
  return 'Other';
}

export function normalizeListingUrl(url: string): string {
  if (!url) return '';
  try {
    const u = new URL(url);
    u.host = u.host.toLowerCase().replace(/^www\./, '');
    for (const k of TRACKING_PARAMS) u.searchParams.delete(k);
    const path = u.pathname.replace(/\/+$/, '');
    const search = u.searchParams.toString();
    return `${u.host}${path}${search ? '?' + search : ''}`;
  } catch {
    return String(url).trim().toLowerCase();
  }
}

export function normalizeShareUrl(url: string): string {
  if (!url) return '';
  try {
    const u = new URL(url);
    const tokenMatch =
      u.pathname.match(/\/workspace\/([^/?]+)/) ||
      u.pathname.match(/\/open-house\/([^/?]+)/);
    const token = tokenMatch ? tokenMatch[1] : '';
    const slug = u.searchParams.get('slug') || '';
    return `hapstr:${token}:${slug}`;
  } catch {
    return String(url).trim().toLowerCase();
  }
}

export function normalizeUrl(url: string, type?: UrlType): string {
  const t = type || detectUrlType(url);
  return t === 'Hapstr' ? normalizeShareUrl(url) : normalizeListingUrl(url);
}

/** Reconstruct a share link path from token + slug (host-agnostic for history). */
export function buildSharePath(token: string, slug: string): string {
  const t = token || '';
  const s = slug || '';
  const base = t ? `/workspace/${t}` : '';
  return s && base ? `${base}?slug=${s}` : base;
}