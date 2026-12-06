/**
 * RESO Data Dictionary 2.0 → HapSTR normalized property record.
 *
 * Plain ESM with no Deno or browser APIs, so the same code runs in the Base44
 * function (Deno), in `node --test`, and in the Vite dev-only mock.
 * Base44 functions cannot import from parent folders, so this file lives
 * beside entry.ts; the frontend imports it by relative path.
 */

/** Fields requested with $select. Listing-agent contact fields are intentionally absent. */
export const RESO_SELECT_FIELDS = Object.freeze([
  'ListingKey',
  'ListingId',
  'StandardStatus',
  'UnparsedAddress',
  'StreetNumber',
  'StreetDirPrefix',
  'StreetName',
  'StreetSuffix',
  'StreetDirSuffix',
  'UnitNumber',
  'City',
  'StateOrProvince',
  'PostalCode',
  'Latitude',
  'Longitude',
  'ListPrice',
  'BedroomsTotal',
  'BathroomsTotalInteger',
  'BathroomsFull',
  'BathroomsHalf',
  'LivingArea',
  'LivingAreaUnits',
  'LotSizeAcres',
  'LotSizeSquareFeet',
  'YearBuilt',
  'PropertyType',
  'PropertySubType',
  'PublicRemarks',
  'AssociationFee',
  'AssociationFeeFrequency',
  'ModificationTimestamp',
]);

const DIRECTIONALS = new Set(['N', 'S', 'E', 'W', 'NE', 'NW', 'SE', 'SW', 'NORTH', 'SOUTH', 'EAST', 'WEST']);
const SQ_M_TO_SQ_FT = 10.7639;
const MAX_PHOTOS = 25;

function text(value) {
  if (value == null) return '';
  const s = String(value).trim();
  if (!s || /^(null|undefined)$/i.test(s)) return '';
  return s;
}

function num(value) {
  if (value == null || value === '') return null;
  const n = typeof value === 'number' ? value : Number(String(value).replace(/[$,\s]/g, ''));
  return Number.isFinite(n) ? n : null;
}

/** Escape a value for an OData string literal ('O''Brien'). */
export function odataString(value) {
  return `'${String(value).replace(/'/g, "''")}'`;
}

/**
 * Parse a free-text address into the parts a portable RESO $filter needs.
 * Returns null when the text is not specific enough to query (saves provider quota).
 */
export function parseAddressQuery(input) {
  const raw = text(input);
  if (raw.length < 5) return null;
  const [streetPart, ...rest] = raw.split(',').map((p) => p.trim());
  const tokens = streetPart.split(/\s+/).filter(Boolean);
  const streetNumber = tokens[0] && /^\d+[A-Za-z]?$/.test(tokens[0]) ? tokens[0] : '';
  if (!streetNumber) return null;
  const nameTokens = tokens.slice(1).filter((t) => !DIRECTIONALS.has(t.replace(/\./g, '').toUpperCase()));
  const streetNameToken = (nameTokens[0] || '').replace(/[^A-Za-z0-9]/g, '').toUpperCase();
  if (streetNameToken.length < 2) return null;
  const zipMatch = rest.join(' ').match(/\b(\d{5})(?:-\d{4})?\b/);
  return {
    raw,
    streetNumber,
    streetNameToken,
    postalCode: zipMatch ? zipMatch[1] : '',
  };
}

/**
 * Build a $filter that works across Trestle, Bridge and Spark:
 * eq on StreetNumber plus a case-insensitive prefix on StreetName (RESO StreetName excludes the suffix).
 */
export function buildAddressFilter(parsed, { strategy = 'parts' } = {}) {
  if (!parsed) return '';
  if (strategy === 'unparsed') {
    return `contains(toupper(UnparsedAddress),${odataString(`${parsed.streetNumber} ${parsed.streetNameToken}`)})`;
  }
  const clauses = [
    `StreetNumber eq ${odataString(parsed.streetNumber)}`,
    `startswith(toupper(StreetName),${odataString(parsed.streetNameToken)})`,
  ];
  if (parsed.postalCode) clauses.push(`PostalCode eq ${odataString(parsed.postalCode)}`);
  return clauses.join(' and ');
}

export function buildListingIdFilter(listingId) {
  const id = text(listingId);
  return id ? `ListingId eq ${odataString(id)}` : '';
}

function streetLine(raw) {
  const unit = text(raw.UnitNumber);
  const parts = [raw.StreetNumber, raw.StreetDirPrefix, raw.StreetName, raw.StreetSuffix, raw.StreetDirSuffix]
    .map(text)
    .filter(Boolean);
  if (parts.length >= 2) return unit ? `${parts.join(' ')} #${unit.replace(/^#/, '')}` : parts.join(' ');
  // DD says UnparsedAddress is the street portion, but some feeds send the full line.
  return text(raw.UnparsedAddress).split(',')[0].trim();
}

const SUBTYPE_LABELS = {
  singlefamilyresidence: 'Single Family',
  condominium: 'Condo',
  townhouse: 'Townhouse',
  duplex: 'Duplex',
  triplex: 'Triplex',
  quadruplex: 'Fourplex',
  manufacturedhome: 'Manufactured Home',
  mobilehome: 'Mobile Home',
  cabin: 'Cabin',
  apartment: 'Apartment',
  stockcooperative: 'Co-op',
};

const TYPE_LABELS = {
  residential: 'Residential',
  residentialincome: 'Multi-Family',
  residentiallease: 'Rental',
  land: 'Land',
  farm: 'Farm',
  commercialsale: 'Commercial',
  commerciallease: 'Commercial Lease',
  businessopportunity: 'Business',
  manufacturedinpark: 'Manufactured Home',
};

function enumKey(value) {
  return text(value).toLowerCase().replace(/[^a-z]/g, '');
}

function humanize(value) {
  return text(value).replace(/([a-z])([A-Z])/g, '$1 $2');
}

/** Prefer PropertySubType ("Condominium" → "Condo"); fall back to PropertyType. */
export function friendlyPropertyType(type, subType) {
  const sub = SUBTYPE_LABELS[enumKey(subType)] || (text(subType) ? humanize(subType) : '');
  if (sub) return sub;
  return TYPE_LABELS[enumKey(type)] || humanize(type);
}

function bathsFrom(raw) {
  const total = num(raw.BathroomsTotalInteger);
  const full = num(raw.BathroomsFull);
  const half = num(raw.BathroomsHalf);
  if (full != null && half) return full + half * 0.5;
  if (total != null) return total;
  return full;
}

function livingAreaSqFt(raw) {
  const area = num(raw.LivingArea);
  if (area == null) return null;
  return /met/i.test(text(raw.LivingAreaUnits)) ? Math.round(area * SQ_M_TO_SQ_FT) : Math.round(area);
}

function lotAcres(raw) {
  const acres = num(raw.LotSizeAcres);
  if (acres != null) return acres;
  const sqft = num(raw.LotSizeSquareFeet);
  return sqft != null ? Math.round((sqft / 43560) * 1000) / 1000 : null;
}

function photosFrom(media) {
  if (!Array.isArray(media)) return [];
  return media
    .filter((m) => text(m?.MediaURL) && (!m.MediaCategory || /photo|image/i.test(m.MediaCategory)))
    .sort((a, b) => (num(a.Order) ?? 9999) - (num(b.Order) ?? 9999))
    .slice(0, MAX_PHOTOS)
    .map((m) => ({ url: text(m.MediaURL), order: num(m.Order) }));
}

/**
 * Map one RESO Property record to HapSTR's normalized record.
 * @param {Record<string, any>} raw
 * @param {{ source?: string }} [opts]
 */
export function mapResoProperty(raw, { source = 'reso' } = {}) {
  if (!raw || typeof raw !== 'object') return null;
  const id = text(raw.ListingKey) || text(raw.ListingId);
  const address = streetLine(raw);
  if (!id || !address) return null;
  const lat = num(raw.Latitude);
  const lng = num(raw.Longitude);
  const city = text(raw.City);
  const state = text(raw.StateOrProvince);
  const zip = text(raw.PostalCode);
  const fee = num(raw.AssociationFee);
  return {
    id,
    listingId: text(raw.ListingId) || null,
    source,
    status: text(raw.StandardStatus) || null,
    address,
    city,
    state,
    zip,
    label: [address, city, [state, zip].filter(Boolean).join(' ')].filter(Boolean).join(', '),
    lat: lat != null && Math.abs(lat) <= 90 ? lat : null,
    lng: lng != null && Math.abs(lng) <= 180 ? lng : null,
    price: num(raw.ListPrice),
    beds: num(raw.BedroomsTotal),
    baths: bathsFrom(raw),
    sqft: livingAreaSqFt(raw),
    lotSizeAcres: lotAcres(raw),
    yearBuilt: num(raw.YearBuilt),
    propertyType: friendlyPropertyType(raw.PropertyType, raw.PropertySubType) || null,
    description: text(raw.PublicRemarks) || null,
    hoaFee: fee != null && fee > 0 ? { amount: fee, frequency: text(raw.AssociationFeeFrequency) || null } : null,
    photos: photosFrom(raw.Media),
    modifiedAt: text(raw.ModificationTimestamp) || null,
  };
}

/** Map an OData collection response ({ value: [...] }) and drop unusable rows. */
export function mapResoCollection(body, opts) {
  const rows = Array.isArray(body?.value) ? body.value : Array.isArray(body) ? body : [];
  const seen = new Set();
  const out = [];
  for (const row of rows) {
    const mapped = mapResoProperty(row, opts);
    if (!mapped || seen.has(mapped.id)) continue;
    seen.add(mapped.id);
    out.push(mapped);
  }
  return out;
}
