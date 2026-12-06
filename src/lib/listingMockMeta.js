/** True when the user already filled listing details manually. */
export function formHasTypedDetails(form) {
  if (!form) return false;
  return Boolean(
    String(form.title || '').trim()
    || String(form.address || '').trim()
    || String(form.description || '').trim()
    || String(form.price || '').trim()
    || String(form.beds || '').trim()
    || String(form.baths || '').trim()
    || String(form.sqft || '').trim()
    || String(form.realtor_name || '').trim(),
  );
}

/** Smaller floor-plan GLB served from /public for upload / placement testing. */
export const TESTING_MODEL_URL = '/models/3d-floorplan-3MB.glb';
export const TESTING_MODEL_FILENAME = '3d-floorplan-3MB.glb';

/** Default Zillow listing used for Import Mockup / demo open-house setup. */
export const DEMO_MOCKUP_LISTING_URL =
  'https://www.zillow.com/homedetails/615-Mount-Vernon-Ave-San-Francisco-CA-94112/15191476_zpid/';

/**
 * Authoritative pin for 615 Mount Vernon Ave, San Francisco, CA 94112.
 * Matches SF official address point + Google Maps / ArcGIS place display
 * (DataSF ramy-di5m; ArcGIS World Geocoder DisplayX/Y).
 * Do not let LLM / scrape coords override this for the demo mockup.
 */
export const DEMO_MOCKUP_COORDS = {
  lat: 37.718947,
  lng: -122.450418,
};

export const DEMO_MOCKUP_ADDRESS = '615 Mount Vernon Ave, San Francisco, CA 94112';

/** True for the Import Mockup Zillow listing (non-empty URL only). */
export function isDemoMockupListingUrl(url = '') {
  const value = String(url || '').trim();
  if (!value) return false;
  return (
    value === DEMO_MOCKUP_LISTING_URL
    || value.includes('615-Mount-Vernon-Ave-San-Francisco-CA-94112')
    || /15191476_zpid/i.test(value)
  );
}

/** Force verified Google/SF pin coords onto listing meta for the demo mockup. */
export function applyDemoMockupPinCoords(meta, url = '') {
  const address = String(meta?.address || '');
  const matches =
    isDemoMockupListingUrl(url)
    || isDemoMockupListingUrl(meta?.mls_link)
    || /615\s+Mount\s+Vernon/i.test(address);
  if (!matches) return meta;
  return {
    ...(meta || {}),
    lat: DEMO_MOCKUP_COORDS.lat,
    lng: DEMO_MOCKUP_COORDS.lng,
  };
}

/** Sample listing photos for mock parse (no URL). Order matches gallery room labels. */
export const DEMO_LISTING_PHOTOS = [
  'https://images.unsplash.com/photo-1600585154340-be6161a56a0c?w=1200&h=800&fit=crop', // Exterior
  'https://images.unsplash.com/photo-1600607687939-ce8a6c25118c?w=1200&h=800&fit=crop', // Living Room
  'https://images.unsplash.com/photo-1556912173-46c336c7fd55?w=1200&h=800&fit=crop', // Kitchen
  'https://images.unsplash.com/photo-1616486338812-3dadae4b4ace?w=1200&h=800&fit=crop', // Master Bedroom
  'https://images.unsplash.com/photo-1505693416388-ac5ce068fe85?w=1200&h=800&fit=crop', // Bedroom
  'https://images.unsplash.com/photo-1600566753190-17f0baa2a6c3?w=1200&h=800&fit=crop', // Bathroom
  'https://images.unsplash.com/photo-1484154218962-a197022b5858?w=1200&h=800&fit=crop', // Dining Room
];

/** Download the testing model as a File (same shape as a user upload). */
export async function fetchTestingModelFile() {
  const res = await fetch(TESTING_MODEL_URL);
  if (!res.ok) {
    throw new Error(`Failed to download testing model (${res.status})`);
  }
  const blob = await res.blob();
  return new File([blob], TESTING_MODEL_FILENAME, {
    type: blob.type || 'model/gltf-binary',
  });
}

/** Default listing fields when parse/enrichment fails and the form is still empty. */
export function buildDefaultMockListingMeta(url = '', partial = {}) {
  const isDemoMockup = !String(url || '').trim() || isDemoMockupListingUrl(url);
  const address =
    partial.address ||
    (isDemoMockup ? DEMO_MOCKUP_ADDRESS : '123 Demo Street, San Francisco, CA 94102');
  const linkNote = url
    ? `Sample listing details for ${url}. Fill in real property info before publishing.`
    : 'Sample listing details. Fill in real property info before publishing.';
  const images = Array.isArray(partial.images) && partial.images.length
    ? partial.images
    : DEMO_LISTING_PHOTOS;
  return {
    title: address,
    address,
    description: partial.description || linkNote,
    price: partial.price || '$1,250,000',
    beds: partial.beds ?? 3,
    baths: partial.baths ?? 2.5,
    sqft: partial.sqft ?? 1850,
    // Always pin the demo mockup to the verified Google/SF address point.
    lat: isDemoMockup ? DEMO_MOCKUP_COORDS.lat : (partial.lat ?? 37.772947),
    lng: isDemoMockup ? DEMO_MOCKUP_COORDS.lng : (partial.lng ?? -122.419153),
    days_on_market: partial.days_on_market ?? 12,
    listed_date: partial.listed_date || new Date().toISOString().slice(0, 10),
    property_type: partial.property_type || 'Single Family',
    year_built: partial.year_built ?? 1998,
    hoa_fee: partial.hoa_fee || '',
    realtor_name: partial.realtor_name || 'Alex Agent',
    realtor_photo_url: partial.realtor_photo_url || null,
    realtor_email: partial.realtor_email || 'alex.agent@example.com',
    realtor_phone: partial.realtor_phone || '(415) 555-0100',
    realtor_license_info: partial.realtor_license_info || 'DRE #01234567 — Sample Realty',
    images,
    cover_image: partial.cover_image || images[0],
  };
}