/**
 * Static social-proof images for landing pages.
 * Mix of naturalistic portraits and photographed business cards —
 * no generative faces, monogram logos, or SVG marks.
 */

/** Naturalistic portraits (randomuser photo set). */
function portraitUrl(gender, n) {
  return `https://randomuser.me/api/portraits/${gender}/${n}.jpg`;
}

/**
 * Photographed business / name cards (Unsplash — real product shots, cropped as avatars).
 * Using `fit=crop` so they read as circular profile tiles.
 */
const BUSINESS_CARD_PHOTOS = [
  'https://images.unsplash.com/photo-1586281380349-632531db7ed4?auto=format&fit=crop&w=96&h=96&q=80',
  'https://images.unsplash.com/photo-1563986768609-322da13575f3?auto=format&fit=crop&w=96&h=96&q=80',
  'https://images.unsplash.com/photo-1556761175-5973dc0f32e7?auto=format&fit=crop&w=96&h=96&q=80',
  'https://images.unsplash.com/photo-1589829545856-d10d557cf95f?auto=format&fit=crop&w=96&h=96&q=80',
  'https://images.unsplash.com/photo-1450101499163-c8848c66ca85?auto=format&fit=crop&w=96&h=96&q=80',
  'https://images.unsplash.com/photo-1516321318423-f06f85e504b3?auto=format&fit=crop&w=96&h=96&q=80',
  'https://images.unsplash.com/photo-1507679799987-4e924a6df085?auto=format&fit=crop&w=96&h=96&q=80',
  'https://images.unsplash.com/photo-1486312338219-ce68d2c6f44d?auto=format&fit=crop&w=96&h=96&q=80',
  'https://images.unsplash.com/photo-1551836022-d5d88e9218df?auto=format&fit=crop&w=96&h=96&q=80',
  'https://images.unsplash.com/photo-1542744173-8e2bd585f800?auto=format&fit=crop&w=96&h=96&q=80',
  'https://images.unsplash.com/photo-1554224311-beee4ece2d0f?auto=format&fit=crop&w=96&h=96&q=80',
  'https://images.unsplash.com/photo-1600880292203-757bb62b4baf?auto=format&fit=crop&w=96&h=96&q=80',
];

const PORTRAIT_PICKS = [
  [ 'women', 12 ], [ 'men', 32 ], [ 'women', 44 ], [ 'men', 11 ],
  [ 'women', 68 ], [ 'men', 75 ], [ 'women', 8 ], [ 'men', 52 ],
  [ 'women', 90 ], [ 'men', 22 ], [ 'women', 33 ], [ 'men', 41 ],
];

/**
 * Curated static pool — portraits + business-card photos.
 * @type {{ id: string, kind: 'photo'|'card', url: string }[]}
 */
export const SOCIAL_PROOF_ICONS = [
  ...PORTRAIT_PICKS.map(([gender, n], i) => ({
    id: `photo-${i}`,
    kind: 'photo',
    url: portraitUrl(gender, n),
  })),
  ...BUSINESS_CARD_PHOTOS.map((url, i) => ({
    id: `card-${i}`,
    kind: 'card',
    url,
  })),
];
