/**
 * HapSTR unified demo platform.
 *
 * Single source of truth for Buyer · Realtor · Admin · Seller dashboards.
 * All mock KPIs, listings, buyers, workspaces, maps, and activity feeds
 * must derive from `demoBuyerIntelligence` — never invent parallel cities
 * (London, Miami, Sydney, etc.) or unrelated personas.
 */

import {
  DEMO_COMMENTS,
  DEMO_DESIGN_IDEAS,
  DEMO_INVITES,
  DEMO_LEADS,
  DEMO_MESSAGES,
  DEMO_SHOWCASES,
  DEMO_WORKSPACE_REALTORS,
  buildDemoChartData,
  buildDemoInsights,
  computeDemoWorkspaceStats,
  getDemoCommentsForShowcase,
  getDemoInvitesForShowcase,
} from '@/data/demoBuyerIntelligence';
import {
  buildTrafficAnalytics,
  buildRegistrationTrafficAnalytics,
  buildPlatformSalesFunnel,
} from '@/features/admin/data/adminTrafficAnalytics';

/** Canonical demo realtor — every dashboard should reference this persona. */
export const DEMO_PRIMARY_REALTOR = {
  id: 'demo-realtor',
  name: 'Alex Rivera',
  email: 'alex.rivera@hapstr.com',
  phone: '+1 925 555 0100',
  title: 'Realtor',
  brokerage: 'Pacific Realty Group',
  brokerage_id: 'brk-pacific',
  status: 'Online',
  country: 'US',
};

/** Unique buyer personas (dedupe household / multi-listing rows by email). */
export function getDemoBuyersUnique(leads = DEMO_LEADS) {
  const byEmail = new Map();
  leads.forEach((lead) => {
    const key = (lead.email || lead.id).toLowerCase();
    const existing = byEmail.get(key);
    if (!existing || (lead.buyer_intent_score || 0) > (existing.buyer_intent_score || 0)) {
      byEmail.set(key, lead);
    }
  });
  return [...byEmail.values()];
}

function parsePrice(price) {
  if (typeof price === 'number') return price;
  const n = Number(String(price || '').replace(/[^0-9.]/g, ''));
  return Number.isFinite(n) ? n : 0;
}

function countBy(items, keyFn) {
  const map = new Map();
  items.forEach((item) => {
    const k = keyFn(item) || 'Unknown';
    map.set(k, (map.get(k) || 0) + 1);
  });
  return [...map.entries()]
    .map(([name, value]) => ({ name, value }))
    .sort((a, b) => b.value - a.value);
}

function realtorForShowcase(showcaseId) {
  return DEMO_WORKSPACE_REALTORS[showcaseId] || {
    name: DEMO_PRIMARY_REALTOR.name,
    email: DEMO_PRIMARY_REALTOR.email,
    phone: DEMO_PRIMARY_REALTOR.phone,
    title: DEMO_PRIMARY_REALTOR.title,
  };
}

/** Admin / platform listing rows derived from the same DEMO_SHOWCASES. */
export function buildAdminListings(showcases = DEMO_SHOWCASES, leads = DEMO_LEADS) {
  return showcases.map((s) => {
    const listingLeads = leads.filter((l) => l.showcase_id === s.id);
    const realtor = realtorForShowcase(s.id);
    return {
      id: s.id,
      address: s.address,
      title: s.title,
      owner: realtor.name,
      realtor_email: realtor.email,
      status: s.status || 'active',
      source: s.mls_link?.includes('zillow') ? 'zillow' : s.mls_link?.includes('redfin') ? 'redfin' : 'mls',
      views: s.view_count || listingLeads.reduce((sum, l) => sum + (l.number_of_visits || 0), 0),
      shares: (s.buyer_share_count || 0) + (s.realtor_share_count || 0),
      favorites: listingLeads.filter((l) => (l.saved_properties || []).includes(s.id)).length,
      aiSummaryGenerated: true,
      thumbnailUrl: s.thumbnail_url,
      city: s.address?.split(',').slice(-2, -1)?.[0]?.trim() || '',
      price: parsePrice(s.price),
      property_type: s.property_type,
      beds: s.beds,
      baths: s.baths,
      lat: s.lat,
      lng: s.lng,
      createdAt: s.created_date || s.updated_date || null,
      isSample: false,
      share_token: s.share_token,
    };
  });
}

/** Admin users = platform admin + demo realtor + unique buyers from DEMO_LEADS. */
export function buildAdminUsers(leads = DEMO_LEADS) {
  const buyers = getDemoBuyersUnique(leads);
  const realtor = DEMO_PRIMARY_REALTOR;
  const teamRealtors = Object.values(DEMO_WORKSPACE_REALTORS).reduce((acc, r) => {
    if (!acc.find((x) => x.email === r.email)) acc.push(r);
    return acc;
  }, []);

  const users = [
    {
      id: 'usr-admin',
      name: 'Kai-Yin Lin',
      email: 'hapstrca@gmail.com',
      role: 'admin',
      isRegistered: true,
      company: 'HapSTR',
      status: 'active',
      signupDate: '2025-11-02T10:00:00Z',
      country: 'US',
      signupCountry: 'US',
      signupState: 'CA',
      signupTrafficSource: 'Direct Link',
      signupReferrer: '',
      workspaceCount: DEMO_SHOWCASES.length,
      aiUsage: 940,
      avatarUrl: '',
    },
    ...teamRealtors.map((r, i) => ({
      id: `usr-realtor-${i + 1}`,
      name: r.name,
      email: r.email,
      role: 'realtor',
      isRegistered: true,
      company: realtor.brokerage,
      status: 'active',
      signupDate: '2026-03-14T15:10:00Z',
      country: 'US',
      signupCountry: 'US',
      signupState: 'CA',
      signupTrafficSource: 'Google',
      signupReferrer: 'https://google.com',
      workspaceCount: DEMO_SHOWCASES.filter((s) => realtorForShowcase(s.id).email === r.email).length,
      aiUsage: 400 + i * 80,
      avatarUrl: '',
    })),
    ...buyers.map((b, i) => ({
      id: `usr-buyer-${b.id || i}`,
      name: b.lead_name,
      email: b.email,
      role: 'buyer',
      isRegistered: false,
      company: '—',
      status: 'active',
      signupDate: b.created_date || b.first_visit_at,
      country: b.country || 'US',
      signupCountry: b.country || 'US',
      signupState: b.state || '',
      signupTrafficSource: b.first_touch_source || b.traffic_source || 'Direct Link',
      signupReferrer: '',
      workspaceCount: new Set([
        ...(b.saved_properties || []),
        ...(b.shared_properties || []),
        b.showcase_id,
      ].filter(Boolean)).size,
      aiUsage: b.ai_chat_messages || 0,
      avatarUrl: '',
      city: b.city,
    })),
  ];

  return users;
}

export function buildAdminCompanies() {
  return [
    {
      id: 'co-pacific',
      name: DEMO_PRIMARY_REALTOR.brokerage,
      type: 'brokerage',
      owner: DEMO_PRIMARY_REALTOR.name,
      members: Object.keys(DEMO_WORKSPACE_REALTORS).length + 2,
      listings: DEMO_SHOWCASES.length,
      subscription: 'Professional',
      crmConnected: true,
      logoUrl: '',
    },
  ];
}

/** Workspaces = one per active listing, stats from invites/comments/designs. */
export function buildAdminWorkspaces(showcases = DEMO_SHOWCASES, leads = DEMO_LEADS) {
  return showcases.map((s) => {
    const stats = computeDemoWorkspaceStats(s);
    const primaryBuyer = leads.find((l) => l.showcase_id === s.id);
    const invites = getDemoInvitesForShowcase(s.id);
    const comments = getDemoCommentsForShowcase(s.id);
    return {
      id: `ws-${s.id}`,
      name: primaryBuyer
        ? `${primaryBuyer.lead_name.split(' ').slice(-1)[0]} Family — ${s.title.split(' in ').pop() || s.title}`
        : s.title,
      owner: primaryBuyer?.lead_name || realtorForShowcase(s.id).name,
      members: Math.max(1, invites.length + 1),
      pins: comments.filter((c) => c.pin_context || c.pin_lat != null).length,
      comments: stats.comments + stats.notes,
      files: DEMO_DESIGN_IDEAS.filter((d) => d.showcase_id === s.id && d.type !== 'ai_generated').length,
      propertyCount: 1,
      aiIdeas: stats.aiDesigns,
      listing_id: s.id,
      address: s.address,
    };
  });
}

export function buildAdminKpis(leads = DEMO_LEADS, showcases = DEMO_SHOWCASES) {
  const buyers = getDemoBuyersUnique(leads);
  const realtors = new Set(Object.values(DEMO_WORKSPACE_REALTORS).map((r) => r.email));
  const totalVisits = leads.reduce((s, l) => s + (l.number_of_visits || 0), 0);
  const saves = leads.reduce((s, l) => s + (l.saved_properties?.length || 0), 0);
  const shares = leads.reduce((s, l) => s + (l.shared_properties?.length || 0) + (l.listing_shares || 0), 0);
  const ready = leads.filter((l) => l.purchase_readiness === 'Ready to Buy').length;
  const hot = leads.filter((l) => (l.buyer_intent_score || 0) >= 70).length;
  const avgIntent = leads.length
    ? Math.round(leads.reduce((s, l) => s + (l.buyer_intent_score || 0), 0) / leads.length)
    : 0;

  return {
    totalUsers: buyers.length + realtors.size + 1,
    buyers: buyers.length,
    realtors: realtors.size,
    companies: 1,
    dailyActiveUsers: Math.max(buyers.length, hot + 2),
    newSignupsToday: Math.min(3, buyers.length),
    listingsImportedToday: showcases.length,
    aiRequestsToday: leads.reduce((s, l) => s + (l.ai_chat_messages || 0), 0) * 4,
    workspacesCreatedToday: showcases.length,
    conversionRate: totalVisits ? Math.round((ready / totalVisits) * 1000) / 1000 : 0,
    revenueMrr: 149,
    systemHealth: 'healthy',
    // Extra demo-synced metrics for analytics panels
    totalVisits,
    saves,
    shares,
    hotBuyers: hot,
    avgIntent,
    listings: showcases.length,
  };
}

export function buildAdminAnalytics(leads = DEMO_LEADS) {
  const chart = buildDemoChartData(leads);
  const traffic = buildTrafficAnalytics({ leads, mode: 'demo' });
  const buyers = getDemoBuyersUnique(leads);
  const demoTrafficEvents = [
    ...leads.map((l, i) => ({
      phase: 'pre_registration',
      event_type: 'page_view',
      path: i % 3 === 0 ? '/buyer-open-house' : '/',
      visitor_id: `demo-land-${l.id || i}`,
      country: l.country || 'US',
      traffic_source: l.first_touch_source || l.traffic_source || 'Direct Link',
      device_type: l.device_type || 'Unknown',
    })),
    ...leads.slice(0, Math.max(4, Math.floor(leads.length * 0.55))).map((l, i) => ({
      event_type: 'interaction',
      action_label: i % 2 === 0 ? 'open_house_cta_click:hero' : 'landing_primary_cta_click:nav',
      path: '/buyer-open-house',
      visitor_id: `demo-land-${l.id || i}`,
    })),
    ...leads.slice(0, Math.max(3, Math.floor(leads.length * 0.6))).map((l) => ({
      phase: 'post_registration',
      event_type: 'page_view',
      path: '/my-properties/dashboard',
      visitor_id: `demo-post-${l.id}`,
      country: l.country || 'US',
      traffic_source: l.last_touch_source || l.traffic_source || 'Direct Link',
      device_type: l.device_type || 'Unknown',
    })),
    ...buyers.slice(0, 4).map((b) => ({
      phase: 'pre_registration',
      event_type: 'registration_complete',
      country: b.country || 'US',
      traffic_source: b.first_touch_source || b.traffic_source || 'Direct Link',
    })),
  ];
  const registrationTraffic = buildRegistrationTrafficAnalytics({
    events: demoTrafficEvents,
    mode: 'demo',
  });
  const platformSalesFunnel = buildPlatformSalesFunnel({
    events: demoTrafficEvents,
    captures: leads.slice(0, Math.max(3, Math.floor(leads.length * 0.35))).map((l, i) => ({
      id: `demo-cap-${l.id || i}`,
      media_type: i % 3 === 0 ? 'note' : 'photo',
      image_url: i % 3 === 0 ? undefined : 'https://example.com/photo.jpg',
      note_text: i % 3 === 0 ? 'Loved the kitchen light' : undefined,
      guest_claim_id: `demo-claim-${l.id || i}`,
      buyer_name: l.full_name || l.name || `Buyer ${i}`,
    })),
    invites: leads.slice(0, Math.max(2, Math.floor(leads.length * 0.2))).map((l, i) => ({
      id: `demo-inv-${l.id || i}`,
      invitee_email: l.email || `family${i}@example.com`,
      status: i % 2 === 0 ? 'accepted' : 'pending',
      accepted_at: i % 2 === 0 ? new Date().toISOString() : undefined,
    })),
    mode: 'demo',
  });
  const viewed = leads.length;
  const saved = leads.filter((l) => (l.saved_properties || []).length > 0).length;
  const shared = leads.filter((l) => (l.shared_properties || []).length > 0 || (l.listing_shares || 0) > 0).length;
  const discussed = leads.filter((l) => (l.ai_chat_messages || 0) > 0 || (l.collaborators_count || 0) > 0).length;
  const ready = leads.filter((l) => l.purchase_readiness === 'Ready to Buy' || l.status === 'Hot').length;

  return {
    dau: chart.map((row) => ({ day: row.day, users: row.buyers })),
    funnel: [
      { stage: 'Viewed', value: viewed },
      { stage: 'Saved', value: saved },
      { stage: 'Shared', value: shared },
      { stage: 'Discussion', value: discussed },
      { stage: 'Ready / Hot', value: ready },
    ],
    platformSalesFunnel,
    countries: traffic.countries.length ? traffic.countries : [{ name: 'US', value: 100, count: viewed }],
    cities: traffic.cities,
    devices: traffic.devices.length
      ? traffic.devices
      : [
          { name: 'Mobile', value: 60, count: 0 },
          { name: 'Desktop', value: 40, count: 0 },
        ],
    sources: traffic.sources,
    referrers: traffic.referrers,
    visitSources: traffic.visitSources,
    channels: traffic.channels,
    registrationTraffic,
    insights: [
      ...platformSalesFunnel.insights,
      ...traffic.insights,
      ...registrationTraffic.insights,
      ...buildDemoInsights(leads, DEMO_SHOWCASES).map((i) => i.text),
    ].slice(0, 10),
  };
}

export function buildAdminActivities(leads = DEMO_LEADS, comments = DEMO_COMMENTS, messages = DEMO_MESSAGES) {
  const items = [];

  leads.slice(0, 6).forEach((l, i) => {
    items.push({
      id: `act-lead-${l.id}`,
      text: `${l.lead_name} engaged with ${l.property_viewed}`,
      at: l.last_activity || l.created_date,
      sort: l.last_activity || l.created_date,
    });
    if ((l.saved_properties || []).length) {
      items.push({
        id: `act-save-${l.id}`,
        text: `${l.lead_name} saved a listing`,
        at: l.last_activity || l.created_date,
        sort: l.last_activity || l.created_date,
      });
    }
    if (i < 2 && (l.shared_properties || []).length) {
      items.push({
        id: `act-share-${l.id}`,
        text: `${l.lead_name} shared ${l.property_viewed}`,
        at: l.last_activity || l.created_date,
        sort: l.last_activity || l.created_date,
      });
    }
  });

  comments.slice(0, 4).forEach((c) => {
    items.push({
      id: `act-comment-${c.id}`,
      text: `${c.author_name} commented: “${String(c.content || '').slice(0, 48)}${(c.content || '').length > 48 ? '…' : ''}”`,
      at: c.created_date,
      sort: c.created_date,
    });
  });

  messages.slice(0, 3).forEach((m) => {
    items.push({
      id: `act-msg-${m.id}`,
      text: `${m.sender_name || 'Participant'} messaged about ${m.showcase_title}`,
      at: m.created_date,
      sort: m.created_date,
    });
  });

  return items
    .sort((a, b) => new Date(b.sort || 0) - new Date(a.sort || 0))
    .slice(0, 12)
    .map(({ id, text, at }) => ({ id, text, at }));
}

export function buildAdminRecent() {
  return {
    signups: buildAdminUsers().filter((u) => u.role === 'buyer').slice(0, 3),
    listings: buildAdminListings().slice(0, 3),
    workspaces: buildAdminWorkspaces().slice(0, 3),
    errors: [],
  };
}

export {
  DEMO_SHOWCASES,
  DEMO_LEADS,
  DEMO_COMMENTS,
  DEMO_INVITES,
  DEMO_MESSAGES,
  DEMO_DESIGN_IDEAS,
  DEMO_WORKSPACE_REALTORS,
  buildDemoChartData,
  buildDemoInsights,
  computeDemoWorkspaceStats,
};