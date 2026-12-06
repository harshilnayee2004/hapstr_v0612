import { differenceInDays, parseISO } from 'date-fns';

/** Strip empty / literal "null" strings from listing fields. */
export function cleanListingText(value) {
  if (value == null) return '';
  const text = String(value).trim();
  if (!text || /^null$/i.test(text) || /^undefined$/i.test(text)) return '';
  return text;
}

/** Best available label for a listing in tables, headers, and confirm dialogs.
 * Prefer an edited/custom title when it differs from the street address.
 */
export function listingDisplayTitle(showcase, fallback = 'Untitled listing') {
  const address = cleanListingText(showcase?.address);
  const title = cleanListingText(showcase?.title);
  if (title && title.toLowerCase() !== address.toLowerCase()) return title;
  if (address) return address;
  if (title) return title;
  const city = cleanListingText(showcase?.city);
  const state = cleanListingText(showcase?.state);
  const cityLine = [city, state].filter(Boolean).join(', ');
  if (cityLine) return cityLine;
  return fallback;
}

export function getListingPlatform(mlsLink) {
  if (!mlsLink) return null;
  const url = mlsLink.toLowerCase();
  if (url.includes('zillow')) return 'Zillow';
  if (url.includes('realtor.com')) return 'Realtor.com';
  if (url.includes('redfin')) return 'Redfin';
  if (url.includes('trulia')) return 'Trulia';
  return 'MLS';
}

export function parseListingPrice(price) {
  if (price == null) return null;
  const digits = String(price).replace(/[^\d.]/g, '');
  const value = Number(digits);
  return Number.isFinite(value) && value > 0 ? value : null;
}

export function formatCurrency(value) {
  if (value == null || !Number.isFinite(value)) return null;
  return `$${Math.round(value).toLocaleString()}`;
}

/** Rough PITI-style estimate similar to major listing sites (~0.855% of list price / month). */
export function estimateMonthlyPayment(price) {
  const listPrice = parseListingPrice(price);
  if (!listPrice) return null;
  return Math.round(listPrice * 0.00855);
}

export function resolveMonthlyPayment(showcase) {
  if (showcase?.estimated_monthly_payment) {
    const parsed = parseListingPrice(showcase.estimated_monthly_payment);
    return parsed ?? showcase.estimated_monthly_payment;
  }
  return estimateMonthlyPayment(showcase?.price);
}

export function formatMonthlyPayment(value) {
  if (value == null) return null;
  if (typeof value === 'string') {
    const trimmed = value.trim();
    if (!trimmed) return null;
    const normalized = trimmed.replace(/^Est\.?\s*/i, '').replace(/\/mo\/?$/i, '').trim();
    const amount = parseListingPrice(normalized);
    if (amount) return `Est. ${formatCurrency(amount)}/mo`;
    if (/\/mo/i.test(trimmed)) return trimmed.replace(/\s*\/mo\/?$/i, '/mo').replace(/^Est\.?\s*Est\./i, 'Est.');
    return trimmed;
  }
  const amount = typeof value === 'number' ? value : parseListingPrice(value);
  if (!amount) return null;
  return `Est. ${formatCurrency(amount)}/mo`;
}

export function formatHoaFee(hoaFee) {
  if (hoaFee == null || hoaFee === '') return null;
  if (typeof hoaFee === 'string' && /\/\s*mo/i.test(hoaFee)) return hoaFee;
  const amount = parseListingPrice(hoaFee);
  if (!amount) return String(hoaFee);
  return `${formatCurrency(amount)}/mo`;
}

export function computePricePerSqft(price, sqft) {
  const listPrice = parseListingPrice(price);
  const area = Number(sqft);
  if (!listPrice || !Number.isFinite(area) || area <= 0) return null;
  return Math.round(listPrice / area);
}

export function getDaysOnMarket({ listed_date, created_date } = {}) {
  if (!listed_date) return null;
  const listed = parseISO(String(listed_date).slice(0, 10));
  if (Number.isNaN(listed.getTime())) return null;
  const end = created_date ? new Date(created_date) : new Date();
  return Math.max(0, differenceInDays(end, listed));
}

export function formatDaysOnPlatform(showcase) {
  const days = getDaysOnMarket(showcase);
  if (days == null) return null;
  const platform = getListingPlatform(showcase?.mls_link);
  if (!platform) return `${days} days`;
  return `${days} days on ${platform}`;
}

export function getPreApprovalUrl(mlsLink) {
  const platform = getListingPlatform(mlsLink);
  if (platform === 'Zillow') return 'https://www.zillow.com/homeloans/';
  if (platform === 'Realtor.com') return 'https://www.realtor.com/mortgage/';
  if (platform === 'Redfin') return 'https://www.redfin.com/mortgage-calculator';
  return 'https://www.zillow.com/homeloans/';
}
