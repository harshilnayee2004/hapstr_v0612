/**
 * Admin dashboard status donuts — pure, node-testable.
 * Shapes match Daisy's AdminDashboardView `statusMixes` contract
 * (see /workspace/hapstr-review/admin-charts/HANDOFF.md). Colours mirror chartTheme.js.
 */
import { isExternalListing } from './adminDashboardMetrics.js';

export const LISTING_STATUS_ROWS = [
  { key: 'active', label: 'Active', color: '#15803D' },
  { key: 'draft', label: 'Draft', color: '#64748B' },
  { key: 'archived', label: 'Archived', hatch: true },
  { key: 'unspecified', label: 'Unspecified', hatch: true },
];

export const LEAD_STATUS_ROWS = [
  { key: 'New', label: 'New', color: '#64748B' },
  { key: 'Engaged', label: 'Engaged', color: '#475569' },
  { key: 'Hot', label: 'Hot', color: '#0F172A' },
  { key: 'Converted', label: 'Converted', color: '#15803D' },
  { key: 'Lost', label: 'Lost', color: '#B91C1C' },
  { key: 'Unspecified', label: 'Unspecified', hatch: true },
];

export const SHOWCASE_FETCH_LIMIT = 500;
export const LEAD_FETCH_LIMIT = 200;

const toMs = (v) => {
  if (v == null || v === '') return NaN;
  const t = v instanceof Date ? v.getTime() : Date.parse(v);
  return Number.isFinite(t) ? t : NaN;
};

function tally(rows, keyOf, presets) {
  const counts = Object.fromEntries(presets.map((p) => [p.key, 0]));
  for (const row of rows) counts[keyOf(row)] += 1;
  return presets.map((p) => ({ ...p, count: counts[p.key] }));
}

const KNOWN_LISTING = new Set(['active', 'draft', 'archived']);
/** Showcase.status → 'active' | 'draft' | 'archived' | 'unspecified' (shared by the donut and the listings table). */
export function normalizeListingStatus(status) {
  const st = String(status ?? '').trim().toLowerCase();
  return KNOWN_LISTING.has(st) ? st : 'unspecified';
}

/**
 * Listings by Showcase.status (current state, not range-bound).
 * Missing / unknown status → Unspecified (never assumed active). Samples and
 * internal owners are excluded. `capped` when the fetched page was full.
 */
export function buildListingStatusMix(showcaseRows = [], matchesInternal = () => false, { fetchLimit = SHOWCASE_FETCH_LIMIT, rawCount } = {}) {
  const rows = Array.isArray(showcaseRows) ? showcaseRows : [];
  const real = rows.filter((s) => isExternalListing(s, matchesInternal));
  const keyOf = (s) => normalizeListingStatus(s?.status);
  return {
    status: 'ready',
    rows: tally(real, keyOf, LISTING_STATUS_ROWS),
    total: real.length,
    capped: (Number.isFinite(rawCount) ? rawCount : rows.length) >= fetchLimit,
    caption: 'Real listings · internal excluded',
    period: 'Now',
  };
}

/**
 * Leads by BuyerLead.status, created inside the selected range (`since`, null = all).
 * Missing / unknown status → Unspecified. Internal accounts excluded.
 * `capped` when the source fetch hit its limit (counts are then a lower bound).
 */
export function buildLeadStatusMix(leads = [], {
  matchesInternal = () => false,
  since = null,
  now = Date.now(),
  fetchLimit = LEAD_FETCH_LIMIT,
  rawCount,
  periodLabel,
} = {}) {
  const rows = Array.isArray(leads) ? leads : [];
  const sinceMs = toMs(since);
  const nowMs = toMs(now instanceof Date ? now : new Date(now));
  const inRange = (l) => {
    if (!Number.isFinite(sinceMs)) return true;
    const t = toMs(l?.created_date ?? l?.first_visit_at);
    return Number.isFinite(t) && t >= sinceMs && t <= nowMs;
  };
  const real = rows.filter((l) => l && !matchesInternal(l) && inRange(l));
  const known = new Set(['New', 'Engaged', 'Hot', 'Converted', 'Lost']);
  const keyOf = (l) => {
    const raw = String(l?.status ?? '').trim();
    const st = raw.charAt(0).toUpperCase() + raw.slice(1).toLowerCase();
    return known.has(st) ? st : 'Unspecified';
  };
  const capped = (Number.isFinite(rawCount) ? rawCount : rows.length) >= fetchLimit;
  return {
    status: 'ready',
    rows: tally(real, keyOf, LEAD_STATUS_ROWS),
    total: real.length,
    capped,
    caption: `Latest ${fetchLimit} leads · internal excluded`,
    period: periodLabel || (Number.isFinite(sinceMs) ? 'In range' : 'Now'),
  };
}
