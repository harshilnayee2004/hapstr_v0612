/**
 * Infer visitor geography from browser locale + timezone.
 * Used when IP geo is unavailable — good enough for country/region admin charts.
 */

const TIMEZONE_GEO = {
  'America/Los_Angeles': { country: 'US', state: 'CA' },
  'America/San_Francisco': { country: 'US', state: 'CA' },
  'America/Vancouver': { country: 'CA', state: 'BC' },
  'America/Denver': { country: 'US', state: 'CO' },
  'America/Phoenix': { country: 'US', state: 'AZ' },
  'America/Chicago': { country: 'US', state: 'IL' },
  'America/New_York': { country: 'US', state: 'NY' },
  'America/Toronto': { country: 'CA', state: 'ON' },
  'America/Montreal': { country: 'CA', state: 'QC' },
  'America/Mexico_City': { country: 'MX', state: 'CDMX' },
  'America/Sao_Paulo': { country: 'BR', state: 'SP' },
  'America/Buenos_Aires': { country: 'AR', state: 'BA' },
  'America/Bogota': { country: 'CO', state: '' },
  'America/Lima': { country: 'PE', state: '' },
  'America/Santiago': { country: 'CL', state: '' },
  'Europe/London': { country: 'GB', state: '' },
  'Europe/Dublin': { country: 'IE', state: '' },
  'Europe/Paris': { country: 'FR', state: '' },
  'Europe/Berlin': { country: 'DE', state: '' },
  'Europe/Amsterdam': { country: 'NL', state: '' },
  'Europe/Madrid': { country: 'ES', state: '' },
  'Europe/Rome': { country: 'IT', state: '' },
  'Europe/Zurich': { country: 'CH', state: '' },
  'Europe/Stockholm': { country: 'SE', state: '' },
  'Europe/Warsaw': { country: 'PL', state: '' },
  'Europe/Athens': { country: 'GR', state: '' },
  'Europe/Moscow': { country: 'RU', state: '' },
  'Europe/Istanbul': { country: 'TR', state: '' },
  'Asia/Tokyo': { country: 'JP', state: '' },
  'Asia/Seoul': { country: 'KR', state: '' },
  'Asia/Shanghai': { country: 'CN', state: '' },
  'Asia/Hong_Kong': { country: 'HK', state: '' },
  'Asia/Taipei': { country: 'TW', state: '' },
  'Asia/Singapore': { country: 'SG', state: '' },
  'Asia/Kolkata': { country: 'IN', state: '' },
  'Asia/Dubai': { country: 'AE', state: '' },
  'Asia/Bangkok': { country: 'TH', state: '' },
  'Asia/Jakarta': { country: 'ID', state: '' },
  'Asia/Manila': { country: 'PH', state: '' },
  'Australia/Sydney': { country: 'AU', state: 'NSW' },
  'Australia/Melbourne': { country: 'AU', state: 'VIC' },
  'Pacific/Auckland': { country: 'NZ', state: '' },
  'Africa/Johannesburg': { country: 'ZA', state: '' },
  'Africa/Lagos': { country: 'NG', state: '' },
  'Africa/Cairo': { country: 'EG', state: '' },
};

function countryFromLocale(locale) {
  if (!locale || typeof locale !== 'string') return null;
  const parts = locale.replace('_', '-').split('-');
  const last = parts[parts.length - 1];
  if (/^[A-Za-z]{2}$/.test(last)) return last.toUpperCase();
  return null;
}

function countryFromTimezone(timezone, locale) {
  if (!timezone) return null;
  if (TIMEZONE_GEO[timezone]) return TIMEZONE_GEO[timezone];

  // Continent/City fallback heuristics for unlisted zones
  if (timezone.startsWith('America/')) {
    if (timezone.includes('Argentina')) return { country: 'AR', state: '' };
    if (timezone.includes('Mexico')) return { country: 'MX', state: '' };
    if (timezone.includes('Canada') || /Toronto|Vancouver|Montreal|Edmonton|Winnipeg|Halifax/.test(timezone)) {
      return { country: 'CA', state: '' };
    }
    return { country: 'US', state: '' };
  }
  if (timezone.startsWith('Europe/')) {
    return { country: countryFromLocale(locale) || 'GB', state: '' };
  }
  if (timezone.startsWith('Asia/')) {
    const city = timezone.split('/')[1] || '';
    const known = TIMEZONE_GEO[`Asia/${city}`];
    if (known) return known;
  }
  if (timezone.startsWith('Australia/')) return { country: 'AU', state: '' };
  return null;
}

/**
 * @returns {{ country: string, state: string, city: string, timezone: string, locale: string }}
 */
export function detectVisitorGeo() {
  let timezone = '';
  let locale = '';
  try {
    timezone = Intl.DateTimeFormat().resolvedOptions().timeZone || '';
  } catch {
    timezone = '';
  }
  try {
    locale = navigator.language || navigator.languages?.[0] || '';
  } catch {
    locale = '';
  }

  const fromTz = countryFromTimezone(timezone, locale);
  const fromLocale = countryFromLocale(locale);
  const country = fromTz?.country || fromLocale || 'Unknown';
  const state = fromTz?.state || '';

  return {
    country,
    state,
    city: '',
    timezone,
    locale,
  };
}
