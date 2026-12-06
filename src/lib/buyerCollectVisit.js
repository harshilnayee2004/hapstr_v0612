import { base44 } from '@/api/base44Client';
import { mintOpenHouseToken } from '@/lib/openHouseNavigation';

export const VISIT_STATUSES = [
  { id: 'to_review', label: 'To review', dot: 'bg-slate-400' },
  { id: 'want_to_tour', label: 'Want to tour', dot: 'bg-amber-400' },
  { id: 'booked', label: 'Open house booked', dot: 'bg-sky-500' },
  { id: 'toured', label: 'Toured', dot: 'bg-emerald-500' },
  { id: 'pass', label: 'Pass', dot: 'bg-zinc-400' },
];

export const DEFAULT_VISIT_STATUS = 'to_review';

// Generic titles that aren't a real listing identity — when the collected
// item carries one of these, we prefer the address so the open-house welcome
// page shows the actual property (e.g. "2594 39th…") instead of a mockup.
const PLACEHOLDER_TITLES = new Set([
  '',
  'marketplace listing',
  'collected listing',
  'my open house',
  'open house',
]);

export function visitStatusMeta(id) {
  return VISIT_STATUSES.find((s) => s.id === id) || VISIT_STATUSES[0];
}

/**
 * Bridge a collected listing into the live open-house tour flow.
 * Creates a Showcase from the parsed listing meta, then an OpenHouse with a
 * fresh share token the buyer can revisit. Returns the tokens so the caller
 * can persist them on the collected item and navigate into the tour.
 */
export async function startOpenHouseFromCollected(item) {
  const rawTitle = (item.title || '').trim();
  const title = String(
    (!PLACEHOLDER_TITLES.has(rawTitle.toLowerCase()) ? rawTitle : '') ||
      item.address ||
      'Open House',
  ).slice(0, 120);

  const showcasePayload = {
    title,
    status: 'active',
    is_sample: false,
  };
  if (item.address) showcasePayload.address = item.address;
  if (item.price) showcasePayload.price = item.price;
  if (item.beds != null) showcasePayload.beds = item.beds;
  if (item.baths != null) showcasePayload.baths = item.baths;
  if (item.sqft != null) showcasePayload.sqft = item.sqft;
  if (item.image_url) showcasePayload.thumbnail_url = item.image_url;
  if (item.url) showcasePayload.mls_link = item.url;
  if (item.property_type) showcasePayload.property_type = item.property_type;
  if (item.realtor_name) showcasePayload.realtor_name = item.realtor_name;
  if (item.realtor_photo_url) showcasePayload.realtor_photo_url = item.realtor_photo_url;
  if (item.realtor_email) showcasePayload.realtor_email = item.realtor_email;
  if (item.realtor_phone) showcasePayload.realtor_phone = item.realtor_phone;
  if (item.realtor_license_info) showcasePayload.realtor_license_info = item.realtor_license_info;

  const showcase = await base44.entities.Showcase.create(showcasePayload);
  const shareToken = mintOpenHouseToken();
  const openHouse = await base44.entities.OpenHouse.create({
    showcase_id: showcase.id,
    share_token: shareToken,
    title,
    status: 'active',
  });

  return { shareToken, openHouseId: openHouse.id, showcaseId: showcase.id };
}