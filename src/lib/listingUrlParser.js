const STREET_SUFFIXES = new Set([
  'ave', 'avenue', 'st', 'street', 'rd', 'road', 'dr', 'drive', 'ln', 'lane',
  'blvd', 'boulevard', 'ct', 'court', 'pl', 'place', 'way', 'cir', 'circle',
  'pkwy', 'parkway', 'ter', 'terrace', 'hwy', 'highway', 'trl', 'trail',
]);

function slugTokenToWord(token) {
  if (/^\d+$/.test(token)) return token;
  if (STREET_SUFFIXES.has(token.toLowerCase())) {
    const map = {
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

function normalizeListingSlug(slug) {
  return slug
    .replace(/_M\d+$/i, '')
    .replace(/_zpid$/i, '')
    .replace(/^M\d+$/i, '')
    .replace(/_/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-|-$/g, '');
}

function slugToAddress(slug) {
  const normalized = normalizeListingSlug(slug);
  if (!normalized || /^M\d+$/i.test(normalized)) return null;

  const parts = normalized.split('-').filter(Boolean);
  if (parts.length < 3) return null;

  let zip = null;
  let state = null;
  const cityParts = [];
  let streetParts = [...parts];

  if (/^\d{5}(?:-\d{4})?$/.test(streetParts[streetParts.length - 1])) {
    zip = streetParts.pop();
  }
  if (streetParts.length > 0 && /^[A-Z]{2}$/i.test(streetParts[streetParts.length - 1])) {
    state = (streetParts.pop() || '').toUpperCase();
  }

  while (streetParts.length > 0) {
    const candidate = streetParts[streetParts.length - 1];
    if (STREET_SUFFIXES.has(candidate.toLowerCase())) break;
    cityParts.unshift(streetParts.pop());
  }

  if (streetParts.length === 0 && cityParts.length > 0) {
    streetParts = [cityParts.pop()];
  }

  const street = streetParts.map(slugTokenToWord).join(' ');
  const city = cityParts.map(slugTokenToWord).join(' ');
  const segments = [street, city, state && zip ? `${state} ${zip}` : state || zip].filter(Boolean);
  return segments.length ? segments.join(', ') : null;
}

export function parseAddressFromListingUrl(url) {
  try {
    const parsedUrl = new URL(url);
    const zillowMatch = parsedUrl.pathname.match(/\/homedetails\/([^/]+)\/(\d+)_zpid/i);
    if (zillowMatch) {
      return { address: slugToAddress(zillowMatch[1]), zpid: zillowMatch[2] };
    }

    const redfinMatch = parsedUrl.pathname.match(/\/([^/]+)\/home\/(\d+)/i);
    if (redfinMatch) {
      return { address: slugToAddress(redfinMatch[1]) };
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

export function titleFromAddress(address) {
  if (!address) return null;
  const street = address.split(',')[0]?.trim();
  return street || null;
}
