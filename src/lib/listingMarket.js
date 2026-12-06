import { differenceInDays, format, subDays, parseISO, isValid } from 'date-fns';

/** Scraped days_on_market above this is treated as junk when deriving listed_date. */
const MAX_SCRAPE_DOM = 365;

export function normalizeListedDate(value) {
  if (!value && value !== 0) return null;
  if (typeof value === 'number' && Number.isFinite(value) && value >= 0) {
    if (value > MAX_SCRAPE_DOM) return null;
    return format(subDays(new Date(), Math.round(value)), 'yyyy-MM-dd');
  }
  const raw = String(value).trim();
  // Numeric string like "1059" from a bad scrape — not a calendar date.
  if (/^\d{1,4}$/.test(raw)) {
    const n = Number(raw);
    if (n > MAX_SCRAPE_DOM) return null;
    return format(subDays(new Date(), Math.round(n)), 'yyyy-MM-dd');
  }
  const parsed = parseISO(raw.slice(0, 10));
  return parsed && isValid(parsed) ? format(parsed, 'yyyy-MM-dd') : null;
}

export function resolveListedDate({ listedDate, daysOnMarket } = {}) {
  const fromDate = normalizeListedDate(listedDate);
  if (fromDate) return fromDate;
  const dom =
    typeof daysOnMarket === 'number' && daysOnMarket >= 0 && daysOnMarket <= MAX_SCRAPE_DOM
      ? daysOnMarket
      : null;
  return normalizeListedDate(dom);
}

/**
 * Realtor listing cards: always show days since the home was added to HapSTR.
 * MLS listed_date produced confusing badges (e.g. "92d on market" next to
 * "Added Nov 21") — realtors trust "Xd on HapSTR" matching the added date.
 */
export function computeDaysOnMarket(showcase) {
  const created = showcase?.created_date ? new Date(showcase.created_date) : null;
  if (created && !Number.isNaN(created.getTime())) {
    return {
      days: Math.max(0, differenceInDays(new Date(), created)),
      source: 'hapstr',
    };
  }
  return { days: null, source: null };
}

export function daysOnMarketLabel(showcase) {
  const { days } = computeDaysOnMarket(showcase);
  if (days == null) return null;
  return `${days}d on HapSTR`;
}
