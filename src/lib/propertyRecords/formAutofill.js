/**
 * Normalized property record → Add Home form patch, and the "fill empty fields,
 * ask before overwriting" plan. Pure functions (no React, no '@/' imports) so
 * they run under `node --test`.
 */

/** Form fields property records can fill, with the labels shown to the realtor. */
export const AUTOFILL_FIELD_LABELS = Object.freeze({
  title: 'Property Title',
  address: 'Address',
  city: 'City',
  state: 'State',
  zip: 'ZIP',
  lat: 'Latitude',
  lng: 'Longitude',
  description: 'Description',
  price: 'Asking Price',
  beds: 'Beds',
  baths: 'Baths',
  sqft: 'Sq Ft',
  property_type: 'Property Type',
  year_built: 'Year Built',
  hoa_fee: 'HOA Fee',
});

/** Location fields come from the address the realtor picked; never overwrite them. */
const NEVER_OVERWRITE = new Set(['address', 'city', 'state', 'zip', 'lat', 'lng']);

const HOA_SUFFIX = {
  monthly: '/mo',
  quarterly: '/qtr',
  annually: '/yr',
  semiannually: '/6 mo',
};

function isBlank(value) {
  if (value == null) return true;
  const s = String(value).trim();
  return !s || /^(null|undefined)$/i.test(s);
}

function formatUsd(amount) {
  if (!Number.isFinite(amount)) return '';
  return `$${Math.round(amount).toLocaleString('en-US')}`;
}

function formatNumber(value) {
  return Number.isFinite(value) ? String(value) : '';
}

/** Map a normalized record (from mlsLookup or the mock) to HapSTR form fields. */
export function recordToFormPatch(record) {
  if (!record) return {};
  const hoaKey = String(record.hoaFee?.frequency || '').toLowerCase().replace(/[^a-z]/g, '');
  const hoa = record.hoaFee?.amount > 0
    ? `${formatUsd(record.hoaFee.amount)}${HOA_SUFFIX[hoaKey] || ''}`
    : '';
  const patch = {
    title: record.address || '',
    address: record.address || '',
    city: record.city || '',
    state: record.state || '',
    zip: record.zip || '',
    lat: formatNumber(record.lat),
    lng: formatNumber(record.lng),
    description: record.description || '',
    price: formatUsd(record.price),
    beds: formatNumber(record.beds),
    baths: formatNumber(record.baths),
    sqft: formatNumber(record.sqft),
    property_type: record.propertyType || '',
    year_built: formatNumber(record.yearBuilt),
    hoa_fee: hoa,
  };
  return Object.fromEntries(Object.entries(patch).filter(([, v]) => !isBlank(v)));
}

function comparable(field, value) {
  const s = String(value ?? '').trim().toLowerCase();
  if (['price', 'beds', 'baths', 'sqft', 'year_built', 'lat', 'lng'].includes(field)) {
    const n = Number(s.replace(/[$,\s]/g, ''));
    return Number.isFinite(n) ? String(n) : s;
  }
  return s.replace(/\s+/g, ' ');
}

/**
 * Split a patch into fields to fill now (currently empty) and conflicts that need
 * the realtor's OK (already filled with a different value).
 * @returns {{ fill: Record<string,string>, conflicts: Array<{ field: string, label: string, current: string, incoming: string }> }}
 */
export function planAutofill(form, patch) {
  /** @type {Record<string,string>} */
  const fill = {};
  /** @type {Array<{ field: string, label: string, current: string, incoming: string }>} */
  const conflicts = [];
  for (const [field, incoming] of Object.entries(patch || {})) {
    if (!(field in AUTOFILL_FIELD_LABELS)) continue;
    const current = form?.[field];
    if (isBlank(current)) {
      fill[field] = incoming;
    } else if (!NEVER_OVERWRITE.has(field) && comparable(field, current) !== comparable(field, incoming)) {
      conflicts.push({ field, label: AUTOFILL_FIELD_LABELS[field], current: String(current), incoming });
    }
  }
  return { fill, conflicts };
}

/**
 * Values to write for a plan. With `overwrite`, conflicting fields take the record's value.
 * @returns {Record<string,string>}
 */
export function autofillValues(plan, { overwrite = false } = {}) {
  /** @type {Record<string,string>} */
  const values = { ...(plan?.fill || {}) };
  if (overwrite) for (const c of plan?.conflicts || []) values[c.field] = c.incoming;
  return values;
}

/** Short summary for a match row: "3 bd · 2 ba · 1,850 sq ft · $1,250,000". */
export function summarizeRecord(record) {
  if (!record) return '';
  const bits = [];
  if (Number.isFinite(record.beds)) bits.push(`${record.beds} bd`);
  if (Number.isFinite(record.baths)) bits.push(`${record.baths} ba`);
  if (Number.isFinite(record.sqft)) bits.push(`${record.sqft.toLocaleString('en-US')} sq ft`);
  if (Number.isFinite(record.price)) bits.push(formatUsd(record.price));
  return bits.join(' · ');
}
