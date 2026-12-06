import { DATE_PRESETS } from '../types';

export function resolveDateRange(filters = {}) {
  const now = new Date();
  const end = new Date(now);
  end.setHours(23, 59, 59, 999);
  const start = new Date(now);
  start.setHours(0, 0, 0, 0);

  switch (filters.datePreset) {
    case 'yesterday':
      start.setDate(start.getDate() - 1);
      end.setDate(end.getDate() - 1);
      break;
    case 'last_7':
      start.setDate(start.getDate() - 6);
      break;
    case 'last_30':
      start.setDate(start.getDate() - 29);
      break;
    case 'custom':
      if (filters.customFrom) start.setTime(new Date(filters.customFrom).getTime());
      if (filters.customTo) {
        const to = new Date(filters.customTo);
        to.setHours(23, 59, 59, 999);
        end.setTime(to.getTime());
      }
      break;
    case 'today':
    default:
      break;
  }
  return { start, end };
}

export function filterEvents(events = [], filters = {}, { realtorId = null, brokerageId = null } = {}) {
  const { start, end } = resolveDateRange(filters);
  return events.filter((e) => {
    const t = new Date(e.timestamp).getTime();
    if (Number.isNaN(t) || t < start.getTime() || t > end.getTime()) return false;
    if (realtorId && e.realtor_id !== realtorId) return false;
    if (brokerageId && e.brokerage_id !== brokerageId) return false;
    if (filters.listingId && e.listing_id !== filters.listingId) return false;
    if (filters.realtorId && e.realtor_id !== filters.realtorId) return false;
    if (filters.brokerageId && e.brokerage_id !== filters.brokerageId) return false;
    if (filters.city && e.city !== filters.city) return false;
    if (filters.propertyType && e.property_type !== filters.propertyType) return false;
    if (filters.priceMin != null && (e.price == null || e.price < filters.priceMin)) return false;
    if (filters.priceMax != null && (e.price == null || e.price > filters.priceMax)) return false;
    if (filters.bedrooms != null && (e.bedrooms == null || e.bedrooms < filters.bedrooms)) return false;
    return true;
  });
}

/** Grid-bin clustering for zoomed-out heat points. */
export function clusterPoints(points = [], precision = 2) {
  const buckets = new Map();
  points.forEach((p) => {
    const key = `${p.lat.toFixed(precision)},${p.lng.toFixed(precision)}`;
    const existing = buckets.get(key);
    if (!existing) {
      buckets.set(key, {
        id: key,
        lat: p.lat,
        lng: p.lng,
        weight: p.weight || 1,
        count: 1,
        intent_sum: p.intent_score || 0,
        intent_n: p.intent_score ? 1 : 0,
        listing_ids: p.listing_id ? new Set([p.listing_id]) : new Set(),
        city: p.city || '',
      });
      return;
    }
    existing.weight += p.weight || 1;
    existing.count += 1;
    if (p.intent_score) {
      existing.intent_sum += p.intent_score;
      existing.intent_n += 1;
    }
    if (p.listing_id) existing.listing_ids.add(p.listing_id);
  });

  return [...buckets.values()].map((b) => ({
    id: b.id,
    lat: b.lat,
    lng: b.lng,
    weight: b.weight,
    count: b.count,
    intent_score: b.intent_n ? b.intent_sum / b.intent_n : null,
    listing_count: b.listing_ids.size,
    city: b.city,
  }));
}

export function eventsToHeatPoints(events = []) {
  return events
    .filter((e) => e.latitude && e.longitude)
    .map((e) => ({
      id: e.event_id,
      lat: e.latitude,
      lng: e.longitude,
      weight: e.weight || 1,
      intent_score: e.intent_score,
      listing_id: e.listing_id,
      city: e.city,
      event_type: e.event_type,
    }));
}

export function datePresetLabel(value) {
  return DATE_PRESETS.find((p) => p.value === value)?.label || value;
}
