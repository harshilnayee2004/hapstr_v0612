/**
 * HapSTR Heat Map Analytics — event schema & types.
 * Designed for millions of events; new event_types can be added without schema redesign.
 */

/** @typedef {'buyer_visit'|'listing_view'|'listing_save'|'listing_share'|'listing_compare'|'ai_summary'|'walkthrough'|'discussion'|'showing_request'|'offer'|'closed'|'pin'|'note'|'photo_upload'|'document_upload'|'family_comment'|'realtor_comment'|'ai_search'|'session_start'|'session_end'|'ar_interaction'|'voice_ai'|'check_in'|'open_house'} HeatmapEventType */

/** @typedef {'web'|'mobile'|'desktop'|'ar'|'3d_viewer'} HeatmapPlatform */

/**
 * @typedef {Object} HeatmapEvent
 * @property {string} event_id
 * @property {string} user_id - hashed / anonymized
 * @property {string} session_id
 * @property {string} [listing_id]
 * @property {string} [realtor_id]
 * @property {string} [brokerage_id]
 * @property {string} timestamp - ISO
 * @property {number} latitude
 * @property {number} longitude
 * @property {HeatmapEventType} event_type
 * @property {string} [device]
 * @property {HeatmapPlatform} [platform]
 * @property {string} [city]
 * @property {string} [country]
 * @property {string} [state]
 * @property {string} [neighborhood]
 * @property {string} [postal_code]
 * @property {string} [property_type]
 * @property {number} [price]
 * @property {number} [bedrooms]
 * @property {number} [weight] - intensity contribution
 * @property {number} [duration_sec]
 * @property {number} [intent_score] - 1–9
 * @property {string} [room] - interior room key
 * @property {string} [search_query]
 * @property {Record<string, unknown>} [meta] - forward-compatible payload
 */

/** @typedef {'today'|'yesterday'|'last_7'|'last_30'|'custom'} HeatmapDatePreset */

/**
 * @typedef {Object} HeatmapFilters
 * @property {HeatmapDatePreset} datePreset
 * @property {string} [customFrom]
 * @property {string} [customTo]
 * @property {string} [listingId]
 * @property {string} [realtorId]
 * @property {string} [brokerageId]
 * @property {string} [city]
 * @property {string} [propertyType]
 * @property {number} [priceMin]
 * @property {number} [priceMax]
 * @property {number} [bedrooms]
 */

export const HEATMAP_EVENT_TYPES = [
  'buyer_visit',
  'listing_view',
  'listing_save',
  'listing_compare',
  'listing_share',
  'ai_summary',
  'walkthrough',
  'discussion',
  'showing_request',
  'offer',
  'closed',
  'pin',
  'note',
  'photo_upload',
  'document_upload',
  'family_comment',
  'realtor_comment',
  'ai_search',
  'session_start',
  'session_end',
];

export const DATE_PRESETS = [
  { value: 'today', label: 'Today' },
  { value: 'yesterday', label: 'Yesterday' },
  { value: 'last_7', label: 'Last 7 days' },
  { value: 'last_30', label: 'Last 30 days' },
  { value: 'custom', label: 'Custom' },
];

export const INTERIOR_ROOMS = [
  'Kitchen',
  'Living Room',
  'Bedrooms',
  'Bathrooms',
  'Garage',
  'Backyard',
];

export {};
