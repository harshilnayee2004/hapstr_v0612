export type ParsedListing = {
  title: string | null;
  address: string | null;
  description: string | null;
  price: string | null;
  beds: number | null;
  baths: number | null;
  sqft: number | null;
  lat: number | null;
  lng: number | null;
  days_on_market: number | null;
  listed_date: string | null;
  property_type: string | null;
  year_built: number | null;
  hoa_fee: string | null;
  cover_image: string | null;
  images: string[];
  blocked?: boolean;
  needs_enrichment?: boolean;
  zpid?: string | null;
};

const BLOCKED_MARKERS = [
  'px-captcha',
  'access to this page has been denied',
  'request blocked',
  'cf-browser-verification',
  'just a moment...',
  'press & hold to confirm',
  'your request could not be processed',
  'kpsdk',
  'unblockrequest',
];

const STREET_SUFFIXES = new Set([
  'ave', 'avenue', 'st', 'street', 'rd', 'road', 'dr', 'drive', 'ln', 'lane',
  'blvd', 'boulevard', 'ct', 'court', 'pl', 'place', 'way', 'cir', 'circle',
  'pkwy', 'parkway', 'ter', 'terrace', 'hwy', 'highway', 'trl', 'trail',
]);

function getMeta(html: string, attr: string, value: string): string | null {
  const regex = new RegExp(
    `<meta[^>]+(?:${attr})=["']${value}["'][^>]+content=["']([^"']+)["']|<meta[^>]+content=["']([^"']+)["'][^>]+(?:${attr})=["']${value}["']`,
    'i',
  );
  const m = html.match(regex);
  return m ? (m[1] || m[2] || '').trim() : null;
}

function decodeHtml(value: string): string {
  return value
    .replace(/&amp;/g, '&')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/\s+/g, ' ')
    .trim();
}

function parseIsoDate(value: unknown): string | null {
  if (!value || typeof value !== 'string') return null;
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return null;
  return d.toISOString().slice(0, 10);
}

function listedDateFromDays(days: number | null): string | null {
  if (days == null || !Number.isFinite(days) || days < 0) return null;
  const d = new Date();
  d.setDate(d.getDate() - Math.round(days));
  return d.toISOString().slice(0, 10);
}

function formatPrice(value: unknown): string | null {
  if (value == null) return null;
  if (typeof value === 'string') {
    const trimmed = value.trim();
    if (!trimmed) return null;
    if (/^\$/.test(trimmed)) return trimmed;
    const digits = trimmed.replace(/[^\d.]/g, '');
    const num = Number(digits);
    if (Number.isFinite(num) && num > 0) {
      return `$${Math.round(num).toLocaleString('en-US')}`;
    }
    return trimmed;
  }
  const num = Number(value);
  if (Number.isFinite(num) && num > 0) {
    return `$${Math.round(num).toLocaleString('en-US')}`;
  }
  return null;
}

function formatHoaFee(value: unknown): string | null {
  if (value == null) return null;
  if (typeof value === 'string') {
    const trimmed = value.trim();
    if (!trimmed) return null;
    if (/\/\s*mo/i.test(trimmed)) return trimmed;
    const formatted = formatPrice(trimmed);
    return formatted ? `${formatted}/mo` : trimmed;
  }
  const num = Number(value);
  if (Number.isFinite(num) && num >= 0) {
    return num === 0 ? '$0/mo' : `$${Math.round(num).toLocaleString('en-US')}/mo`;
  }
  return null;
}

function parseNumber(value: unknown): number | null {
  if (value == null) return null;
  const num = Number(String(value).replace(/[^\d.]/g, ''));
  return Number.isFinite(num) ? num : null;
}

function isDirectImageUrl(url: string): boolean {
  if (!url || !url.startsWith('http')) return false;
  const path = url.split('?')[0];
  if (/\.(jpg|jpeg|png|webp)$/i.test(path)) return true;
  return /zillowstatic\.com|rdcpix\.com|cdn-redfin\.com|cloudfront\.net|realtor\.com\/images/i.test(url);
}

function collectImages(html: string, getMetaFn: typeof getMeta): string[] {
  const images = new Set<string>();

  const ogImage = getMetaFn(html, 'property', 'og:image') || getMetaFn(html, 'name', 'og:image');
  if (ogImage) images.add(ogImage);

  for (const m of html.matchAll(/<meta[^>]+(?:property|name)=["']og:image["'][^>]+content=["']([^"']+)["']/gi)) {
    if (m[1]) images.add(m[1]);
  }
  for (const m of html.matchAll(/<meta[^>]+content=["']([^"']+)["'][^>]+(?:property|name)=["']og:image["']/gi)) {
    if (m[1]) images.add(m[1]);
  }

  const twitterImg = getMetaFn(html, 'name', 'twitter:image') || getMetaFn(html, 'property', 'twitter:image');
  if (twitterImg) images.add(twitterImg);

  const imgPatterns = [
    /https:\/\/photos\.zillowstatic\.com\/fp\/[a-zA-Z0-9_\-]+\.[a-z]+/g,
    /https:\/\/ssl\.cdn-redfin\.com\/photo\/[^\s"']+/g,
    /https:\/\/ap\.rdcpix\.com\/[^\s"']+/g,
    /https:\/\/[a-zA-Z0-9\-.]+\.cloudfront\.net\/[^\s"'&]+\.(?:jpg|jpeg|png|webp)/gi,
  ];
  for (const pattern of imgPatterns) {
    for (const m of html.matchAll(pattern)) {
      const u = m[0].split('?')[0];
      if (u) images.add(u);
    }
  }

  return [...images].filter(isDirectImageUrl).slice(0, 30);
}

function formatPostalAddress(address: Record<string, unknown> | null | undefined): string | null {
  if (!address || typeof address !== 'object') return null;
  const street = address.streetAddress || address.street;
  const city = address.addressLocality || address.city;
  const state = address.addressRegion || address.state;
  const zip = address.postalCode || address.zip;
  const parts = [street, city, state && zip ? `${state} ${zip}` : state || zip].filter(Boolean);
  return parts.length ? String(parts.join(', ')) : null;
}

function walkJsonLd(node: unknown, visit: (obj: Record<string, unknown>) => void) {
  if (!node || typeof node !== 'object') return;
  if (Array.isArray(node)) {
    node.forEach((item) => walkJsonLd(item, visit));
    return;
  }
  visit(node as Record<string, unknown>);
  for (const value of Object.values(node as Record<string, unknown>)) {
    if (value && typeof value === 'object') walkJsonLd(value, visit);
  }
}

function extractFromJsonLd(html: string): Partial<ParsedListing> {
  const result: Partial<ParsedListing> = {};
  const jsonLdMatches = [...html.matchAll(/<script[^>]+type=["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi)];

  for (const m of jsonLdMatches) {
    try {
      const data = JSON.parse(m[1]);
      walkJsonLd(data, (obj) => {
        if (!result.address) {
          result.address = formatPostalAddress(obj.address as Record<string, unknown>)
            || (typeof obj.address === 'string' ? obj.address : null);
        }

        if (!result.title && typeof obj.name === 'string') result.title = obj.name;

        if (!result.description && typeof obj.description === 'string') {
          result.description = obj.description;
        }

        if (obj.geo && typeof obj.geo === 'object') {
          const geo = obj.geo as Record<string, unknown>;
          if (result.lat == null) result.lat = parseNumber(geo.latitude ?? geo.lat);
          if (result.lng == null) result.lng = parseNumber(geo.longitude ?? geo.lng);
        }

        if (result.beds == null) {
          result.beds = parseNumber(obj.numberOfBedrooms ?? obj.numberOfRooms ?? obj.bedrooms);
        }
        if (result.baths == null) {
          result.baths = parseNumber(obj.numberOfBathroomsTotal ?? obj.numberOfBathrooms ?? obj.bathrooms);
        }

        const floorSize = obj.floorSize as Record<string, unknown> | undefined;
        if (result.sqft == null) {
          result.sqft = parseNumber(floorSize?.value ?? obj.livingArea ?? obj.sqft);
        }

        const offers = obj.offers as Record<string, unknown> | Array<Record<string, unknown>> | undefined;
        if (!result.price && offers) {
          const offer = Array.isArray(offers) ? offers[0] : offers;
          result.price = formatPrice(offer?.price ?? offer?.lowPrice ?? offer?.highPrice);
        }

        if (!result.price) result.price = formatPrice(obj.price);

        if (obj.image) {
          const imgs = result.images || [];
          const add = (url: unknown) => {
            if (typeof url === 'string' && isDirectImageUrl(url)) imgs.push(url);
          };
          if (typeof obj.image === 'string') add(obj.image);
          else if (Array.isArray(obj.image)) {
            obj.image.forEach((item) => {
              if (typeof item === 'string') add(item);
              else if (item && typeof item === 'object' && 'url' in item) add((item as { url: string }).url);
            });
          } else if (typeof obj.image === 'object' && obj.image && 'url' in obj.image) {
            add((obj.image as { url: string }).url);
          }
          result.images = imgs;
        }

        const posted = parseIsoDate(obj.datePosted ?? obj.dateListed ?? obj.listingDate ?? obj.availabilityStarts);
        if (!result.listed_date && posted) result.listed_date = posted;
      });
    } catch {
      /* skip invalid JSON-LD */
    }
  }

  return result;
}

function extractFromEmbeddedJson(html: string): Partial<ParsedListing> {
  const result: Partial<ParsedListing> = {};

  const scriptPatterns = [
    /__NEXT_DATA__[^>]*>([\s\S]*?)<\/script>/i,
    /window\.__INITIAL_STATE__\s*=\s*({[\s\S]*?});/i,
    /"hdpApolloPreloadedData"\s*:\s*({[\s\S]*?})\s*,\s*"/i,
  ];

  for (const pattern of scriptPatterns) {
    const match = html.match(pattern);
    if (!match?.[1]) continue;
    try {
      const jsonText = match[1].trim();
      walkJsonLd(JSON.parse(jsonText), (obj) => {
        if (!result.address) {
          result.address = formatPostalAddress(obj.address as Record<string, unknown>)
            || (typeof obj.streetAddress === 'string' ? obj.streetAddress : null)
            || (typeof obj.fullAddress === 'string' ? obj.fullAddress : null);
        }
        if (!result.title && typeof obj.streetAddress === 'string' && typeof obj.city === 'string') {
          result.address = result.address || [obj.streetAddress, obj.city, obj.state, obj.zipcode].filter(Boolean).join(', ');
        }
        if (result.beds == null) result.beds = parseNumber(obj.bedrooms ?? obj.beds ?? obj.numBedroom);
        if (result.baths == null) result.baths = parseNumber(obj.bathrooms ?? obj.baths ?? obj.numBathroom);
        if (result.sqft == null) {
          result.sqft = parseNumber(obj.livingArea ?? obj.sqft ?? obj.livingAreaValue ?? obj.buildingArea);
        }
        if (!result.price) {
          result.price = formatPrice(obj.price ?? obj.listPrice ?? obj.unformattedPrice ?? obj.listingPrice);
        }
        if (result.lat == null) result.lat = parseNumber(obj.latitude ?? obj.lat);
        if (result.lng == null) result.lng = parseNumber(obj.longitude ?? obj.lng ?? obj.lon);
        if (!result.listed_date) {
          result.listed_date = parseIsoDate(obj.listingDate ?? obj.datePosted ?? obj.dateSold);
        }
        if (result.days_on_market == null) {
          result.days_on_market = parseNumber(obj.daysOnZillow ?? obj.daysOnMarket ?? obj.timeOnMarket);
        }
        if (!result.property_type) {
          result.property_type = typeof obj.homeType === 'string' ? obj.homeType
            : typeof obj.propertyType === 'string' ? obj.propertyType
            : typeof obj.homeStatus === 'string' ? obj.homeStatus
            : null;
        }
        if (result.year_built == null) {
          result.year_built = parseNumber(obj.yearBuilt ?? obj.year_built ?? obj.builtYear);
        }
        if (!result.hoa_fee) {
          result.hoa_fee = formatHoaFee(
            obj.hoaFee ?? obj.monthlyHoa ?? obj.hoaFeeAmount ?? obj.associationFee ?? obj.monthlyHoaFee,
          );
        }
      });
    } catch {
      /* skip */
    }
  }

  // Inline JSON key patterns common on listing sites
  const inlinePatterns: Array<[keyof ParsedListing, RegExp]> = [
    ['beds', /"bedrooms?"\s*:\s*(\d+)/i],
    ['baths', /"bathrooms?"\s*:\s*([\d.]+)/i],
    ['sqft', /"livingArea(?:Value)?"\s*:\s*(\d+)/i],
    ['price', /"(?:price|listPrice|unformattedPrice)"\s*:\s*(\d+)/i],
    ['lat', /"latitude"\s*:\s*(-?\d+\.\d+)/i],
    ['lng', /"longitude"\s*:\s*(-?\d+\.\d+)/i],
    ['days_on_market', /"daysOnZillow"\s*:\s*(\d+)/i],
    ['days_on_market', /"daysOnMarket"\s*:\s*(\d+)/i],
    ['year_built', /"yearBuilt"\s*:\s*(\d{4})/i],
    ['hoa_fee', /"monthlyHoa(?:Fee)?"\s*:\s*(\d+)/i],
    ['hoa_fee', /"hoaFee(?:Amount)?"\s*:\s*(\d+)/i],
  ];

  for (const [field, pattern] of inlinePatterns) {
    const match = html.match(pattern);
    if (!match?.[1]) continue;
    if (field === 'price' && !result.price) result.price = formatPrice(match[1]);
    else if (field === 'beds' && result.beds == null) result.beds = parseNumber(match[1]);
    else if (field === 'baths' && result.baths == null) result.baths = parseNumber(match[1]);
    else if (field === 'sqft' && result.sqft == null) result.sqft = parseNumber(match[1]);
    else if (field === 'lat' && result.lat == null) result.lat = parseNumber(match[1]);
    else if (field === 'lng' && result.lng == null) result.lng = parseNumber(match[1]);
    else if (field === 'days_on_market' && result.days_on_market == null) {
      result.days_on_market = parseNumber(match[1]);
    } else if (field === 'year_built' && result.year_built == null) {
      result.year_built = parseNumber(match[1]);
    } else if (field === 'hoa_fee' && !result.hoa_fee) {
      result.hoa_fee = formatHoaFee(match[1]);
    }
  }

  return result;
}

function extractFromText(html: string, ogTitle: string | null): Partial<ParsedListing> {
  const text = decodeHtml(html.replace(/<script[\s\S]*?<\/script>/gi, ' ').replace(/<[^>]+>/g, ' '));
  const result: Partial<ParsedListing> = {};

  if (ogTitle) {
    const titleClean = decodeHtml(ogTitle.split('|')[0].split(' - ')[0].trim());
    if (titleClean && !/^\$/.test(titleClean)) result.title = titleClean;

    const priceInTitle = ogTitle.match(/\$[\d,]+(?:\.\d{2})?/);
    if (priceInTitle) result.price = priceInTitle[0];

    const addressLike = ogTitle.match(/\d+\s+[^|,]+,\s*[A-Za-z .]+,\s*[A-Z]{2}\s*\d{5}/);
    if (addressLike) result.address = addressLike[0].trim();
  }

  if (!result.price) {
    const priceMatch = text.match(/\$\s*([\d,]{3,}(?:\.\d{2})?)/);
    if (priceMatch) result.price = formatPrice(priceMatch[1]);
  }

  if (result.beds == null) {
    const bedMatch = text.match(/(\d+)\s*(?:bd|beds?|bedrooms?)\b/i);
    if (bedMatch) result.beds = parseNumber(bedMatch[1]);
  }
  if (result.baths == null) {
    const bathMatch = text.match(/([\d.]+)\s*(?:ba|baths?|bathrooms?)\b/i);
    if (bathMatch) result.baths = parseNumber(bathMatch[1]);
  }
  if (result.sqft == null) {
    const sqftMatch = text.match(/([\d,]+)\s*(?:sq\.?\s*ft|sqft|square feet)\b/i);
    if (sqftMatch) result.sqft = parseNumber(sqftMatch[1]);
  }

  if (!result.address) {
    const addressMatch = text.match(/\d+\s+[A-Za-z0-9.'\-\s]+,\s*[A-Za-z .'-]+,\s*[A-Z]{2}\s+\d{5}(?:-\d{4})?/);
    if (addressMatch) result.address = addressMatch[0].trim();
  }

  return result;
}

function extractDaysOnMarket(html: string): number | null {
  const patterns = [
    /(\d+)\s+days?\s+on\s+Zillow/i,
    /(\d+)\s+days?\s+on\s+Realtor(?:\.com)?/i,
    /(\d+)\s+days?\s+on\s+Redfin/i,
    /(\d+)\s+days?\s+on\s+Trulia/i,
    /days?\s+on\s+(?:the\s+)?market[^0-9]{0,24}(\d+)/i,
    /time\s+on\s+(?:the\s+)?market[^0-9]{0,24}(\d+)/i,
    /(\d+)\s+days?\s+on\s+(?:the\s+)?market/i,
    /days?\s+on\s+site[^0-9]{0,16}(\d+)/i,
    /"daysOnZillow"\s*:\s*(\d+)/i,
    /"timeOnZillow"\s*:\s*(\d+)/i,
    /"daysOnMarket"\s*:\s*(\d+)/i,
    /"timeOnMarket"\s*:\s*(\d+)/i,
    /"days_on_market"\s*:\s*(\d+)/i,
  ];

  for (const pattern of patterns) {
    const match = html.match(pattern);
    if (match?.[1]) {
      const days = Number(match[1]);
      if (Number.isFinite(days) && days >= 0) return days;
    }
  }
  return null;
}

function buildTitle(fields: Partial<ParsedListing>): string | null {
  if (fields.title && !isBlockedText(fields.title)) return fields.title;
  if (fields.beds != null && fields.address) {
    const city = fields.address.split(',').slice(-2)[0]?.trim();
    return `${fields.beds}BR Home${city ? ` in ${city}` : ''}`;
  }
  if (fields.address) {
    const street = fields.address.split(',')[0]?.trim();
    if (street) return street;
  }
  return null;
}

export function isBlockedText(value: string | null | undefined): boolean {
  if (!value) return false;
  const lower = value.toLowerCase();
  return BLOCKED_MARKERS.some((marker) => lower.includes(marker));
}

export function isBlockedPage(html: string): boolean {
  if (!html || html.length < 400) return true;
  const lower = html.toLowerCase();
  return BLOCKED_MARKERS.some((marker) => lower.includes(marker));
}

export function sanitizeDescription(value: string | null | undefined): string | null {
  if (!value || isBlockedText(value)) return null;
  const trimmed = decodeHtml(value).trim();
  return trimmed.length >= 20 ? trimmed : null;
}

function slugTokenToWord(token: string): string {
  if (/^\d+$/.test(token)) return token;
  if (STREET_SUFFIXES.has(token.toLowerCase())) {
    const map: Record<string, string> = {
      ave: 'Ave', avenue: 'Ave', st: 'St', street: 'St', rd: 'Rd', road: 'Rd',
      dr: 'Dr', drive: 'Dr', ln: 'Ln', lane: 'Ln', blvd: 'Blvd', boulevard: 'Blvd',
      ct: 'Ct', court: 'Ct', pl: 'Pl', place: 'Pl', way: 'Way', cir: 'Cir', circle: 'Cir',
      pkwy: 'Pkwy', parkway: 'Pkwy', ter: 'Ter', terrace: 'Ter', hwy: 'Hwy', highway: 'Hwy',
      trl: 'Trl', trail: 'Trl',
    };
    return map[token.toLowerCase()] || token.charAt(0).toUpperCase() + token.slice(1).toLowerCase();
  }
  return token.charAt(0).toUpperCase() + token.slice(1).toLowerCase();
}

function normalizeListingSlug(slug: string): string {
  return slug
    .replace(/_M\d+$/i, '')
    .replace(/_zpid$/i, '')
    .replace(/^M\d+$/i, '')
    .replace(/_/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-|-$/g, '');
}

function slugToAddress(slug: string): string | null {
  const normalized = normalizeListingSlug(slug);
  if (!normalized || /^M\d+$/i.test(normalized)) return null;

  const parts = normalized.split('-').filter(Boolean);
  if (parts.length < 3) return null;

  let zip: string | null = null;
  let state: string | null = null;
  let cityParts: string[] = [];
  let streetParts = [...parts];

  if (/^\d{5}(?:-\d{4})?$/.test(streetParts[streetParts.length - 1])) {
    zip = streetParts.pop() || null;
  }
  if (streetParts.length > 0 && /^[A-Z]{2}$/i.test(streetParts[streetParts.length - 1])) {
    state = (streetParts.pop() || '').toUpperCase();
  }

  while (streetParts.length > 0) {
    const candidate = streetParts[streetParts.length - 1];
    if (STREET_SUFFIXES.has(candidate.toLowerCase())) break;
    cityParts.unshift(streetParts.pop() || '');
  }

  if (streetParts.length === 0 && cityParts.length > 0) {
    streetParts = [cityParts.pop() || ''];
  }

  const street = streetParts.map(slugTokenToWord).join(' ');
  const city = cityParts.map(slugTokenToWord).join(' ');
  const segments = [street, city, state && zip ? `${state} ${zip}` : state || zip].filter(Boolean);
  return segments.length ? segments.join(', ') : null;
}

export function parseAddressFromListingUrl(url: string): Partial<ParsedListing> {
  try {
    const parsedUrl = new URL(url);
    const zillowMatch = parsedUrl.pathname.match(/\/homedetails\/([^/]+)\/(\d+)_zpid/i);
    if (zillowMatch) {
      const address = slugToAddress(zillowMatch[1]);
      return { address, zpid: zillowMatch[2] };
    }

    const redfinMatch = parsedUrl.pathname.match(/\/([^/]+)\/home\/(\d+)/i);
    if (redfinMatch) {
      const address = slugToAddress(redfinMatch[1]);
      return { address };
    }

    const realtorMatch = parsedUrl.pathname.match(/\/realestateandhomes-detail\/([^/]+)/i);
    if (realtorMatch) {
      const slug = realtorMatch[1];
      if (!/^M\d+$/i.test(slug)) {
        const address = slugToAddress(slug);
        if (address) return { address };
      }
    }
  } catch {
    /* invalid URL */
  }
  return {};
}

export function mapLlmListingResult(result: Record<string, unknown>): Partial<ParsedListing> {
  const fromPhotos = Array.isArray(result.photos)
    ? result.photos
      .map((p) => {
        if (typeof p === 'string') return p;
        if (typeof p === 'object' && p && 'url' in p) return String((p as { url: string }).url);
        return null;
      })
      .filter((u): u is string => Boolean(u && isDirectImageUrl(u)))
    : [];
  const fromImages = Array.isArray(result.images)
    ? result.images
      .map((p) => (typeof p === 'string' ? p : null))
      .filter((u): u is string => Boolean(u && isDirectImageUrl(u)))
    : [];
  const photos = [...new Set([...fromPhotos, ...fromImages])];
  const coverFromLlm = typeof result.cover_photo_url === 'string' && isDirectImageUrl(result.cover_photo_url)
    ? result.cover_photo_url
    : typeof result.cover_image === 'string' && isDirectImageUrl(result.cover_image)
      ? result.cover_image
      : null;

  return {
    title: typeof result.title === 'string' ? result.title : null,
    address: typeof result.address === 'string' ? result.address : null,
    description: typeof result.description === 'string' ? result.description : null,
    price: formatPrice(result.price),
    beds: parseNumber(result.beds),
    baths: parseNumber(result.baths),
    sqft: parseNumber(result.sqft),
    lat: parseNumber(result.lat),
    lng: parseNumber(result.lng),
    days_on_market: parseNumber(result.days_on_market),
    listed_date: typeof result.listed_date === 'string' ? result.listed_date : null,
    property_type: typeof result.property_type === 'string' ? result.property_type : null,
    year_built: parseNumber(result.year_built),
    hoa_fee: formatHoaFee(result.hoa_fee),
    cover_image: coverFromLlm || photos[0] || null,
    images: coverFromLlm && !photos.includes(coverFromLlm) ? [coverFromLlm, ...photos] : photos,
  };
}

export function needsFieldEnrichment(parsed: Partial<ParsedListing>): boolean {
  const missingTextFields = !parsed.price
    || parsed.beds == null
    || parsed.baths == null
    || parsed.sqft == null
    || !sanitizeDescription(parsed.description);
  const missingCoords = parsed.lat == null || parsed.lng == null;
  const missingCover = !parsed.cover_image && !(parsed.images || []).length;
  return missingTextFields || missingCoords || missingCover;
}

export function hasMinimalListingData(parsed: Partial<ParsedListing>): boolean {
  const address = parsed.address?.trim();
  if (!address) return false;

  const hasPrice = Boolean(parsed.price);
  const hasBeds = parsed.beds != null;
  const hasBaths = parsed.baths != null;
  const hasSqft = parsed.sqft != null;
  const hasDescription = Boolean(sanitizeDescription(parsed.description));
  const hasImages = (parsed.images || []).length > 0;
  const hasTitle = Boolean(parsed.title && parsed.title.length > 5 && !isBlockedText(parsed.title));

  return hasPrice || hasBeds || hasBaths || hasSqft || hasDescription || hasImages || hasTitle;
}

export function mergeListingData(...sources: Array<Partial<ParsedListing>>): ParsedListing {
  const merged: ParsedListing = {
    title: null,
    address: null,
    description: null,
    price: null,
    beds: null,
    baths: null,
    sqft: null,
    lat: null,
    lng: null,
    days_on_market: null,
    listed_date: null,
    property_type: null,
    year_built: null,
    hoa_fee: null,
    cover_image: null,
    images: [],
    zpid: null,
  };

  for (const source of sources) {
    if (!source) continue;
    if (source.title && !isBlockedText(source.title)) merged.title = source.title;
    if (source.address) merged.address = source.address;
    const description = sanitizeDescription(source.description);
    if (description) merged.description = description;
    if (source.price) merged.price = source.price;
    if (source.beds != null) merged.beds = source.beds;
    if (source.baths != null) merged.baths = source.baths;
    if (source.sqft != null) merged.sqft = source.sqft;
    if (source.lat != null) merged.lat = source.lat;
    if (source.lng != null) merged.lng = source.lng;
    if (source.days_on_market != null) merged.days_on_market = source.days_on_market;
    if (source.listed_date) merged.listed_date = source.listed_date;
    if (source.property_type) merged.property_type = source.property_type;
    if (source.year_built != null) merged.year_built = source.year_built;
    if (source.hoa_fee) merged.hoa_fee = source.hoa_fee;
    if (source.cover_image && isDirectImageUrl(source.cover_image)) merged.cover_image = source.cover_image;
    if (source.zpid) merged.zpid = source.zpid;
    if (source.images?.length) {
      for (const image of source.images) {
        if (isDirectImageUrl(image) && !merged.images.includes(image)) merged.images.push(image);
      }
    }
  }

  merged.title = buildTitle(merged) || merged.title;
  merged.images = merged.images.slice(0, 30);
  return merged;
}

export function parseListingHtml(html: string): ParsedListing {
  const ogTitle = getMeta(html, 'property', 'og:title') || getMeta(html, 'name', 'og:title');
  const ogDescription = getMeta(html, 'property', 'og:description') || getMeta(html, 'name', 'description');
  const coverImage = getMeta(html, 'property', 'og:image') || getMeta(html, 'name', 'og:image');

  const merged: Partial<ParsedListing> = {
    ...extractFromText(html, ogTitle),
    ...extractFromEmbeddedJson(html),
    ...extractFromJsonLd(html),
  };

  const images = collectImages(html, getMeta);
  if (merged.images?.length) {
    for (const url of merged.images) {
      if (!images.includes(url)) images.unshift(url);
    }
  }

  const daysOnMarket = merged.days_on_market ?? extractDaysOnMarket(html);
  const listedDate = merged.listed_date || listedDateFromDays(daysOnMarket ?? null);

  return {
    title: buildTitle(merged) || (ogTitle && !isBlockedText(ogTitle) ? ogTitle : null),
    address: merged.address || null,
    description: sanitizeDescription(merged.description || ogDescription),
    price: merged.price || null,
    beds: merged.beds ?? null,
    baths: merged.baths ?? null,
    sqft: merged.sqft ?? null,
    lat: merged.lat ?? null,
    lng: merged.lng ?? null,
    days_on_market: daysOnMarket,
    listed_date: listedDate,
    property_type: merged.property_type || null,
    year_built: merged.year_built ?? null,
    hoa_fee: merged.hoa_fee || null,
    cover_image: coverImage && isDirectImageUrl(coverImage) ? coverImage : null,
    images,
  };
}

export async function geocodeAddress(address: string, timeoutMs = 5000): Promise<{ lat: number; lng: number } | null> {
  const queries = [
    address,
    `${address}, USA`,
    address.replace(/,\s*(\d{5})(?:-\d{4})?/, ', $1, United States'),
  ];

  for (const query of [...new Set(queries)]) {
    const coords = await geocodeQuery(query, timeoutMs);
    if (coords) return coords;
  }
  return null;
}

async function geocodeQuery(query: string, timeoutMs: number): Promise<{ lat: number; lng: number } | null> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(
      `https://nominatim.openstreetmap.org/search?format=json&limit=1&countrycodes=us&q=${encodeURIComponent(query)}`,
      {
        headers: { 'User-Agent': 'Hapstr/1.0 (listing-import)' },
        signal: controller.signal,
      },
    );
    if (!res.ok) return null;
    const rows = await res.json();
    const first = rows?.[0];
    if (!first?.lat || !first?.lon) return null;
    const lat = Number(first.lat);
    const lng = Number(first.lon);
    if (!Number.isFinite(lat) || !Number.isFinite(lng)) return null;
    return { lat, lng };
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}
