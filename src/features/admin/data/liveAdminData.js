/**
 * Live admin inventory — production mode only.
 * Never returns demo personas (Carlos, Park family, Alex Rivera fixtures, etc.).
 */

import { base44 } from '@/api/base44Client';
import {
  PRODUCTION_ADMIN_ACTIVITIES,
  PRODUCTION_ADMIN_ANALYTICS,
  PRODUCTION_ADMIN_COMPANIES,
  PRODUCTION_ADMIN_FEATURE_FLAGS,
  PRODUCTION_ADMIN_INTEGRATIONS,
  PRODUCTION_ADMIN_TICKETS,
  PRODUCTION_ADMIN_WORKSPACES,
} from '@/features/admin/data/productionAdminData';
import {
  buildTrafficAnalytics,
  buildRegistrationTrafficAnalytics,
  buildPlatformSalesFunnel,
} from '@/features/admin/data/adminTrafficAnalytics';
import filterAdminRecords from '@/features/admin/data/filterAdminRecords';
import { cleanListingText } from '@/lib/listingDetails';
import { getPosthogGeoSnapshot } from '@/features/admin/data/posthogGeoSnapshot';
import { buildAdminUserMetrics } from '@/lib/adminUserMetrics';
import { accountIdForAdminUser, formatAnonymousVisitorLabel } from '@/lib/adminAccountId';
import { getInternalMatcher } from '@/lib/internalAccounts';
import { isExternalListing, sumAiRequests } from '@/lib/adminDashboardMetrics';
import { normalizeListingStatus } from '@/lib/adminStatusMix';

async function safeList(label, fn) {
  try {
    const rows = await fn();
    return Array.isArray(rows) ? await filterAdminRecords(rows) : [];
  } catch (err) {
    console.warn(`[admin-live] ${label} fetch failed:`, err?.message || err);
    return [];
  }
}

function daysAgo(n) {
  return Date.now() - n * 24 * 60 * 60 * 1000;
}

function activityTs(row) {
  const raw = row?.last_activity || row?.updated_date || row?.created_date || row?.signupDate;
  const t = raw ? Date.parse(raw) : NaN;
  return Number.isFinite(t) ? t : 0;
}

function withTimeout(promise, ms, label) {
  return new Promise((resolve) => {
    let settled = false;
    const timer = setTimeout(() => {
      if (settled) return;
      settled = true;
      console.warn(`[admin-live] ${label} timed out after ${ms}ms`);
      resolve({ ok: false, timedOut: true, value: null });
    }, ms);
    Promise.resolve(promise).then(
      (value) => {
        if (settled) return;
        settled = true;
        clearTimeout(timer);
        resolve({ ok: true, value });
      },
      (err) => {
        if (settled) return;
        settled = true;
        clearTimeout(timer);
        console.warn(`[admin-live] ${label} failed:`, err?.message || err);
        resolve({ ok: false, value: null, error: err });
      },
    );
  });
}

async function fetchVisitorCountLive() {
  const result = await withTimeout(
    base44.functions.invoke('analytics/visitorCount', {}),
    4_000,
    'visitorCount',
  );
  const count = result.value?.data?.count;
  if (typeof count === 'number' && Number.isFinite(count) && count >= 0) {
    return Math.round(count);
  }
  // Landing social-proof cache — keep dashboard/Users aligned when the function is slow.
  try {
    const cached = Number(localStorage.getItem('hapstr-visitor-count-v1'));
    if (Number.isFinite(cached) && cached > 0) return Math.round(cached);
  } catch { /* private mode */ }
  return 0;
}

export async function fetchLiveInternalAccountRules() {
  const result = await withTimeout(
    base44.entities.InternalAccount.list('-created_date', 200),
    6_000,
    'InternalAccount.list',
  );
  return Array.isArray(result.value) ? result.value : [];
}

function mapEntityUser(u) {
  const email = String(u.email || '').trim().toLowerCase();
  return {
    id: u.id || `user-${email}`,
    name: u.full_name || u.name || (email ? email.split('@')[0] : 'User'),
    email,
    role: u.role === 'admin' ? 'admin' : u.role === 'realtor' ? 'realtor' : 'buyer',
    isRegistered: true,
    company: u.company || u.brokerage || '—',
    status: u.is_disabled || u.status === 'suspended' ? 'suspended' : 'active',
    signupDate: u.created_date || null,
    country: u.country || '—',
    signupCountry: u.signup_country || u.country || '—',
    signupState: u.signup_state || '',
    signupTrafficSource: u.signup_traffic_source || '—',
    signupReferrer: u.signup_referrer || '',
    workspaceCount: 0,
    aiUsage: 0,
    avatarUrl: u.avatar_url || '',
  };
}

async function loadAdminUsers() {
  const primary = await withTimeout(
    base44.functions.invoke('admin/listPlatformUsers', {}),
    8_000,
    'listPlatformUsers',
  );
  const users = primary.value?.data?.users;
  if (Array.isArray(users)) return { users: await filterAdminRecords(users), failed: false };

  // Fallback when the function is undeployed / 403 / slow — still fill the Users table.
  const fallback = await withTimeout(
    base44.entities.User.list('-created_date', 500),
    8_000,
    'User.list',
  );
  if (Array.isArray(fallback.value) && fallback.value.length) {
    return { users: await filterAdminRecords(fallback.value.map(mapEntityUser)), failed: false };
  }
  // Both sources errored or timed out: that is "unavailable", not "no users".
  return { users: [], failed: !primary.ok && !fallback.ok };
}

export async function fetchLiveAdminUsers() {
  return (await loadAdminUsers()).users;
}

/** Same list, but throws when both sources failed, so the Users page can show an error with Retry instead of "No users yet". */
export async function fetchLiveAdminUsersStrict() {
  const { users, failed } = await loadAdminUsers();
  if (failed) throw new Error('Users are unavailable');
  return users;
}

const POSTHOG_GEO_LINKS = {
  dashboard: 'https://us.posthog.com/project/526357/dashboard/2391814',
  webGeo: 'https://us.posthog.com/project/526357/web?tab=geography',
  worldMap: 'https://us.posthog.com/project/526357/insights/iBa0xvTK',
  cityTable: 'https://us.posthog.com/project/526357/insights/rv74CgzJ',
  endpoint: 'https://us.posthog.com/project/526357/endpoints/hapstr-admin-geo-30d',
};

function withGeoLinks(payload) {
  return {
    ...payload,
    links: { ...POSTHOG_GEO_LINKS, ...(payload?.links || {}) },
  };
}

function isMissingFunctionError(err) {
  const status = err?.response?.status || err?.status || err?.statusCode;
  const msg = String(err?.message || err || '').toLowerCase();
  return status === 404 || msg.includes('404') || msg.includes('not found') || msg.includes('unknown function');
}

/** Local Vite middleware (dev) — key stays on the server, not in the browser bundle. */
async function fetchDevPosthogGeo(days = 30) {
  if (!import.meta.env.DEV) return null;
  try {
    const res = await fetch(`/__admin/posthog-geo?days=${days}`);
    if (!res.ok) return null;
    const data = await res.json();
    if (!data || data.configured === false) return null;
    if (!Array.isArray(data.countries) && !Array.isArray(data.locations)) return null;
    return data;
  } catch {
    return null;
  }
}

/** PostHog GeoIP country / region / city for Admin → Analytics. */
export async function fetchLivePosthogGeo({ days = 30 } = {}) {
  // Prefer live local PostHog in Vite dev (works before Base44 function deploy).
  const local = await fetchDevPosthogGeo(days);
  if (local) {
    return withGeoLinks({ ...local, liveStatus: local.liveStatus || 'live' });
  }

  try {
    const res = await base44.functions.invoke('admin/posthogGeo', { days });
    const data = res?.data;
    if (data && typeof data === 'object') {
      // Function exists but secret not set — still show snapshot so the panel isn't empty.
      if (data.configured === false) {
        return withGeoLinks({
          ...getPosthogGeoSnapshot(days),
          liveStatus: 'needs_api_key',
          setup: data.setup,
        });
      }
      return withGeoLinks({ ...data, liveStatus: 'live' });
    }
  } catch (err) {
    console.warn('[admin-live] posthogGeo failed:', err?.message || err);
    // 404 = function not deployed yet. Show real PostHog numbers from snapshot, not a scary empty state.
    if (isMissingFunctionError(err)) {
      return withGeoLinks({
        ...getPosthogGeoSnapshot(days),
        liveStatus: 'not_deployed',
      });
    }
    return withGeoLinks({
      ...getPosthogGeoSnapshot(days),
      liveStatus: 'error',
      error: err?.message || 'Failed to refresh PostHog geography',
    });
  }
  return withGeoLinks({
    ...getPosthogGeoSnapshot(days),
    liveStatus: 'snapshot',
  });
}

const EMPTY_FOLDER_STATS = {
  totals: {
    folders: 0,
    created24h: 0,
    created7d: 0,
    created30d: 0,
    activeFolders: 0,
    activeRate: 0,
    toursStarted: 0,
    photos: 0,
    messages: 0,
    avgPhotosPerFolder: 0,
    withLocation: 0,
    locations: 0,
  },
  daily: [],
  calendar: [],
  locations: [],
  folders: [],
  recent: [],
};

/** Folder (open house album) creation and engagement for Admin → Analytics. */
export async function fetchLiveFolderStats({ albumIds, includeThumbs } = {}) {
  const t0 = typeof performance !== 'undefined' ? performance.now() : Date.now();
  try {
    const payload = {};
    if (Array.isArray(albumIds) && albumIds.length) payload.albumIds = albumIds.slice(0, 24);
    if (includeThumbs) payload.includeThumbs = true;
    const timed = await withTimeout(
      base44.functions.invoke('admin/folderStats', payload),
      12_000,
      'folderStats',
    );
    const clientMs = (typeof performance !== 'undefined' ? performance.now() : Date.now()) - t0;
    if (timed.timedOut) {
      console.warn('[admin-live] folderStats timed out', { clientMs });
      return {
        ...EMPTY_FOLDER_STATS,
        liveStatus: 'error',
        error: 'Couldn\'t load folders. Retry.',
      };
    }
    if (!timed.ok) throw timed.error || new Error('folderStats failed');
    const data = timed.value?.data ?? timed.value;
    if (data && typeof data === 'object' && data.totals) {
      console.info('[admin-live] folderStats ok', {
        clientMs: Math.round(clientMs),
        timings: data.timings || null,
      });
      return { ...data, liveStatus: 'live' };
    }
    return { ...EMPTY_FOLDER_STATS, liveStatus: 'error', error: 'Unexpected response from folder stats' };
  } catch (err) {
    console.warn('[admin-live] folderStats failed:', err);
    const status = err?.response?.status || err?.status || err?.statusCode;
    let liveStatus = 'error';
    if (isMissingFunctionError(err)) liveStatus = 'not_deployed';
    else if (status === 403 || status === 401) liveStatus = 'forbidden';
    return {
      ...EMPTY_FOLDER_STATS,
      liveStatus,
      // Never surface raw backend errors in the UI — details stay in the console.
      error: liveStatus === 'not_deployed'
        ? 'Folder stats are not available yet.'
        : liveStatus === 'forbidden'
          ? 'Couldn\'t load folders. Retry.'
          : 'Couldn\'t load folders. Retry.',
    };
  }
}

/**
 * Live site-traffic visitors — anonymous/returning visitors tracked in real time
 * on SiteTrafficEvent (never User). Optionally merged into /admin/users behind
 * an explicit "Show anonymous visitors" toggle (off by default).
 */
function mapVisitorRow(v) {
  if (v?.archived) return null;
  const row = {
    id: `live-visitor-${v.visitor_id || v.location}`,
    email: '',
    role: 'visitor',
    isRegistered: false,
    company: '—',
    status: v.isReturning ? 'active' : 'pending',
    signupDate: v.lastSeen || null,
    country: v.country || '',
    signupCountry: v.country || '',
    signupState: v.state || '',
    state: v.state || '',
    signupTrafficSource: v.source || '',
    signupReferrer: '',
    workspaceCount: 0,
    aiUsage: 0,
    avatarUrl: '',
    city: v.city || '',
    source: 'site-traffic',
    action: v.lastAction || '',
    durationSec: v.durationSec,
    visitCount: v.visitCount,
    isReturning: v.isReturning,
    countryName: v.country || '',
    visitor_id: v.visitor_id || '',
  };
  row.accountId = accountIdForAdminUser(row);
  row.name = formatAnonymousVisitorLabel(row);
  return row;
}

export async function fetchLiveAdminVisitors() {
  try {
    const res = await base44.functions.invoke('admin/listSiteTraffic', {});
    const feed = Array.isArray(res?.data?.visitorFeed) ? res.data.visitorFeed : [];
    return feed.map(mapVisitorRow).filter(Boolean);
  } catch (err) {
    console.warn('[admin-live] listSiteTraffic/visitors failed:', err?.message || err);
  }
  // Entity fallback when listSiteTraffic is undeployed / 403.
  try {
    const events = await base44.entities.SiteTrafficEvent.list('-visited_at', 1000);
    if (!Array.isArray(events) || !events.length) return [];
    const byVisitor = new Map();
    for (const e of events) {
      if (e?.archived) continue;
      const key = String(e.visitor_id || e.session_id || '').trim() || 'anonymous';
      if (!byVisitor.has(key)) byVisitor.set(key, e);
    }
    return [...byVisitor.entries()].map(([visitorId, e]) => mapVisitorRow({
      visitor_id: visitorId,
      location: [e.city, e.state, e.country].filter(Boolean).join(', ') || e.country || 'Unknown',
      city: e.city || '',
      state: e.state || '',
      country: e.country || '',
      source: e.traffic_source || 'Direct',
      lastSeen: e.visited_at || null,
      isReturning: false,
      visitCount: 1,
      archived: Boolean(e.archived),
    })).filter(Boolean);
  } catch (fallbackErr) {
    console.warn('[admin-live] SiteTrafficEvent fallback failed:', fallbackErr?.message || fallbackErr);
    return [];
  }
}

export async function fetchLiveAdminListings({ strict = false } = {}) {
  const [showcases, leads] = await Promise.all([
    strict
      ? base44.entities.Showcase.list('-created_date', 500).then((rows) => filterAdminRecords(Array.isArray(rows) ? rows : []))
      : safeList('Showcase', () => base44.entities.Showcase.list('-created_date', 500)),
    safeList('BuyerLead', () => base44.entities.BuyerLead.list('-created_date', 500)),
  ]);

  // Production shows only real listings — sample/mockup showcases are hidden.
  const realShowcases = showcases.filter((s) => !s.is_sample);
  return realShowcases.map((s) => {
    const listingLeads = leads.filter((l) => l.showcase_id === s.id);
    // Listings uploaded by the platform/owner account were created by that
    // account (not a real client) — show the uploader email as the true owner.
    const uploaderEmail = typeof s.created_by === 'string' && s.created_by.includes('@') ? s.created_by : '';
    const isUploaderOwned = Boolean(uploaderEmail);
    const owner = isUploaderOwned
      ? uploaderEmail
      : (s.realtor_name || s.agent_name || s.created_by || '—');
    const mls = String(s.mls_link || '').toLowerCase();
    const source = mls.includes('zillow')
      ? 'zillow'
      : mls.includes('redfin')
        ? 'redfin'
        : s.source || (s.mls_link ? 'mls' : 'manual');
    const address = cleanListingText(s.address) || cleanListingText(s.title) || 'Untitled listing';
    const title = cleanListingText(s.title) || '';
    return {
      id: s.id,
      address,
      title,
      owner: cleanListingText(owner) || owner,
      realtor: cleanListingText(owner) || owner,
      realtor_email: s.realtor_email || '',
      price: cleanListingText(s.price) || '—',
      status: normalizeListingStatus(s.status),
      source,
      views: s.view_count || listingLeads.reduce((sum, l) => sum + (l.number_of_visits || 0), 0),
      shares: (s.buyer_share_count || 0) + (s.realtor_share_count || 0),
      favorites: listingLeads.filter((l) => (l.saved_properties || []).includes(s.id)).length,
      aiSummaryGenerated: Boolean(s.ai_summary || s.property_summary),
      listingUrl: s.mls_link || '',
      thumbnailUrl: s.thumbnail_url || s.cover_image_url || s.image_url || '',
      leads: listingLeads.length,
      city: cleanListingText(s.city) || '',
      country: cleanListingText(s.country) || '',
      createdAt: s.created_date || s.updated_date || null,
      isSample: Boolean(s.is_sample),
      lat: s.lat,
      lng: s.lng,
      share_token: s.share_token,
    };
  });
}

export async function fetchLiveAdminCompanies() {
  const [users, listings] = await Promise.all([
    fetchLiveAdminUsers(),
    fetchLiveAdminListings(),
  ]);
  const realtors = users.filter((u) => u.role === 'realtor' || u.role === 'admin');
  if (!realtors.length && !listings.length) return PRODUCTION_ADMIN_COMPANIES;

  const byCompany = new Map();
  realtors.forEach((r) => {
    const name = r.company && r.company !== '—' ? r.company : 'Independent';
    if (!byCompany.has(name)) {
      byCompany.set(name, {
        id: `co-${name.toLowerCase().replace(/[^a-z0-9]+/g, '-')}`,
        name,
        type: name === 'HapSTR' ? 'platform' : 'brokerage',
        owner: r.name,
        members: 0,
        listings: 0,
        subscription: '—',
        crmConnected: false,
        logoUrl: '',
      });
    }
    byCompany.get(name).members += 1;
  });

  listings.forEach((l) => {
    const owner = users.find((u) => u.name === l.realtor || u.email === l.realtor);
    const name = owner?.company && owner.company !== '—' ? owner.company : 'Independent';
    if (!byCompany.has(name)) {
      byCompany.set(name, {
        id: `co-${name.toLowerCase().replace(/[^a-z0-9]+/g, '-')}`,
        name,
        type: 'brokerage',
        owner: owner?.name || l.realtor || '—',
        members: 0,
        listings: 0,
        subscription: '—',
        crmConnected: false,
        logoUrl: '',
      });
    }
    byCompany.get(name).listings += 1;
  });

  return [...byCompany.values()];
}

export async function fetchLiveAdminWorkspaces() {
  const [listings, leads] = await Promise.all([
    fetchLiveAdminListings(),
    safeList('BuyerLead', () => base44.entities.BuyerLead.list('-created_date', 500)),
  ]);
  if (!listings.length) return PRODUCTION_ADMIN_WORKSPACES;

  return listings.map((listing) => {
    const listingLeads = leads.filter((l) => l.showcase_id === listing.id);
    const primary = listingLeads[0];
    const label = listing.title || listing.address || 'Untitled workspace';
    return {
      id: `ws-${listing.id}`,
      name: primary?.lead_name
        ? `${cleanListingText(primary.lead_name) || primary.lead_name} — ${label}`
        : label,
      owner: cleanListingText(primary?.lead_name) || listing.realtor || '—',
      members: Math.max(1, listingLeads.length),
      pins: 0,
      comments: 0,
      files: 0,
      propertyCount: 1,
      aiIdeas: listingLeads.reduce((s, l) => s + (l.ai_chat_messages || 0), 0),
      listing_id: listing.id,
      address: listing.address,
      createdAt: listing.createdAt || null,
    };
  });
}

export async function fetchLiveAdminKpis() {
  const [users, showcases, leads, visitors, internalRules] = await Promise.all([
    fetchLiveAdminUsers(),
    safeList('Showcase', () => base44.entities.Showcase.list('-created_date', 500)),
    safeList('BuyerLead', () => base44.entities.BuyerLead.list('-created_date', 500)),
    fetchVisitorCountLive(),
    fetchLiveInternalAccountRules(),
  ]);

  const { matches: isInternal } = getInternalMatcher(internalRules);
  const people = buildAdminUserMetrics({
    visitors,
    users,
    internalRules,
  });
  const externalShowcases = showcases.filter((s) => isExternalListing(s, isInternal));
  const totalVisits = leads.reduce((s, l) => s + (l.number_of_visits || 0), 0);
  const saves = leads.reduce((s, l) => s + (l.saved_properties?.length || 0), 0);
  const shares = leads.reduce((s, l) => s + (l.shared_properties?.length || 0) + (l.listing_shares || 0), 0);
  const hot = leads.filter((l) => (l.buyer_intent_score || 0) >= 70).length;
  const avgIntent = leads.length
    ? Math.round(leads.reduce((s, l) => s + (l.buyer_intent_score || 0), 0) / leads.length)
    : 0;
  const day = daysAgo(1);
  const listingsToday = externalShowcases.filter((s) => activityTs(s) >= day);
  // Fraction 0–1 so the dashboard can render with ×100 consistently.
  const conversionRate = leads.length ? hot / Math.max(leads.length, 1) : 0;

  return {
    ...people,
    dailyActiveUsers: leads.filter((l) => activityTs(l) >= day && !isInternal(l)).length,
    newSignupsToday: users.filter((u) => u.role !== 'visitor' && activityTs(u) >= day && !isInternal(u)).length,
    listingsImportedToday: listingsToday.length,
    aiRequestsToday: sumAiRequests(leads, isInternal),
    workspacesCreatedToday: listingsToday.length,
    conversionRate,
    revenueMrr: 0,
    systemHealth: 'healthy',
    totalVisits,
    saves,
    shares,
    hotBuyers: hot,
    avgIntent,
    listings: externalShowcases.length,
  };
}

export async function fetchLiveAdminRecent() {
  const [users, listings, workspaces] = await Promise.all([
    fetchLiveAdminUsers(),
    fetchLiveAdminListings(),
    fetchLiveAdminWorkspaces(),
  ]);
  return {
    signups: users.filter((u) => u.role === 'buyer').slice(0, 5),
    listings: listings.slice(0, 5),
    workspaces: workspaces.slice(0, 5),
    errors: [],
  };
}

export async function fetchLiveAdminAnalytics() {
  const [rawLeads, rawVisits, links, siteTrafficRes, openHousePhotos, classicInvites, siteTrafficFallback] =
    await Promise.all([
      safeList('BuyerLead', () => base44.entities.BuyerLead.list('-created_date', 500)),
      safeList('ShowcaseLead', () => base44.entities.ShowcaseLead.list('-viewed_at', 500)),
      safeList('TrackableLink', () => base44.entities.TrackableLink.list('-last_clicked_at', 200)),
      base44.functions.invoke('admin/listSiteTraffic', {}).catch(() => null),
      safeList('OpenHousePhoto', () => base44.entities.OpenHousePhoto.list('-created_date', 500)),
      safeList('ClassicWorkspaceInvite', () =>
        base44.entities.ClassicWorkspaceInvite.list('-created_date', 500),
      ),
      // Direct entity read when admin/listSiteTraffic is 401/403 (no platform-admin JWT).
      safeList('SiteTrafficEvent', () => base44.entities.SiteTrafficEvent.list('-visited_at', 1000)),
    ]);

  const internalRules = await fetchLiveInternalAccountRules();
  // Exclude internal/developer + managed InternalAccount rules — analytics = real users only.
  const { matches: isInternalPerson } = getInternalMatcher(internalRules);
  const leads = rawLeads.filter((l) => !isInternalPerson(l));
  const visits = rawVisits.filter((v) => !isInternalPerson(v));
  const fromFunction = siteTrafficRes?.data?.events || [];
  const siteTrafficEvents = (fromFunction.length ? fromFunction : siteTrafficFallback).filter(
    (e) => !isInternalPerson({ email: e.email, accountId: e.account_id || e.accountId }),
  );
  const invites = classicInvites.filter(
    (row) => !isInternalPerson({ email: row.invitee_email }) && !isInternalPerson({ email: row.inviter_email }),
  );
  const platformSalesFunnel = buildPlatformSalesFunnel({
    events: siteTrafficEvents,
    captures: openHousePhotos,
    invites,
    mode: 'production',
  });
  const registrationTraffic = siteTrafficEvents.length
    ? buildRegistrationTrafficAnalytics({ events: siteTrafficEvents, mode: 'production' })
    : siteTrafficRes?.data
      ? {
          preRegistration: siteTrafficRes.data.preRegistration,
          postRegistration: siteTrafficRes.data.postRegistration,
          signupAttribution: siteTrafficRes.data.signupAttribution,
          insights: siteTrafficRes.data.insights || [],
        }
      : buildRegistrationTrafficAnalytics({ events: [], mode: 'production' });

  if (
    !leads.length &&
    !visits.length &&
    !links.length &&
    !siteTrafficEvents.length &&
    !openHousePhotos.length &&
    !invites.length
  ) {
    return {
      ...PRODUCTION_ADMIN_ANALYTICS,
      platformSalesFunnel,
      visitorFeed: [],
      retention: null,
    };
  }

  const viewed = Math.max(leads.length, visits.length);
  const saved = leads.filter((l) => (l.saved_properties || []).length > 0).length;
  const shared = leads.filter((l) => (l.shared_properties || []).length > 0 || (l.listing_shares || 0) > 0).length;
  const discussion = leads.filter((l) => (l.collaborators_count || 0) > 0 || (l.ai_chat_messages || 0) > 0).length;
  const ready = leads.filter((l) => l.purchase_readiness === 'Ready to Buy' || (l.buyer_intent_score || 0) >= 70).length;

  // Prefer BuyerLead geo; fill Unknown from ShowcaseLead visitor_country when lead country missing
  const enrichedLeads = leads.map((l) => {
    if (l.country) return l;
    const visit = visits.find((v) => v.email && l.email && v.email === l.email && v.showcase_id === l.showcase_id)
      || visits.find((v) => v.email && l.email && v.email === l.email);
    if (!visit) return l;
    return {
      ...l,
      country: visit.visitor_country || l.country,
      state: visit.visitor_region || l.state,
      device_type: l.device_type || visit.device_type,
    };
  });

  // Also count visit-only geo rows that never became BuyerLeads
  const visitOnlyGeo = visits
    .filter((v) => v.visitor_country)
    .filter((v) => !enrichedLeads.some((l) => l.email && v.email && l.email === v.email))
    .map((v) => ({
      country: v.visitor_country,
      state: v.visitor_region,
      city: '',
      device_type: v.device_type,
      first_touch_source: v.platform_source || v.utm_source,
      traffic_source: v.platform_source || v.utm_source,
    }));

  const traffic = buildTrafficAnalytics({
    leads: [...enrichedLeads, ...visitOnlyGeo],
    visits,
    links,
    mode: 'production',
  });

  // Simple DAU from last_activity / viewed_at over last 14 days
  const dayLabels = [];
  const now = new Date();
  for (let i = 13; i >= 0; i -= 1) {
    const d = new Date(now);
    d.setDate(now.getDate() - i);
    dayLabels.push(d.toISOString().slice(0, 10));
  }
  const dauMap = new Map(dayLabels.map((d) => [d, 0]));
  [...leads, ...visits].forEach((row) => {
    const raw = row.last_activity || row.viewed_at || row.created_date;
    if (!raw) return;
    const day = String(raw).slice(0, 10);
    if (dauMap.has(day)) dauMap.set(day, (dauMap.get(day) || 0) + 1);
  });

  return {
    dau: dayLabels.map((day) => ({
      day: day.slice(5),
      users: dauMap.get(day) || 0,
    })),
    funnel: [
      { stage: 'Viewed', value: viewed },
      { stage: 'Saved', value: saved },
      { stage: 'Shared', value: shared },
      { stage: 'Discussion', value: discussion },
      { stage: 'Ready / Hot', value: ready },
    ],
    countries: traffic.countries,
    cities: traffic.cities,
    devices: traffic.devices,
    sources: traffic.sources,
    referrers: traffic.referrers,
    visitSources: traffic.visitSources,
    channels: traffic.channels,
    insights: [
      ...platformSalesFunnel.insights,
      ...traffic.insights,
      ...registrationTraffic.insights,
      ...(siteTrafficRes?.data?.insights || []),
    ].filter(Boolean).length
      ? [
          ...platformSalesFunnel.insights,
          ...traffic.insights,
          ...registrationTraffic.insights,
          ...(siteTrafficRes?.data?.insights || []),
        ].filter(Boolean)
      : [`${viewed} live visits tracked · ${ready} ready/hot buyers.`],
    registrationTraffic,
    platformSalesFunnel,
    visitorFeed: siteTrafficRes?.data?.visitorFeed || [],
    retention: siteTrafficRes?.data?.retention || null,
  };
}

export async function fetchLiveAdminActivities() {
  const [users, listings, leads] = await Promise.all([
    fetchLiveAdminUsers(),
    fetchLiveAdminListings(),
    safeList('BuyerLead', () => base44.entities.BuyerLead.list('-created_date', 50)),
  ]);

  const events = [];

  users.slice(0, 8).forEach((u) => {
    const at = u.signupDate || u.created_date;
    if (!at) return;
    events.push({
      id: `signup-${u.id}`,
      text: `${u.name || u.email || 'User'} signed up${u.role ? ` as ${u.role}` : ''}`,
      at,
    });
  });

  listings.slice(0, 8).forEach((l) => {
    const at = l.createdAt || l.created_date || l.importedAt;
    if (!at) return;
    events.push({
      id: `listing-${l.id}`,
      text: `Listing imported · ${l.address || l.title || 'Untitled'}`,
      at,
    });
  });

  leads.slice(0, 8).forEach((l) => {
    const at = l.last_activity || l.updated_date || l.created_date;
    if (!at) return;
    const name = l.lead_name || l.email || 'Buyer';
    events.push({
      id: `lead-${l.id}`,
      text: `${name} active on a listing`,
      at,
    });
  });

  events.sort((a, b) => Date.parse(b.at) - Date.parse(a.at));
  if (!events.length) return PRODUCTION_ADMIN_ACTIVITIES;
  return events.slice(0, 12);
}

export async function fetchLiveAdminTickets() {
  return PRODUCTION_ADMIN_TICKETS;
}

export async function fetchLiveAdminIntegrations() {
  return PRODUCTION_ADMIN_INTEGRATIONS;
}

export async function fetchLiveAdminFeatureFlags() {
  return PRODUCTION_ADMIN_FEATURE_FLAGS;
}

export async function fetchLiveAdminWorkspacesOrEmpty() {
  return fetchLiveAdminWorkspaces();
}

export async function fetchLiveAdminCompaniesOrEmpty() {
  return fetchLiveAdminCompanies();
}

/**
 * One network pass for the home dashboard — avoids triple-fetching users/listings/leads
 * via separate KPIs / recent / activities queries.
 */
export async function fetchLiveAdminDashboardSnapshot() {
  // Bound each leg so one hung entity list can't blank the KPI cards for 20s+.
  const [users, showcases, leads, visitors, internalRules] = await Promise.all([
    fetchLiveAdminUsers(),
    withTimeout(
      safeList('Showcase', () => base44.entities.Showcase.list('-created_date', 200)),
      10_000,
      'dashboard.Showcase',
    ).then((r) => (Array.isArray(r.value) ? r.value : [])),
    withTimeout(
      safeList('BuyerLead', () => base44.entities.BuyerLead.list('-created_date', 200)),
      10_000,
      'dashboard.BuyerLead',
    ).then((r) => (Array.isArray(r.value) ? r.value : [])),
    fetchVisitorCountLive(),
    fetchLiveInternalAccountRules(),
  ]);

  const { matches: isInternal } = getInternalMatcher(internalRules);
  const realShowcases = showcases.filter((s) => !s.is_sample);
  // Internal/test owners are excluded from every dashboard list and KPI.
  const externalShowcases = realShowcases.filter((s) => isExternalListing(s, isInternal));
  const externalLeads = leads.filter((l) => !isInternal(l));
  const externalUsers = users.filter((u) => !isInternal(u));
  const listings = externalShowcases.map((s) => {
    const listingLeads = leads.filter((l) => l.showcase_id === s.id);
    const uploaderEmail = typeof s.created_by === 'string' && s.created_by.includes('@') ? s.created_by : '';
    const owner = uploaderEmail
      ? uploaderEmail
      : (s.realtor_name || s.agent_name || s.created_by || '—');
    const address = cleanListingText(s.address) || cleanListingText(s.title) || 'Untitled listing';
    const title = cleanListingText(s.title) || '';
    return {
      id: s.id,
      address,
      title,
      owner: cleanListingText(owner) || owner,
      createdAt: s.created_date || s.updated_date || null,
    };
  });

  const workspaces = listings.map((listing) => {
    const listingLeads = externalLeads.filter((l) => l.showcase_id === listing.id);
    const primary = listingLeads[0];
    const label = listing.title || listing.address || 'Untitled workspace';
    return {
      id: `ws-${listing.id}`,
      name: primary?.lead_name
        ? `${cleanListingText(primary.lead_name) || primary.lead_name} — ${label}`
        : label,
      owner: cleanListingText(primary?.lead_name) || listing.owner || '—',
      // Address for the dashboard's workspace rows (shown when not already in the name).
      address: listing.address && listing.address !== 'Untitled listing' ? listing.address : null,
    };
  });

  const people = buildAdminUserMetrics({
    visitors,
    users,
    internalRules,
  });
  const hot = externalLeads.filter((l) => (l.buyer_intent_score || 0) >= 70).length;
  const day = daysAgo(1);
  const listingsToday = externalShowcases.filter((s) => activityTs(s) >= day);
  const conversionRate = externalLeads.length ? hot / Math.max(externalLeads.length, 1) : 0;

  const kpis = {
    ...people,
    dailyActiveUsers: leads.filter((l) => activityTs(l) >= day && !isInternal(l)).length,
    newSignupsToday: users.filter((u) => u.role !== 'visitor' && activityTs(u) >= day && !isInternal(u)).length,
    listingsImportedToday: listingsToday.length,
    // All-time total (no dated request history); key name kept for cache compatibility.
    aiRequestsToday: sumAiRequests(leads, isInternal),
    workspacesCreatedToday: listingsToday.length,
    conversionRate,
    revenueMrr: 0,
    systemHealth: 'healthy',
    listings: externalShowcases.length,
  };

  const recent = {
    signups: externalUsers.filter((u) => u.role === 'buyer').slice(0, 5),
    listings: listings.slice(0, 5),
    workspaces: workspaces.slice(0, 5),
    errors: [],
    // No error feed is wired yet — the page must not claim "no errors".
    errorsAvailable: false,
  };

  const events = [];
  externalUsers.slice(0, 6).forEach((u) => {
    const at = u.signupDate || u.created_date;
    if (!at) return;
    events.push({
      id: `signup-${u.id}`,
      text: `${u.name || u.email || 'User'} signed up${u.role ? ` as ${u.role}` : ''}`,
      at,
    });
  });
  listings.slice(0, 6).forEach((l) => {
    if (!l.createdAt) return;
    events.push({
      id: `listing-${l.id}`,
      text: `Listing imported · ${l.address || l.title || 'Untitled'}`,
      at: l.createdAt,
    });
  });
  externalLeads.slice(0, 6).forEach((l) => {
    const at = l.last_activity || l.updated_date || l.created_date;
    if (!at) return;
    events.push({
      id: `lead-${l.id}`,
      text: `${l.lead_name || l.email || 'Buyer'} active on a listing`,
      at,
    });
  });
  events.sort((a, b) => Date.parse(b.at) - Date.parse(a.at));

  return {
    kpis,
    recent,
    // Lead-status donut: status + date only (no identities in the cached snapshot),
    // internal accounts already removed. leadsRawCount drives the 200-row "capped" flag.
    statusLeads: externalLeads.map((l) => ({ status: l.status ?? null, created_date: l.created_date ?? null, first_visit_at: l.first_visit_at ?? null })),
    leadsRawCount: leads.length,
    activities: events.slice(0, 8),
    billing: { available: false, mrr: 0 },
    health: { available: false },
  };
}