import { INTERIOR_ROOMS } from '../types';
import { hashUserId } from '../lib/eventTracker';

const CITIES = [
  { city: 'Austin', state: 'TX', country: 'US', lat: 30.2672, lng: -97.7431 },
  { city: 'Vancouver', state: 'BC', country: 'CA', lat: 49.2827, lng: -123.1207 },
  { city: 'Los Angeles', state: 'CA', country: 'US', lat: 34.0522, lng: -118.2437 },
  { city: 'Toronto', state: 'ON', country: 'CA', lat: 43.6532, lng: -79.3832 },
  { city: 'Seattle', state: 'WA', country: 'US', lat: 47.6062, lng: -122.3321 },
  { city: 'Miami', state: 'FL', country: 'US', lat: 25.7617, lng: -80.1918 },
];

const PROPERTY_TYPES = ['Condo', 'Single Family', 'Townhouse', 'Luxury'];
const PLATFORMS = ['web', 'mobile', 'desktop', '3d_viewer'];
const SEARCH_TERMS = ['Schools', 'Walkable', 'Transit', 'Quiet', 'Pet Friendly', 'Backyard', 'Ocean View', 'Mountain View'];

const REALTORS = [
  { id: 'rea-alex', name: 'Alex Rivera', brokerage_id: 'brk-pacific' },
  { id: 'rea-jordan', name: 'Jordan Lee', brokerage_id: 'brk-manhattan' },
  { id: 'rea-chloe', name: 'Chloe Wright', brokerage_id: 'brk-pacific' },
];

const LISTINGS = [
  { id: 'lst-1', realtor_id: 'rea-alex', brokerage_id: 'brk-pacific', city: 'Austin', lat: 30.271, lng: -97.741, price: 875000, bedrooms: 3, property_type: 'Single Family' },
  { id: 'lst-2', realtor_id: 'rea-alex', brokerage_id: 'brk-pacific', city: 'Austin', lat: 30.255, lng: -97.76, price: 1120000, bedrooms: 4, property_type: 'Luxury' },
  { id: 'lst-3', realtor_id: 'rea-jordan', brokerage_id: 'brk-manhattan', city: 'Los Angeles', lat: 34.07, lng: -118.35, price: 1450000, bedrooms: 3, property_type: 'Condo' },
  { id: 'lst-4', realtor_id: 'rea-chloe', brokerage_id: 'brk-pacific', city: 'Vancouver', lat: 49.28, lng: -123.12, price: 980000, bedrooms: 2, property_type: 'Condo' },
  { id: 'lst-5', realtor_id: 'rea-jordan', brokerage_id: 'brk-manhattan', city: 'Toronto', lat: 43.66, lng: -79.39, price: 760000, bedrooms: 2, property_type: 'Townhouse' },
  { id: 'lst-6', realtor_id: 'rea-alex', brokerage_id: 'brk-pacific', city: 'Seattle', lat: 47.61, lng: -122.33, price: 1250000, bedrooms: 4, property_type: 'Single Family' },
];

function daysAgo(n, hour = 12) {
  const d = new Date();
  d.setDate(d.getDate() - n);
  d.setHours(hour, Math.floor(Math.random() * 50), 0, 0);
  return d.toISOString();
}

function jitter(base, amount = 0.02) {
  return base + (Math.random() - 0.5) * amount;
}

function pick(arr) {
  return arr[Math.floor(Math.random() * arr.length)];
}

function buildEvents(count = 420) {
  const events = [];
  const types = [
    'buyer_visit', 'listing_view', 'listing_save', 'listing_compare', 'listing_share',
    'ai_summary', 'walkthrough', 'discussion', 'showing_request', 'offer', 'closed',
    'pin', 'family_comment', 'realtor_comment', 'photo_upload', 'ai_search', 'session_start',
  ];

  for (let i = 0; i < count; i += 1) {
    const listing = pick(LISTINGS);
    const cityMeta = CITIES.find((c) => c.city === listing.city) || CITIES[0];
    const eventType = pick(types);
    const day = Math.floor(Math.random() * 30);
    const hour = Math.floor(Math.random() * 24);
    const intent = 1 + Math.floor(Math.random() * 9);

    events.push({
      event_id: `evt_${i}`,
      user_id: hashUserId(`buyer_${Math.floor(Math.random() * 80)}`),
      session_id: `ses_${Math.floor(Math.random() * 120)}`,
      listing_id: listing.id,
      realtor_id: listing.realtor_id,
      brokerage_id: listing.brokerage_id,
      timestamp: daysAgo(day, hour),
      latitude: jitter(listing.lat, 0.04),
      longitude: jitter(listing.lng, 0.04),
      event_type: eventType,
      device: pick(['iPhone', 'Chrome/macOS', 'Safari/iPad', 'Android']),
      platform: pick(PLATFORMS),
      city: listing.city,
      country: cityMeta.country,
      state: cityMeta.state,
      neighborhood: `${listing.city} Core`,
      postal_code: `${10000 + Math.floor(Math.random() * 80000)}`,
      property_type: listing.property_type,
      price: listing.price,
      bedrooms: listing.bedrooms,
      weight: eventType === 'showing_request' || eventType === 'offer' ? 3 : eventType === 'walkthrough' ? 2 : 1,
      duration_sec: 30 + Math.floor(Math.random() * 420),
      intent_score: intent,
      room: eventType === 'walkthrough' ? pick(INTERIOR_ROOMS) : '',
      search_query: eventType === 'ai_search' ? pick(SEARCH_TERMS) : '',
      meta: {},
    });
  }
  return events;
}

export const HEATMAP_MOCK_EVENTS = buildEvents();
export const HEATMAP_LISTINGS = LISTINGS;
export const HEATMAP_REALTORS = REALTORS;
export const HEATMAP_CITIES = CITIES;

export const FUNNEL_STEPS = [
  'listing_view',
  'listing_save',
  'listing_compare',
  'listing_share',
  'discussion',
  'showing_request',
  'offer',
  'closed',
];

export const FUNNEL_LABELS = {
  listing_view: 'Viewed',
  listing_save: 'Saved',
  listing_compare: 'Compared',
  listing_share: 'Shared',
  discussion: 'Discussion',
  showing_request: 'Booked Showing',
  offer: 'Offer',
  closed: 'Closed',
};
