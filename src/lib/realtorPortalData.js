/** Realtor portal mockup gating: demo/sample data only before first real listing. */

const LIVE_FLAG_KEY = 'hapstr-realtor-has-live-listing';
const SAMPLE_IDS_KEY = 'hapstr-realtor-sample-showcase-ids';

function storageGet(key) {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
}

function storageSet(key, value) {
  try {
    localStorage.setItem(key, value);
  } catch {
    // private mode / quota
  }
}

export function isDemoLikeShowcase(showcase) {
  if (!showcase) return false;
  if (showcase.is_sample === true || showcase.is_demo === true) return true;
  if (typeof showcase.id === 'string' && showcase.id.startsWith('demo-')) return true;
  if (typeof showcase.share_token === 'string' && showcase.share_token.startsWith('demo-')) return true;
  return false;
}

export function hasPublishedLiveListing() {
  return storageGet(LIVE_FLAG_KEY) === '1';
}

export function getRememberedSampleShowcaseIds() {
  try {
    const raw = storageGet(SAMPLE_IDS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.map(String) : [];
  } catch {
    return [];
  }
}

/**
 * Call after a realtor successfully creates their first real listing.
 * Snapshots any pre-existing showcase IDs as sample/mockup data to exclude going forward.
 */
export function markRealtorLiveListingPublished(existingShowcases = []) {
  const alreadyLive = hasPublishedLiveListing();
  const sampleIds = new Set(getRememberedSampleShowcaseIds());

  for (const showcase of existingShowcases) {
    if (!showcase?.id) continue;
    if (isDemoLikeShowcase(showcase)) sampleIds.add(String(showcase.id));
    else if (!alreadyLive) sampleIds.add(String(showcase.id));
  }

  storageSet(SAMPLE_IDS_KEY, JSON.stringify([...sampleIds]));
  storageSet(LIVE_FLAG_KEY, '1');
  return [...sampleIds];
}

export function isExcludedSampleShowcase(showcase, sampleIds = getRememberedSampleShowcaseIds()) {
  if (!showcase) return true;
  if (isDemoLikeShowcase(showcase)) return true;
  if (!hasPublishedLiveListing()) return false;
  return sampleIds.includes(String(showcase.id));
}

/**
 * Resolve which showcases the realtor portal should display.
 * - Before first live listing: show demo fixtures (or quiet early real rows)
 * - After first live listing: only real non-sample listings
 */
export function resolveRealtorPortalShowcases(apiShowcases = [], demoShowcases = [], { allowDemoFallback = true } = {}) {
  const rows = Array.isArray(apiShowcases) ? apiShowcases : [];
  const sampleIds = getRememberedSampleShowcaseIds();
  const live = hasPublishedLiveListing();

  // Production mode: never show demo fixtures or sample/mockup rows — only real,
  // manually-created listings survive, regardless of the live-publish flag.
  if (!allowDemoFallback) {
    const realRows = rows.filter((showcase) => !isExcludedSampleShowcase(showcase, sampleIds));
    return { showcases: realRows, usingMockData: false };
  }

  if (live) {
    const realRows = rows.filter((showcase) => !isExcludedSampleShowcase(showcase, sampleIds));
    return { showcases: realRows, usingMockData: false };
  }

  const demoLike = rows.filter((showcase) => isDemoLikeShowcase(showcase));
  const explicitReal = rows.filter((showcase) => showcase?.is_sample === false);
  const nonDemoLike = rows.filter((showcase) => !isDemoLikeShowcase(showcase));

  if (explicitReal.length > 0) {
    const samples = rows.filter((showcase) => showcase?.is_sample !== false);
    return {
      showcases: explicitReal,
      usingMockData: false,
      shouldPromoteLive: true,
      sampleCandidates: samples,
    };
  }

  // Prefer real rows when demo-like seeds are mixed in (live flip happens in the hook effect).
  if (nonDemoLike.length > 0 && demoLike.length > 0) {
    return { showcases: nonDemoLike, usingMockData: false, shouldPromoteLive: true, sampleCandidates: demoLike };
  }

  const totalViews = rows.reduce((sum, showcase) => sum + (showcase.view_count || 0), 0);
  const totalRealtorShares = rows.reduce((sum, showcase) => sum + (showcase.realtor_share_count || 0), 0);
  const looksLikeSeededMockup = rows.length > 0 && (totalViews >= 100 || totalRealtorShares >= 10 || demoLike.length === rows.length);

  // Empty portal or platform-seeded mock inventory.
  if (rows.length === 0 || looksLikeSeededMockup) {
    if (!allowDemoFallback) {
      // Production mode: never show demo fixtures — return only real (non-demo-like) rows.
      return { showcases: nonDemoLike, usingMockData: false, seededApiMockups: rows };
    }
    return {
      showcases: demoShowcases,
      usingMockData: demoShowcases.length > 0,
      seededApiMockups: rows,
    };
  }

  // Low-traffic API rows before live — likely early real listings from before gating existed.
  return { showcases: rows, usingMockData: false };
}

/** True when the realtor has no real (non-sample) listings yet. */
export function realtorNeedsFirstListing(apiShowcases = []) {
  if (hasPublishedLiveListing()) {
    const sampleIds = getRememberedSampleShowcaseIds();
    const realRows = (apiShowcases || []).filter(
      (showcase) => !isExcludedSampleShowcase(showcase, sampleIds),
    );
    return realRows.length === 0;
  }

  const rows = Array.isArray(apiShowcases) ? apiShowcases : [];
  if (rows.some((showcase) => showcase?.is_sample === false)) return false;

  const resolved = resolveRealtorPortalShowcases(rows, [{ id: 'demo-placeholder' }]);
  return Boolean(resolved.usingMockData) || resolved.showcases.length === 0;
}

export function filterLeadsForPortalShowcases(leads = [], showcases = [], { usingMockData = false } = {}) {
  if (usingMockData) return leads;
  const allowed = new Set(showcases.map((s) => String(s.id)));
  return (leads || []).filter((lead) => {
    if (!lead?.showcase_id) return true;
    if (String(lead.id || '').startsWith('demo-')) return false;
    return allowed.has(String(lead.showcase_id));
  });
}

export function filterMessagesForPortalShowcases(messages = [], showcases = [], { usingMockData = false } = {}) {
  if (usingMockData) return messages;
  const allowed = new Set(showcases.map((s) => String(s.id)));
  return (messages || []).filter((message) => {
    if (String(message?.id || '').startsWith('demo-')) return false;
    if (!message?.showcase_id) return true;
    return allowed.has(String(message.showcase_id));
  });
}