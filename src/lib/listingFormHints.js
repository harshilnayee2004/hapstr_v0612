/**
 * Gentle, non-blocking hints for the Add a home form, plus the "what is left" checklist
 * shown once a listing is live. Nothing here blocks publishing.
 */

const blank = (v) => v == null || String(v).trim() === '' || /^(null|undefined)$/i.test(String(v).trim());

/** Accepts 1250000, 1,250,000, $1,250,000, 1.25M, 850k. */
export function parsePriceInput(raw) {
  if (blank(raw)) return null;
  const s = String(raw).replace(/[$,\s]/g, '').toLowerCase();
  const m = s.match(/^(\d+(?:\.\d+)?)([km])?$/);
  if (!m) return NaN;
  const n = Number(m[1]);
  return m[2] === 'm' ? n * 1_000_000 : m[2] === 'k' ? n * 1_000 : n;
}

/**
 * @param {Record<string, unknown>} form
 * @param {{ currentYear?: number }} [opts]
 * @returns {Record<string, string>} field name -> hint (only fields that need attention)
 */
export function listingFieldHints(form = {}, { currentYear = new Date().getFullYear() } = {}) {
  const h = {};
  if (!blank(form.price)) {
    const p = parsePriceInput(form.price);
    if (Number.isNaN(p)) h.price = 'Use digits only, for example 1,250,000.';
    else if (p < 1000) h.price = 'That looks low. Is the price in dollars?';
  }
  const num = (k, { min = 0, max, whole = false, label, step } = {}) => {
    if (blank(form[k])) return;
    const n = Number(String(form[k]).replace(/,/g, ''));
    if (!Number.isFinite(n)) h[k] = `${label} should be a number.`;
    else if (n < min) h[k] = `${label} cannot be below ${min}.`;
    else if (max != null && n > max) h[k] = `${label} looks too high. Please check it.`;
    else if (whole && !Number.isInteger(n)) h[k] = `${label} should be a whole number.`;
    else if (step && Math.round(n / step) * step !== n) h[k] = `${label} should be in steps of ${step}.`;
  };
  num('beds', { max: 30, whole: true, label: 'Bedrooms' });
  num('baths', { max: 30, step: 0.5, label: 'Bathrooms' });
  num('sqft', { min: 1, max: 100000, label: 'Square feet' });
  if (!blank(form.year_built)) {
    const y = Number(form.year_built);
    if (!Number.isInteger(y) || y < 1600 || y > currentYear + 2) h.year_built = `Enter a year between 1600 and ${currentYear + 2}.`;
  }
  if (!blank(form.zip) && !/^\d{5}(-\d{4})?$/.test(String(form.zip).trim())) h.zip = 'Use a 5-digit ZIP code, for example 94116.';
  if (!blank(form.realtor_email) && !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(String(form.realtor_email).trim())) h.realtor_email = 'This email does not look complete.';
  if (!blank(form.realtor_phone)) {
    const digits = String(form.realtor_phone).replace(/\D/g, '');
    if (digits.length < 7 || digits.length > 15) h.realtor_phone = 'Check the phone number.';
  }
  return h;
}

/**
 * What is done and what is left on a listing. `listing` is the saved/published showcase
 * (or the form values); `extras` carries what only the modal knows.
 * @returns {{ items: Array<{key:string,label:string,done:boolean,hint?:string}>, done:number, total:number }}
 */
export function listingChecklist(listing = {}, extras = {}) {
  const hasPin = !blank(listing.lat) && !blank(listing.lng) && Number.isFinite(Number(listing.lat)) && Number.isFinite(Number(listing.lng));
  const items = [
    { key: 'details', label: 'Home details', done: !blank(listing.title) && !blank(listing.address), hint: 'Add a title and address.' },
    { key: 'price', label: 'Price', done: !blank(listing.price), hint: 'Buyers look for the price first.' },
    { key: 'cover', label: 'Cover photo', done: Boolean(extras.hasCover || listing.thumbnail_url || listing.cover_image_url), hint: 'Open Edit and add a cover photo.' },
    { key: 'pin', label: 'Map pin', done: hasPin, hint: 'Open Edit and place the home on the map.' },
    { key: 'link', label: 'Share link', done: !blank(listing.share_token), hint: 'Save once more to create the link.' },
  ];
  const done = items.filter((i) => i.done).length;
  return { items, done, total: items.length };
}
