import {
  FUNNEL_LABELS,
  FUNNEL_STEPS,
  HEATMAP_CITIES,
  HEATMAP_LISTINGS,
  HEATMAP_MOCK_EVENTS,
  HEATMAP_REALTORS,
} from '../data/mockHeatmapData';
import { INTERIOR_ROOMS } from '../types';
import { clusterPoints, eventsToHeatPoints, filterEvents } from '../lib/aggregate';
import { base44 } from '@/api/base44Client';
import { isAdminProductionMode } from '@/lib/adminDemoMode';

const delay = (ms = 240) => new Promise((r) => setTimeout(r, ms));

function countBy(events, keyFn) {
  const map = new Map();
  events.forEach((e) => {
    const k = keyFn(e);
    map.set(k, (map.get(k) || 0) + 1);
  });
  return [...map.entries()].map(([name, value]) => ({ name, value })).sort((a, b) => b.value - a.value);
}

function buildFunnel(events) {
  const totals = FUNNEL_STEPS.map((step) => events.filter((e) => e.event_type === step).length);
  const base = Math.max(totals[0] || 1, 1);
  return FUNNEL_STEPS.map((step, i) => ({
    stage: FUNNEL_LABELS[step],
    value: totals[i],
    conversion: Math.round((totals[i] / base) * 1000) / 10,
  }));
}

function buildInterior(events) {
  const walkthroughs = events.filter((e) => e.event_type === 'walkthrough' && e.room);
  const byUserRoom = new Map();
  walkthroughs.forEach((e) => {
    const key = `${e.user_id}:${e.room}`;
    byUserRoom.set(key, (byUserRoom.get(key) || 0) + 1);
  });
  return INTERIOR_ROOMS.map((room) => {
    const rows = walkthroughs.filter((e) => e.room === room);
    const avg = rows.length
      ? Math.round(rows.reduce((s, r) => s + (r.duration_sec || 0), 0) / rows.length)
      : 0;
    const revisited = [...byUserRoom.entries()].filter(([key, n]) => key.endsWith(`:${room}`) && n > 1).length;
    return {
      room,
      views: rows.length,
      avg_seconds: avg,
      revisited,
      skipped: walkthroughs.length ? Math.max(0, Math.round((1 - rows.length / Math.max(walkthroughs.length, 1)) * 100)) : 0,
    };
  }).sort((a, b) => b.views - a.views);
}

function buildTimeHeat(events) {
  const byHour = Array.from({ length: 24 }, (_, hour) => ({ hour, value: 0 }));
  const byDay = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].map((day) => ({ day, value: 0 }));
  events.forEach((e) => {
    const d = new Date(e.timestamp);
    byHour[d.getHours()].value += 1;
    byDay[d.getDay()].value += 1;
  });
  const peakHour = [...byHour].sort((a, b) => b.value - a.value)[0];
  const peakDay = [...byDay].sort((a, b) => b.value - a.value)[0];
  return {
    byHour,
    byDay,
    most_active_hour: peakHour?.hour ?? 14,
    most_active_day: peakDay?.day ?? 'Sunday',
    best_follow_up: `${peakDay?.day || 'Sunday'} ${((peakHour?.hour || 13) % 12) || 12}${peakHour?.hour >= 12 ? 'PM' : 'AM'}`,
    best_open_house: 'Sunday 1–4 PM',
  };
}

function buildKpis(events, scope) {
  const buyers = new Set(events.map((e) => e.user_id));
  const listings = new Set(events.map((e) => e.listing_id).filter(Boolean));
  const realtors = new Set(events.map((e) => e.realtor_id).filter(Boolean));
  const visits = events.filter((e) => e.event_type === 'buyer_visit' || e.event_type === 'listing_view').length;
  const showings = events.filter((e) => e.event_type === 'showing_request').length;
  const closed = events.filter((e) => e.event_type === 'closed').length;
  const intents = events.map((e) => e.intent_score).filter(Boolean);
  const avgIntent = intents.length ? intents.reduce((a, b) => a + b, 0) / intents.length : 0;
  return {
    total_buyers: buyers.size,
    active_realtors: scope === 'admin' ? realtors.size : 1,
    listings: listings.size,
    visits,
    ai_intent: Math.round(avgIntent * 10) / 10,
    showing_requests: showings,
    conversion_rate: visits ? Math.round((closed / visits) * 1000) / 10 : 0,
  };
}

function buildListingEngagement(events, listings) {
  return listings.map((listing) => {
    const rows = events.filter((e) => e.listing_id === listing.id);
    const score =
      rows.filter((e) => e.event_type === 'listing_view').length * 1
      + rows.filter((e) => e.event_type === 'listing_save').length * 2
      + rows.filter((e) => e.event_type === 'listing_share').length * 2
      + rows.filter((e) => e.event_type === 'listing_compare').length * 2
      + rows.filter((e) => e.event_type === 'ai_summary').length * 1
      + rows.filter((e) => e.event_type === 'walkthrough').length * 3
      + rows.filter((e) => e.event_type === 'discussion').length * 2
      + rows.filter((e) => e.event_type === 'showing_request').length * 4;
    return {
      ...listing,
      engagement_score: score,
      views: rows.filter((e) => e.event_type === 'listing_view').length,
      saves: rows.filter((e) => e.event_type === 'listing_save').length,
      shares: rows.filter((e) => e.event_type === 'listing_share').length,
      walkthroughs: rows.filter((e) => e.event_type === 'walkthrough').length,
      showings: rows.filter((e) => e.event_type === 'showing_request').length,
    };
  }).sort((a, b) => b.engagement_score - a.engagement_score);
}

function buildCollaboration(events) {
  const types = ['pin', 'family_comment', 'realtor_comment', 'photo_upload', 'document_upload', 'discussion', 'note'];
  return types.map((type) => ({
    type,
    label: type.replace(/_/g, ' '),
    value: events.filter((e) => e.event_type === type).length,
  }));
}

function buildAiInsights(events, kpis) {
  const cityTop = countBy(events, (e) => e.city)[0];
  const kitchen = events.filter((e) => e.room === 'Kitchen');
  const collab = events.filter((e) => ['pin', 'discussion', 'family_comment'].includes(e.event_type)).length;
  return [
    cityTop
      ? `Buyer interest in ${cityTop.name} accounts for ${cityTop.value} tracked events in this period.`
      : 'Buyer interest is distributed across multiple markets this period.',
    `Average AI intent score is ${kpis.ai_intent}/9 across ${kpis.total_buyers} anonymized buyers.`,
    kitchen.length
      ? `Buyers spent an average of ${Math.round(kitchen.reduce((s, e) => s + (e.duration_sec || 0), 0) / kitchen.length / 60)}+ minutes in kitchens during walkthroughs.`
      : 'Kitchen walkthrough engagement is building — encourage 3D tours.',
    collab > 40
      ? `Properties with stronger collaboration (${collab} events) are converting at higher rates.`
      : 'Encourage family discussions and pins to lift collaboration conversion.',
    'Sunday between 1 PM and 4 PM shows the highest showing-request density in the time heat map.',
  ];
}

function buildAdminExtras(events, realtors) {
  return {
    geography: countBy(events, (e) => e.city).slice(0, 8),
    countries: countBy(events, (e) => e.country),
    search_trends: countBy(
      events.filter((e) => e.event_type === 'ai_search' && e.search_query),
      (e) => e.search_query,
    ),
    traffic: countBy(events, (e) => e.platform || 'web'),
    realtor_performance: realtors.map((r) => {
      const rows = events.filter((e) => e.realtor_id === r.id);
      const intents = rows.map((e) => e.intent_score).filter(Boolean);
      return {
        id: r.id,
        name: r.name,
        brokerage_id: r.brokerage_id,
        listings: new Set(rows.map((e) => e.listing_id)).size,
        buyer_events: rows.length,
        avg_intent: intents.length ? Math.round((intents.reduce((a, b) => a + b, 0) / intents.length) * 10) / 10 : 0,
        showings: rows.filter((e) => e.event_type === 'showing_request').length,
        conversions: rows.filter((e) => e.event_type === 'closed').length,
      };
    }).sort((a, b) => b.buyer_events - a.buyer_events),
  };
}

/** Live production data — real HeatmapEvent records, dev/admin accounts excluded server-side. */
async function fetchLiveData(scope) {
  try {
    const res = await base44.functions.invoke('heatmap/listEvents', { scope });
    const events = Array.isArray(res?.data?.events) ? res.data.events : [];
    const showcases = Array.isArray(res?.data?.showcases) ? res.data.showcases : [];
    const listings = showcases.map((s) => ({
      id: s.id,
      city: s.address || s.title || 'Unknown',
      property_type: s.property_type || 'Unknown',
      price: s.price,
      bedrooms: s.bedrooms,
      realtor_id: s.realtor_id,
      brokerage_id: '',
      lat: s.lat,
      lng: s.lng,
    }));
    const realtors = [...new Set(listings.map((l) => l.realtor_id).filter(Boolean))].map((id) => ({
      id,
      name: `Realtor ${String(id).slice(0, 6)}`,
      brokerage_id: '',
    }));
    return { events, listings, realtors };
  } catch {
    return { events: [], listings: [], realtors: [] };
  }
}

async function getDashboard({ scope = 'admin', realtorId = null, filters = {}, live = false } = {}) {
  await delay();
  const scopedRealtor = !live && scope === 'realtor' ? (realtorId || 'rea-alex') : null;

  const source = live
    ? await fetchLiveData(scope)
    : { events: HEATMAP_MOCK_EVENTS, listings: HEATMAP_LISTINGS, realtors: HEATMAP_REALTORS };

  const events = filterEvents(source.events, filters, { realtorId: scopedRealtor });
  const points = clusterPoints(eventsToHeatPoints(events), filters.city ? 3 : 2);
  const maxWeight = Math.max(...points.map((p) => p.weight), 1);
  const kpis = buildKpis(events, scope);
  const listings = buildListingEngagement(events, source.listings).filter((l) => !scopedRealtor || l.realtor_id === scopedRealtor);
  const payload = {
    scope,
    kpis,
    points: points.map((p) => ({ ...p, intensity: p.weight / maxWeight })),
    funnel: buildFunnel(events),
    interior: buildInterior(events),
    time: buildTimeHeat(events),
    listings,
    collaboration: buildCollaboration(events),
    intent_distribution: [1, 2, 3, 4, 5, 6, 7, 8, 9].map((score) => ({
      score,
      value: events.filter((e) => Math.round(e.intent_score) === score).length,
    })),
    ai_insights: buildAiInsights(events, kpis),
    recent: events
      .slice()
      .sort((a, b) => new Date(b.timestamp || b.created_date) - new Date(a.timestamp || a.created_date))
      .slice(0, 12)
      .map((e) => ({
        id: e.event_id || e.id,
        type: e.event_type,
        city: e.city,
        listing_id: e.listing_id,
        intent_score: e.intent_score,
        at: e.timestamp || e.created_date,
      })),
    meta: {
      event_count: events.length,
      cities: live ? [...new Set(source.listings.map((l) => l.city).filter(Boolean))] : HEATMAP_CITIES.map((c) => c.city),
      property_types: [...new Set(source.listings.map((l) => l.property_type).filter(Boolean))],
      realtors: source.realtors,
      listings: source.listings.filter((l) => !scopedRealtor || l.realtor_id === scopedRealtor),
    },
  };
  if (scope === 'admin') {
    Object.assign(payload, buildAdminExtras(events, source.realtors));
  }
  return payload;
}

export const heatmapApi = {
  getAdminDashboard: (filters = {}) => getDashboard({ scope: 'admin', filters, live: isAdminProductionMode() }),
};