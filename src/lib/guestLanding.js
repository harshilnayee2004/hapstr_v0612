import { cleanListingText } from '@/lib/listingDetails';

const INTERNAL_TITLE_RE = /^(qa\s*test|test home|sample home|untitled|delete\b)/i;

export function isInternalListingTitle(value) {
  const text = cleanListingText(value);
  if (!text) return true;
  return INTERNAL_TITLE_RE.test(text) || /\bdelete\b/i.test(text);
}

/**
 * Buyer-facing address for the QR guest wall — never show internal QA titles.
 */
export function buyerFacingAddress(showcase, openHouse) {
  const address = cleanListingText(showcase?.address);
  if (address) {
    const parts = address.split(',').map((p) => p.trim()).filter(Boolean);
    const street = parts[0] || address;
    const cityLine = parts.slice(1).join(', ');
    return { street, cityLine, full: address };
  }

  const candidates = [
    cleanListingText(showcase?.title),
    cleanListingText(openHouse?.title),
  ].filter(Boolean);

  for (const candidate of candidates) {
    if (!isInternalListingTitle(candidate)) {
      return { street: candidate, cityLine: '', full: candidate };
    }
  }

  const city = cleanListingText(showcase?.city);
  const state = cleanListingText(showcase?.state);
  const cityLine = [city, state].filter(Boolean).join(', ');
  if (cityLine) return { street: cityLine, cityLine: '', full: cityLine };

  return { street: 'This open house', cityLine: '', full: 'This open house' };
}

export const GUEST_ROOM_CHIPS = [
  { id: 'kitchen', label: 'Kitchen' },
  { id: 'living', label: 'Living' },
  { id: 'primary', label: 'Primary bed' },
  { id: 'bath', label: 'Bath' },
  { id: 'outdoor', label: 'Outdoor' },
  { id: 'other', label: 'Other' },
];

export function formatTouringClock(seconds) {
  const total = Math.max(0, Math.floor(Number(seconds) || 0));
  const m = Math.floor(total / 60);
  const s = total % 60;
  return `${m}:${String(s).padStart(2, '0')}`;
}
