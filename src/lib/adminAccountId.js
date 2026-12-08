/**
 * Stable geo-style account IDs for unsigned / visitor rows
 * e.g. UnitedStatesCaliforniaSanDiego042 — or USCANA176 when only country is known.
 */

function isJunkGeo(value) {
  const t = String(value || '').trim();
  if (!t) return true;
  if (/^null$/i.test(t) || /^undefined$/i.test(t)) return true;
  if (/\bnull\b/i.test(t) || /\bundefined\b/i.test(t)) return true;
  if (/open\s*house/i.test(t) || /^sample\b/i.test(t)) return true;
  if (/^[A-Z]{2}\s*\d{5}/i.test(t)) return true;
  return false;
}

function slugPart(value, fallback = 'NA') {
  if (isJunkGeo(value)) return fallback;
  const cleaned = String(value || '')
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-zA-Z0-9]+/g, '');
  if (!cleaned || /^null$/i.test(cleaned) || /^undefined$/i.test(cleaned)) return fallback;
  return cleaned;
}

function stableSerial(seed) {
  let h = 2166136261;
  const s = String(seed || 'x');
  for (let i = 0; i < s.length; i += 1) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return (Math.abs(h) % 999) + 1;
}

export function buildGeoAccountId({
  country,
  state,
  city,
  seed,
  serial,
} = {}) {
  const c = slugPart(country, 'Unknown');
  const st = slugPart(state, 'NA');
  const ci = slugPart(city, 'NA');
  const n = String(serial != null ? serial : stableSerial(seed || `${c}${st}${ci}`)).padStart(3, '0');
  return `${c}${st}${ci}${n}`;
}

function geoFields(user) {
  return {
    country: user?.country || user?.signupCountry || user?.countryName || '',
    state: user?.signupState || user?.state || '',
    city: user?.city || '',
    seed: user?.id || user?.visitor_id || user?.email || user?.name || 'unknown',
  };
}

/** Prefer city/state/country fields; fall back to a place string. */
export function accountIdForAdminUser(user) {
  if (!user) return buildGeoAccountId({ seed: 'unknown' });
  const geo = geoFields(user);
  if (user.isRegistered && user.email) {
    return buildGeoAccountId({
      country: geo.country,
      state: geo.state,
      city: geo.city,
      seed: user.id || user.email,
    });
  }
  return buildGeoAccountId(geo);
}

/**
 * Human-readable label for anonymous SiteTraffic visitors.
 * Avoids showing raw "US" / "USNANA176" as the primary name.
 */
export function formatAnonymousVisitorLabel(user) {
  const country = String(
    user?.country || user?.signupCountry || user?.countryName || 'Unknown',
  ).trim() || 'Unknown';
  const accountId = accountIdForAdminUser(user);
  const serialMatch = String(accountId).match(/(\d{3})$/);
  const serial = serialMatch ? Number(serialMatch[1]) : stableSerial(geoFields(user).seed);
  return `Anonymous visitor · ${country} · #${serial}`;
}

export function isAnonymousVisitorRow(user) {
  if (!user) return false;
  if (user.role === 'visitor') return true;
  if (user.isRegistered === false && user.source === 'site-traffic') return true;
  if (String(user.id || '').startsWith('live-visitor-')) return true;
  return false;
}

/**
 * Reading form of a geo account ID for screens: "UnknownNANA422" → "Unknown location · 422",
 * "USNANA176" → "US · 176". The raw ID stays the real identifier (search, copy, internal rules);
 * this is display only. IDs that do not follow the scheme come back unchanged.
 */
export function describeAccountId(id) {
  const raw = String(id ?? '').trim();
  const m = raw.match(/^(.*?)(\d{3})$/);
  if (!m || !m[1]) return raw;
  // Drop trailing "no state / no city" markers (always upper-case NA).
  let base = m[1];
  while (/NA$/.test(base) && base.length > 2) base = base.slice(0, -2);
  if (!base || base === 'NA') base = 'Unknown';
  return `${base === 'Unknown' ? 'Unknown location' : base} · ${m[2]}`;
}
