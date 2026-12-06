export const EVERYDAY_PLACE_TYPES = [
  { id: 'work', label: 'Work', icon: 'Briefcase', routeKey: 'to_work' },
  { id: 'school', label: 'School', icon: 'School', routeKey: 'to_school' },
  { id: 'hospital', label: 'Hospital', icon: 'Hospital', routeKey: 'to_hospital' },
  { id: 'grocery', label: 'Grocery', icon: 'ShoppingCart', routeKey: 'to_grocery' },
  { id: 'transport', label: 'Transit Hub', icon: 'TrainFront', routeKey: 'to_transport' },
  { id: 'custom', label: 'Other', icon: 'MapPin', routeKey: null },
];

const DEMO_STORAGE_PREFIX = 'hapstr-everyday-destinations-v1';

function parseBlob(leadRecord) {
  if (!leadRecord?.everyday_destinations) return {};
  try {
    const raw = leadRecord.everyday_destinations;
    return typeof raw === 'string' ? JSON.parse(raw) : raw;
  } catch {
    return {};
  }
}

export function getEverydayPlacesForShowcase(leadRecord, showcaseId) {
  const blob = parseBlob(leadRecord);
  return Array.isArray(blob[showcaseId]) ? blob[showcaseId] : [];
}

export function buildEverydayDestinationsPayload(leadRecord, showcaseId, places) {
  const blob = parseBlob(leadRecord);
  return {
    ...blob,
    [showcaseId]: places,
  };
}

export function upsertEverydayPlace(leadRecord, showcaseId, place) {
  const existing = getEverydayPlacesForShowcase(leadRecord, showcaseId);
  const next = existing.filter(item => item.type !== place.type);
  next.push(place);
  next.sort((a, b) => a.label.localeCompare(b.label));
  return buildEverydayDestinationsPayload(leadRecord, showcaseId, next);
}

export function routePlanKeyForType(type) {
  return EVERYDAY_PLACE_TYPES.find(item => item.id === type)?.routeKey || null;
}

export function incrementRoutePlanCount(routePlans = {}, routeKey) {
  if (!routeKey) return routePlans;
  return {
    ...routePlans,
    [routeKey]: (routePlans[routeKey] || 0) + 1,
  };
}

export function loadDemoEverydayPlaces(userEmail, showcaseId) {
  if (!userEmail || !showcaseId) return [];
  try {
    const raw = localStorage.getItem(`${DEMO_STORAGE_PREFIX}-${userEmail}`);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed[showcaseId]) ? parsed[showcaseId] : [];
  } catch {
    return [];
  }
}

export function saveDemoEverydayPlaces(userEmail, showcaseId, places) {
  if (!userEmail || !showcaseId) return;
  try {
    const key = `${DEMO_STORAGE_PREFIX}-${userEmail}`;
    const raw = localStorage.getItem(key);
    const parsed = raw ? JSON.parse(raw) : {};
    parsed[showcaseId] = places;
    localStorage.setItem(key, JSON.stringify(parsed));
  } catch {
    // quota / private mode
  }
}

export function upsertDemoEverydayPlace(userEmail, showcaseId, place) {
  const existing = loadDemoEverydayPlaces(userEmail, showcaseId);
  const next = existing.filter(item => item.type !== place.type);
  next.push(place);
  next.sort((a, b) => a.label.localeCompare(b.label));
  saveDemoEverydayPlaces(userEmail, showcaseId, next);
  return next;
}