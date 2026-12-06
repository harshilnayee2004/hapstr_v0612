/** Shared guest-claim helpers (copied into each guest/* function folder for bundling). */

export const MAX_SHOWCASES_PER_CLAIM = 5;

const CLAIM_TOKEN_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export function isValidClaimToken(token: unknown): token is string {
  return typeof token === 'string' && CLAIM_TOKEN_RE.test(token.trim());
}

export function mintClaimToken(): string {
  return crypto.randomUUID();
}

export async function hashClaimToken(token: string): Promise<string> {
  const data = new TextEncoder().encode(token.trim());
  const digest = await crypto.subtle.digest('SHA-256', data);
  return Array.from(new Uint8Array(digest))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

export const SHOWCASE_PAYLOAD_FIELDS = [
  'title', 'address', 'description', 'price', 'beds', 'baths', 'sqft',
  'lat', 'lng', 'rotation', 'elevation_offset', 'scale', 'last_position_update',
  'model_url', 'model_type', 'thumbnail_url', 'mls_link', 'listed_date',
  'property_type', 'year_built', 'hoa_fee', 'estimated_monthly_payment',
  'business_card_url', 'realtor_name', 'realtor_photo_url', 'realtor_email',
  'realtor_phone', 'realtor_license_info', 'auto_share', 'social_channels',
] as const;

export function pickShowcasePayload(raw: Record<string, unknown> | null | undefined): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  if (!raw || typeof raw !== 'object') return out;
  for (const key of SHOWCASE_PAYLOAD_FIELDS) {
    if (raw[key] !== undefined) out[key] = raw[key];
  }
  return out;
}

export type PhotoInput = {
  title?: string;
  room?: string;
  image_url?: string;
  description?: string;
  author_name?: string;
};

export function sanitizePhotos(photos: unknown): PhotoInput[] {
  if (!Array.isArray(photos)) return [];
  return photos
    .filter((p) => p && typeof p === 'object' && typeof (p as PhotoInput).image_url === 'string')
    .slice(0, 40)
    .map((p) => {
      const photo = p as PhotoInput;
      return {
        title: typeof photo.title === 'string' ? photo.title.slice(0, 200) : 'Photo',
        room: typeof photo.room === 'string' ? photo.room.slice(0, 80) : 'Other',
        image_url: String(photo.image_url),
        description: typeof photo.description === 'string' ? photo.description.slice(0, 500) : '',
        author_name: typeof photo.author_name === 'string' ? photo.author_name.slice(0, 80) : 'Guest Upload',
      };
    });
}
