import { getDemoBusinessCardUrl } from '@/lib/realtorBusinessCard';
import { getListingPlatform } from '@/lib/listingDetails';

const WALLET_STORAGE_PREFIX = 'hapstr-buyer-card-wallet-v1';

const STATE_NAMES = {
  AL: 'Alabama', AK: 'Alaska', AZ: 'Arizona', AR: 'Arkansas', CA: 'California',
  CO: 'Colorado', CT: 'Connecticut', DE: 'Delaware', FL: 'Florida', GA: 'Georgia',
  HI: 'Hawaii', ID: 'Idaho', IL: 'Illinois', IN: 'Indiana', IA: 'Iowa',
  KS: 'Kansas', KY: 'Kentucky', LA: 'Louisiana', ME: 'Maine', MD: 'Maryland',
  MA: 'Massachusetts', MI: 'Michigan', MN: 'Minnesota', MS: 'Mississippi', MO: 'Missouri',
  MT: 'Montana', NE: 'Nebraska', NV: 'Nevada', NH: 'New Hampshire', NJ: 'New Jersey',
  NM: 'New Mexico', NY: 'New York', NC: 'North Carolina', ND: 'North Dakota', OH: 'Ohio',
  OK: 'Oklahoma', OR: 'Oregon', PA: 'Pennsylvania', RI: 'Rhode Island', SC: 'South Carolina',
  SD: 'South Dakota', TN: 'Tennessee', TX: 'Texas', UT: 'Utah', VT: 'Vermont',
  VA: 'Virginia', WA: 'Washington', WV: 'West Virginia', WI: 'Wisconsin', WY: 'Wyoming',
  DC: 'District of Columbia',
};

const CANADIAN_PROVINCES = {
  AB: 'Alberta', BC: 'British Columbia', MB: 'Manitoba', NB: 'New Brunswick',
  NL: 'Newfoundland and Labrador', NS: 'Nova Scotia', NT: 'Northwest Territories',
  NU: 'Nunavut', ON: 'Ontario', PE: 'Prince Edward Island', QC: 'Quebec',
  SK: 'Saskatchewan', YT: 'Yukon',
};

const CANADIAN_PROVINCE_NAMES = new Set([
  ...Object.values(CANADIAN_PROVINCES),
  ...Object.keys(CANADIAN_PROVINCES),
]);

const PLACEHOLDER_CARD_URL =
  'https://images.unsplash.com/photo-1586281380349-632531db7ed4?w=640&h=360&fit=crop';

export const GROUP_BY_OPTIONS = [
  { id: 'state', label: 'State' },
  { id: 'city', label: 'City' },
  { id: 'area', label: 'Area' },
];

function walletStorageKey(user) {
  const id = user?.id || user?.email || 'anonymous';
  return `${WALLET_STORAGE_PREFIX}-${id}`;
}

export function parseShowcaseLocation(address) {
  if (!address?.trim()) {
    return { state: 'Unknown', city: 'Unknown', area: 'Unknown', country: '', street: '' };
  }

  const parts = address.split(',').map(part => part.trim()).filter(Boolean);

  if (parts.length >= 3 && /canada/i.test(parts[parts.length - 1])) {
    const country = 'Canada';
    const state = parts[parts.length - 2] || 'Unknown';
    const city = parts[parts.length - 3] || 'Unknown';
    const street = parts.slice(0, -3).join(', ');
    return { state, city, area: city, country, street };
  }

  if (parts.length >= 3) {
    const last = parts[parts.length - 1];
    const stateMatch = last.match(/^([A-Z]{2})(?:\s+\d{5}(?:-\d{4})?)?$/i);
    const state = stateMatch ? stateMatch[1].toUpperCase() : parts[parts.length - 2] || 'Unknown';
    const city = parts[parts.length - 2] || 'Unknown';
    const street = parts.slice(0, -2).join(', ');
    const area = city !== 'Unknown' ? city : street || 'Unknown';
    const country = STATE_NAMES[state] || CANADIAN_PROVINCES[state] ? (STATE_NAMES[state] ? 'USA' : 'Canada') : '';
    return { state, city, area, country, street };
  }

  if (parts.length === 2) {
    const second = parts[1];
    const stateMatch = second.match(/^([A-Z]{2})/i);
    if (stateMatch) {
      const state = stateMatch[1].toUpperCase();
      return {
        state,
        city: parts[0] || 'Unknown',
        area: parts[0] || 'Unknown',
        country: STATE_NAMES[state] ? 'USA' : CANADIAN_PROVINCES[state] ? 'Canada' : '',
        street: parts[0] || '',
      };
    }
    if (CANADIAN_PROVINCE_NAMES.has(second)) {
      return {
        state: second,
        city: parts[0] || 'Unknown',
        area: parts[0] || 'Unknown',
        country: 'Canada',
        street: parts[0] || '',
      };
    }
    return { state: second, city: parts[0], area: parts[0], country: '', street: parts[0] || '' };
  }

  return { state: 'Unknown', city: 'Unknown', area: parts[0] || 'Unknown', country: '', street: parts[0] || '' };
}

export function formatLocationLine(location) {
  if (!location) return 'Unknown location';
  const stateLabel = formatStateLabel(location.state);
  const statePart = stateLabel !== 'Unknown state' ? stateLabel : location.state;
  return [location.city, statePart, location.country].filter(part => part && part !== 'Unknown').join(', ') || 'Unknown location';
}

export function getShowcasePlatform(showcase) {
  return getListingPlatform(showcase?.mls_link) || 'Workspace';
}

export function buildListingPlatformTabs(showcases = []) {
  const counts = new Map();
  for (const showcase of showcases) {
    const platform = getShowcasePlatform(showcase);
    counts.set(platform, (counts.get(platform) || 0) + 1);
  }
  const tabs = [{ id: 'all', label: 'All', count: showcases.length }];
  [...counts.entries()]
    .sort((a, b) => a[0].localeCompare(b[0]))
    .forEach(([platform, count]) => tabs.push({ id: platform, label: platform, count }));
  return tabs;
}

export function filterShowcasesByPlatform(showcases = [], platformId = 'all') {
  if (platformId === 'all') return showcases;
  return showcases.filter(showcase => getShowcasePlatform(showcase) === platformId);
}

export function formatStateLabel(stateCode) {
  if (!stateCode || stateCode === 'Unknown') return 'Unknown state';
  return STATE_NAMES[stateCode] || stateCode;
}

/** Text that is really "no value": null, "null", "undefined", "NaN", "n/a", "-" ... */
export function cleanText(value) {
  if (typeof value !== 'string') return '';
  const text = value.trim();
  if (!text || /^(null|undefined|nan|none|n\/a|na|-|—)$/i.test(text)) return '';
  return text;
}

/** The agent's real name, or '' when the data has none (never "null"). */
export function agentDisplayName(showcase) {
  const named = cleanText(showcase?.realtor_name);
  if (named) return named;
  const createdBy = cleanText(showcase?.created_by);
  if (createdBy && !createdBy.includes('@')) return createdBy;
  if (createdBy.includes('@')) {
    const fromEmail = cleanText(createdBy.split('@')[0])
      .split(/[._-]/)
      .filter(Boolean)
      .map(word => word.charAt(0).toUpperCase() + word.slice(1).toLowerCase())
      .join(' ');
    if (fromEmail) return fromEmail;
  }
  return '';
}

function formatRealtorName(showcase) {
  return agentDisplayName(showcase) || 'Your agent';
}

function getRealtorKey(showcase) {
  return showcase?.created_by_id || showcase?.created_by || `showcase-${showcase?.id}`;
}

function resolveBusinessCardUrl(showcase) {
  return showcase?.business_card_url || getDemoBusinessCardUrl() || PLACEHOLDER_CARD_URL;
}

export function buildRealtorCardEntries(showcases = []) {
  const byRealtor = new Map();

  for (const showcase of showcases) {
    if (!showcase?.id) continue;

    const realtorId = getRealtorKey(showcase);
    const location = parseShowcaseLocation(showcase.address);
    const entry = byRealtor.get(realtorId) || {
      realtorId,
      realtorName: formatRealtorName(showcase),
      businessCardUrl: resolveBusinessCardUrl(showcase),
      showcases: [],
      locations: [],
      locationKeys: {
        states: new Set(),
        cities: new Set(),
        areas: new Set(),
      },
    };

    if (showcase.business_card_url) {
      entry.businessCardUrl = showcase.business_card_url;
    }

    entry.showcases.push({
      id: showcase.id,
      title: showcase.title,
      address: showcase.address,
      thumbnail_url: showcase.thumbnail_url,
      price: showcase.price,
      mls_link: showcase.mls_link,
      share_token: showcase.share_token,
      location,
      platform: getShowcasePlatform(showcase),
    });

    entry.locations.push(location);
    entry.locationKeys.states.add(location.state);
    entry.locationKeys.cities.add(`${location.city}|${location.state}`);
    entry.locationKeys.areas.add(`${location.area}|${location.city}|${location.state}`);

    byRealtor.set(realtorId, entry);
  }

  return Array.from(byRealtor.values())
    .map(entry => {
      const listingPlatforms = [...new Set(entry.showcases.map(showcase => showcase.platform))].sort();
      const primaryLocation = entry.locations[0] || parseShowcaseLocation('');
      return {
        ...entry,
        primaryLocation,
        locationLabel: formatLocationLine(primaryLocation),
        listingPlatforms,
        listingCount: entry.showcases.length,
        serviceStates: [...entry.locationKeys.states].sort(),
        serviceCities: [...entry.locationKeys.cities]
          .map(key => {
            const [city, state] = key.split('|');
            return { city, state, label: `${city}, ${state}` };
          })
          .sort((a, b) => a.label.localeCompare(b.label)),
        serviceAreas: [...entry.locationKeys.areas]
          .map(key => {
            const [area, city, state] = key.split('|');
            return { area, city, state, label: area === city ? `${area}, ${state}` : `${area} · ${city}, ${state}` };
          })
          .sort((a, b) => a.label.localeCompare(b.label)),
        locationKeys: undefined,
      };
    })
    .sort((a, b) => a.realtorName.localeCompare(b.realtorName));
}

export function getGroupKey(entry, groupBy) {
  if (groupBy === 'state') {
    return entry.serviceStates[0] || 'Unknown';
  }
  if (groupBy === 'city') {
    const primary = entry.serviceCities[0];
    return primary ? `${primary.city}|${primary.state}` : 'Unknown';
  }
  const primary = entry.serviceAreas[0];
  return primary ? `${primary.area}|${primary.city}|${primary.state}` : 'Unknown';
}

export function formatGroupLabel(groupKey, groupBy) {
  if (!groupKey || groupKey === 'Unknown') {
    return groupBy === 'state' ? 'Unknown state' : groupBy === 'city' ? 'Unknown city' : 'Unknown area';
  }

  if (groupBy === 'state') {
    return formatStateLabel(groupKey);
  }

  if (groupBy === 'city') {
    const [city, state] = groupKey.split('|');
    return `${city}, ${state}`;
  }

  const [area, city, state] = groupKey.split('|');
  return area === city ? `${area}, ${state}` : `${area} · ${city}, ${state}`;
}

export function entryMatchesGroup(entry, groupKey, groupBy) {
  if (!groupKey || groupKey === 'Unknown') {
    if (groupBy === 'state') return entry.serviceStates.includes('Unknown');
    if (groupBy === 'city') return entry.serviceCities.some(item => item.city === 'Unknown');
    return entry.serviceAreas.some(item => item.area === 'Unknown');
  }

  if (groupBy === 'state') return entry.serviceStates.includes(groupKey);
  if (groupBy === 'city') return entry.serviceCities.some(item => `${item.city}|${item.state}` === groupKey);
  return entry.serviceAreas.some(item => `${item.area}|${item.city}|${item.state}` === groupKey);
}

export function buildLocationGroups(entries = [], groupBy = 'state') {
  const groups = new Map();

  for (const entry of entries) {
    const keys = groupBy === 'state'
      ? entry.serviceStates
      : groupBy === 'city'
        ? entry.serviceCities.map(item => `${item.city}|${item.state}`)
        : entry.serviceAreas.map(item => `${item.area}|${item.city}|${item.state}`);

    for (const key of keys) {
      const bucket = groups.get(key) || { key, label: formatGroupLabel(key, groupBy), entries: [] };
      if (!bucket.entries.some(item => item.realtorId === entry.realtorId)) {
        bucket.entries.push(entry);
      }
      groups.set(key, bucket);
    }
  }

  return Array.from(groups.values())
    .map(group => ({
      ...group,
      entries: [...group.entries].sort((a, b) => a.realtorName.localeCompare(b.realtorName)),
    }))
    .sort((a, b) => a.label.localeCompare(b.label));
}

export function emptyWalletEntry() {
  return { rating: 0, notes: '' };
}

export function loadBuyerCardWallet(user) {
  try {
    const raw = localStorage.getItem(walletStorageKey(user));
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object' ? parsed : {};
  } catch {
    return {};
  }
}

export function saveBuyerCardWallet(user, wallet) {
  try {
    localStorage.setItem(walletStorageKey(user), JSON.stringify(wallet));
  } catch {
    // quota / private mode
  }
}

export function getWalletEntry(user, realtorId, wallet = null) {
  const store = wallet ?? loadBuyerCardWallet(user);
  return store[realtorId] || emptyWalletEntry();
}

export function updateWalletEntry(user, realtorId, patch, wallet = null) {
  const store = { ...(wallet ?? loadBuyerCardWallet(user)) };
  store[realtorId] = {
    ...getWalletEntry(user, realtorId, store),
    ...patch,
  };
  saveBuyerCardWallet(user, store);
  return store;
}

export function getRealtorIdFromShowcase(showcase) {
  return showcase?.created_by_id || showcase?.created_by || `showcase-${showcase?.id}`;
}

function normalizeWalletStore(raw) {
  if (!raw || typeof raw !== 'object') return { byListing: {} };
  if (raw.byListing && typeof raw.byListing === 'object') {
    return { byListing: { ...raw.byListing } };
  }
  return { byListing: {} };
}

export function formatLeadSource(lead) {
  const source = (lead?.traffic_source || lead?.source || lead?.first_touch_source || '').toLowerCase();
  if (source.includes('instagram') || source.includes('facebook') || source.includes('linkedin') || source.includes('twitter')) {
    return 'Social media';
  }
  if (source.includes('invite') || lead?.source === 'Agent Invitation') {
    return 'Agent share';
  }
  if (source) return source;
  return 'Shared listing';
}

export function recordListingCardSave(
  user,
  showcase,
  { source = 'Shared listing' } = {},
  wallet = null,
  { persist = true } = {},
) {
  if (!user || !showcase?.id) return wallet ?? loadBuyerCardWallet(user);

  const store = normalizeWalletStore(wallet ?? loadBuyerCardWallet(user));
  const showcaseId = showcase.id;
  const realtorId = getRealtorIdFromShowcase(showcase);
  const prev = store.byListing[showcaseId] || {};

  store.byListing[showcaseId] = {
    ...prev,
    showcaseId,
    realtorId,
    savedAt: prev.savedAt || new Date().toISOString(),
    lastSeenAt: new Date().toISOString(),
    source: source || prev.source || 'Shared listing',
    rating: prev.rating || 0,
    notes: prev.notes || '',
  };

  if (persist) saveBuyerCardWallet(user, store);
  return store;
}

export function syncWalletFromBuyerLeads(user, leads = [], showcases = [], wallet = null) {
  if (!user) return wallet ?? loadBuyerCardWallet(user);
  const leadByShowcase = new Map(leads.map((lead) => [lead.showcase_id, lead]));
  let store = normalizeWalletStore(wallet ?? loadBuyerCardWallet(user));

  for (const showcase of showcases) {
    if (!showcase?.id) continue;
    const lead = leadByShowcase.get(showcase.id);
    store = recordListingCardSave(
      user,
      showcase,
      { source: formatLeadSource(lead) },
      store,
      { persist: false },
    );
  }

  saveBuyerCardWallet(user, store);
  return store;
}

export function getListingCardEntry(user, showcaseId, wallet = null) {
  const store = normalizeWalletStore(wallet ?? loadBuyerCardWallet(user));
  return store.byListing[showcaseId] || emptyWalletEntry();
}

export function updateListingCardEntry(user, showcaseId, patch, wallet = null) {
  const store = normalizeWalletStore(wallet ?? loadBuyerCardWallet(user));
  store.byListing[showcaseId] = {
    ...getListingCardEntry(user, showcaseId, store),
    showcaseId,
    ...patch,
  };
  saveBuyerCardWallet(user, store);
  return store;
}

export function showcaseToCardListing(showcase) {
  const location = parseShowcaseLocation(showcase.address);
  return {
    id: showcase.id,
    title: showcase.title,
    address: showcase.address,
    thumbnail_url: showcase.thumbnail_url,
    price: showcase.price,
    mls_link: showcase.mls_link,
    share_token: showcase.share_token,
    location,
    platform: getShowcasePlatform(showcase),
  };
}

/** Card image for the saved-cards page: a real card/photo or null (never a stock map). */
function resolveSavedCardImageUrl(showcase) {
  return cleanText(showcase?.business_card_url) || getDemoBusinessCardUrl() || null;
}

export function buildSavedListingCards(wallet, showcases = [], leads = []) {
  const store = normalizeWalletStore(wallet);
  const leadByShowcase = new Map(leads.map((lead) => [lead.showcase_id, lead]));
  const showcaseById = new Map(showcases.map((showcase) => [showcase.id, showcase]));

  return Object.values(store.byListing)
    .map((entry) => {
      const showcase = showcaseById.get(entry.showcaseId);
      if (!showcase) return null;
      const lead = leadByShowcase.get(entry.showcaseId);
      const location = parseShowcaseLocation(showcase.address);
      const brokerage = cleanText(showcase.realtor_brokerage) || cleanText(showcase.brokerage) || '';
      return {
        showcaseId: entry.showcaseId,
        realtorId: entry.realtorId || getRealtorIdFromShowcase(showcase),
        realtorName: agentDisplayName(showcase) || brokerage || 'Unknown agent',
        hasAgentName: Boolean(agentDisplayName(showcase)),
        brokerage,
        businessCardUrl: resolveSavedCardImageUrl(showcase),
        listing: showcaseToCardListing(showcase),
        listingTitle: cleanText(showcase.title) || cleanText(lead?.property_viewed) || 'Property',
        locationLabel: formatLocationLine(location),
        source: entry.source || formatLeadSource(lead),
        savedAt: entry.savedAt,
        lastSeenAt: entry.lastSeenAt,
        rating: entry.rating || 0,
        notes: entry.notes || '',
        visits: lead?.number_of_visits || 1,
      };
    })
    .filter(Boolean)
    .sort((a, b) => new Date(b.lastSeenAt || b.savedAt) - new Date(a.lastSeenAt || a.savedAt));
}

export function getRealtorOtherListings(realtorId, allShowcases = [], viewedShowcaseIds = new Set()) {
  return allShowcases
    .filter((showcase) => {
      if (!showcase?.id || viewedShowcaseIds.has(showcase.id)) return false;
      return getRealtorIdFromShowcase(showcase) === realtorId;
    })
    .map(showcaseToCardListing)
    .sort((a, b) => (a.title || '').localeCompare(b.title || ''));
}
