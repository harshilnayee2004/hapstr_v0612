/** Unified room keys for pins, photos, discussion, and analytics. */
export const ROOM_OPTIONS = [
  { attachment: 'general', label: 'General', icon: 'Home' },
  { attachment: 'kitchen', label: 'Kitchen', icon: 'ChefHat' },
  { attachment: 'living_room', label: 'Living Room', icon: 'Sofa' },
  { attachment: 'master_bedroom', label: 'Master Bedroom', icon: 'Bed' },
  { attachment: 'bedroom', label: 'Bedroom', icon: 'BedDouble' },
  { attachment: 'bathroom', label: 'Bathroom', icon: 'Bath' },
  { attachment: 'home_office', label: 'Home Office', icon: 'Briefcase' },
  { attachment: 'garage', label: 'Garage', icon: 'Car' },
  { attachment: 'garden', label: 'Garden', icon: 'Trees' },
  { attachment: 'balcony', label: 'Balcony', icon: 'Building2' },
  { attachment: 'outdoor', label: 'Outdoor', icon: 'TreePine' },
];

export const ROOM_MOCK_PHOTOS = {
  exterior: 'https://images.unsplash.com/photo-1564013799919-ab600027ffc6?w=800&h=500&fit=crop',
  kitchen: 'https://images.unsplash.com/photo-1556912173-46c336c7fd55?w=800&h=500&fit=crop',
  living_room: 'https://images.unsplash.com/photo-1616486338812-3dadae4b4ace?w=800&h=500&fit=crop',
  master_bedroom: 'https://images.unsplash.com/photo-1616594039914-1e8c0c8f818b?w=800&h=500&fit=crop',
  bedroom: 'https://images.unsplash.com/photo-1616594039914-1e8c0c8f818b?w=800&h=500&fit=crop',
  bathroom: 'https://images.unsplash.com/photo-1552324724-5161ea7d4c4?w=800&h=500&fit=crop',
  home_office: 'https://images.unsplash.com/photo-1593062096073-945da90e7fe8?w=800&h=500&fit=crop',
  garage: 'https://images.unsplash.com/photo-1484171972145-07597fbc9505?w=800&h=500&fit=crop',
  garden: 'https://images.unsplash.com/photo-1416879595882-3373a0480b5b?w=800&h=500&fit=crop',
  balcony: 'https://images.unsplash.com/photo-1502672260266-1c1ef2d93688?w=800&h=500&fit=crop',
  outdoor: 'https://images.unsplash.com/photo-1416879595882-3373a0480b5b?w=800&h=500&fit=crop',
  general: 'https://images.unsplash.com/photo-1600596542815-ffad4c1539a9?w=800&h=500&fit=crop',
};

export const ROOM_STYLE_PRESETS = [
  { id: 'scandinavian', label: 'Scandinavian', icon: 'Trees', prompt: 'Scandinavian style with white walls, light oak floors, minimal furniture, and abundant natural light' },
  { id: 'modern', label: 'Modern', icon: 'Sparkles', prompt: 'Modern contemporary style with clean lines, neutral palette, and statement lighting' },
  { id: 'farmhouse', label: 'Farmhouse', icon: 'Home', prompt: 'Warm farmhouse style with shiplap accents, rustic wood, and cozy textiles' },
  { id: 'coastal', label: 'Coastal', icon: 'Waves', prompt: 'Coastal style with soft blues, whitewashed wood, and an airy breezy feel' },
  { id: 'midcentury', label: 'Mid-Century', icon: 'Armchair', prompt: 'Mid-century modern with walnut furniture, geometric patterns, and retro accents' },
  { id: 'industrial', label: 'Industrial', icon: 'Factory', prompt: 'Industrial loft style with exposed brick, metal fixtures, and open layout' },
];

export const STYLE_MOCK_IMAGES = {
  scandinavian: 'https://images.unsplash.com/photo-1616486338812-3dadae4b4ace?w=800&h=500&fit=crop',
  modern: 'https://images.unsplash.com/photo-1600210492494-03fe69c9ecb9?w=800&h=500&fit=crop',
  farmhouse: 'https://images.unsplash.com/photo-1600585154340-be6161a56a0c?w=800&h=500&fit=crop',
  coastal: 'https://images.unsplash.com/photo-1502672260266-1c1ef2d93688?w=800&h=500&fit=crop',
  midcentury: 'https://images.unsplash.com/photo-1618221195710-dd6b41faaea6?w=800&h=500&fit=crop',
  industrial: 'https://images.unsplash.com/photo-1560448204-e02f11c3d0e2?w=800&h=500&fit=crop',
};

/** Distinct AI-enhanced preview per room (Zillow-style auto staging). */
export const AI_STYLED_PHOTOS_BY_ROOM = {
  exterior: 'https://images.unsplash.com/photo-1600585154340-be6161a56a0c?w=800&h=500&fit=crop',
  kitchen: 'https://images.unsplash.com/photo-1600210492494-03fe69c9ecb9?w=800&h=500&fit=crop',
  living_room: 'https://images.unsplash.com/photo-1600607687939-ce8a6c25118c?w=800&h=500&fit=crop',
  master_bedroom: 'https://images.unsplash.com/photo-1618221195710-dd6b41faaea6?w=800&h=500&fit=crop',
  bedroom: 'https://images.unsplash.com/photo-1618221195710-dd6b41faaea6?w=800&h=500&fit=crop',
  bathroom: 'https://images.unsplash.com/photo-1620626011761-996317b8d101?w=800&h=500&fit=crop',
  home_office: 'https://images.unsplash.com/photo-1560448204-e02f11c3d0e2?w=800&h=500&fit=crop',
  garage: 'https://images.unsplash.com/photo-1484157818500-83415f7f9189?w=800&h=500&fit=crop',
  garden: 'https://images.unsplash.com/photo-1600566753190-17f0baa2a6c3?w=800&h=500&fit=crop',
  balcony: 'https://images.unsplash.com/photo-1600607687644-c7171b42498f?w=800&h=500&fit=crop',
  outdoor: 'https://images.unsplash.com/photo-1600566753190-17f0baa2a6c3?w=800&h=500&fit=crop',
  general: 'https://images.unsplash.com/photo-1600607687939-ce8a6c25118c?w=800&h=500&fit=crop',
};

export function roomLabel(attachment) {
  const room = ROOM_OPTIONS.find((r) => r.attachment === attachment);
  return room ? room.label : attachment || 'General';
}

export function roomPhotoUrl(attachment, showcaseThumbnail) {
  if (attachment === 'exterior' || !attachment) {
    return showcaseThumbnail || ROOM_MOCK_PHOTOS.exterior;
  }
  return ROOM_MOCK_PHOTOS[attachment] || ROOM_MOCK_PHOTOS.general;
}