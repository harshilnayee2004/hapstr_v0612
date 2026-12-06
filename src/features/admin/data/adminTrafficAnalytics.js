/**
 * Shared builders for Admin Analytics — geography + traffic sources.
 * Used by demo (`buildAdminAnalytics`) and production (`fetchLiveAdminAnalytics`).
 */

/** Landing / marketing paths that count as "Landed on page". */
export const LANDING_FUNNEL_PATHS = new Set([
  '/',
  '/buyer-open-house',
  '/virtual-presence',
  '/buyer-alignment',
  '/realtor-funnel',
  '/seller-calculator',
  '/buyer-open-house/floor-plan',
  '/free-start',
  '/landing',
  '/well-think-about-it',
]);

const CTA_ACTION_PREFIXES = [
  'open_house_cta_click',
  'landing_primary_cta_click',
];

function normalizePath(path) {
  if (!path || typeof path !== 'string') return '';
  try {
    const bare = path.split('?')[0].split('#')[0].trim();
    if (!bare) return '/';
    return bare.length > 1 && bare.endsWith('/') ? bare.slice(0, -1) : bare;
  } catch {
    return String(path);
  }
}

function isLandingPath(path) {
  const p = normalizePath(path);
  if (LANDING_FUNNEL_PATHS.has(p)) return true;
  // Treat bare app root redirects / marketing aliases
  if (p === '' || p === '/index.html') return true;
  // Marketing page prefixes (UTM landing variants)
  return (
    p.startsWith('/buyer-open-house') ||
    p.startsWith('/virtual-presence') ||
    p.startsWith('/buyer-alignment') ||
    p.startsWith('/realtor-funnel')
  );
}

function isCtaInteraction(event) {
  if (event?.event_type !== 'interaction') return false;
  const label = String(event.action_label || '').toLowerCase();
  if (!label) return false;
  if (CTA_ACTION_PREFIXES.some((prefix) => label.startsWith(prefix))) return true;
  // Soft match common landing CTA labels recorded via recordInteraction
  return (
    label.includes('try a tour') ||
    label.includes('try free') ||
    label.includes('try hapstr') ||
    label.includes('start my home folder') ||
    label.includes('cta_click') ||
    label.includes('watch demo') ||
    label.includes('create workspace') ||
    label.includes('for buyers') ||
    label.includes('for realtors') ||
    label.includes('start open house') ||
    label.includes('start a free open house')
  );
}

function personKeyFromTraffic(event) {
  return (
    String(event.visitor_id || '').trim() ||
    String(event.session_id || '').trim() ||
    String(event.email || '').trim().toLowerCase() ||
    ''
  );
}

function personKeyFromCapture(row) {
  return (
    String(row.guest_claim_id || row.claim_token || '').trim() ||
    String(row.owner_user_id || row.user_id || '').trim() ||
    String(row.email || '').trim().toLowerCase() ||
    String(row.buyer_email || '').trim().toLowerCase() ||
    String(row.album_id || '').trim() ||
    String(row.buyer_name || '').trim().toLowerCase() ||
    String(row.id || '').trim() ||
    ''
  );
}

function personKeyFromInvite(row) {
  return (
    String(row.invitee_email || '').trim().toLowerCase() ||
    String(row.invite_token || '').trim() ||
    String(row.id || '').trim() ||
    ''
  );
}

function isRealCapture(row) {
  const media = String(row.media_type || row.type || '').toLowerCase();
  if (media === 'photo' || media === 'image' || media === 'video' || media === 'note') return true;
  if (row.file_uri || row.image_url || row.signed_url) return true;
  if (String(row.note_text || row.caption || row.text || '').trim().length >= 2) return true;
  return false;
}

function uniqueCount(keys) {
  const set = new Set([...keys].filter(Boolean));
  return set.size;
}

function dropOffPct(from, to) {
  if (!from || from <= 0) return null;
  const lost = Math.max(0, from - to);
  return Math.round((lost / from) * 100);
}

/**
 * Platform sales funnel — unique people / visitors where possible.
 * Steps: Landed → Clicked CTA → Open-house capture → Family invite.
 */
export function buildPlatformSalesFunnel({
  events = [],
  captures = [],
  invites = [],
  mode = 'production',
} = {}) {
  const landedKeys = [];
  const clickedKeys = [];

  events.forEach((event) => {
    const key = personKeyFromTraffic(event);
    if (!key) return;
    if (event.event_type === 'page_view' && isLandingPath(event.path)) {
      landedKeys.push(key);
    }
    if (isCtaInteraction(event)) {
      clickedKeys.push(key);
    }
  });

  const captureKeys = (captures || [])
    .filter(isRealCapture)
    .map(personKeyFromCapture);

  // Prefer accepted family invites; fall back to any invite if none accepted yet.
  const accepted = (invites || []).filter((row) => {
    const status = String(row.status || '').toLowerCase();
    return status === 'accepted' || status === 'active' || Boolean(row.accepted_at);
  });
  const invitePool = accepted.length ? accepted : invites || [];
  const inviteKeys = invitePool.map(personKeyFromInvite);

  const steps = [
    {
      id: 'landed',
      label: 'Landed on page',
      detail: 'Unique visitors on landing / marketing pages',
      count: uniqueCount(landedKeys),
    },
    {
      id: 'clicked',
      label: 'Clicked button',
      detail: 'Landing / open-house CTA interactions',
      count: uniqueCount(clickedKeys),
    },
    {
      id: 'captured',
      label: 'Open house capture',
      detail: 'People who added photos, videos, or notes',
      count: uniqueCount(captureKeys),
    },
    {
      id: 'invited',
      label: 'Invited family',
      detail: accepted.length
        ? 'Accepted classic workspace invites'
        : 'Family / workspace invites sent',
      count: uniqueCount(inviteKeys),
    },
  ];

  const withDropOff = steps.map((step, index) => {
    if (index === 0) return { ...step, dropOffFromPrevious: null, conversionFromPrevious: null };
    const prev = steps[index - 1].count;
    const conversion =
      prev > 0 ? Math.round((step.count / prev) * 100) : null;
    return {
      ...step,
      dropOffFromPrevious: dropOffPct(prev, step.count),
      conversionFromPrevious: conversion,
    };
  });

  const top = withDropOff[0]?.count || 0;
  const bottom = withDropOff[withDropOff.length - 1]?.count || 0;
  const overallConversion = top > 0 ? Math.round((bottom / top) * 100) : null;

  const insights = [];
  if (top) {
    insights.push(
      `Platform sales funnel: ${top} unique landing visitors → ${bottom} family-invite people${
        overallConversion != null ? ` (${overallConversion}% overall)` : ''
      }.`,
    );
  } else if (mode === 'production') {
    insights.push(
      'Platform sales funnel fills as visitors hit landing pages, click CTAs, capture open-house media, and invite family.',
    );
  }

  return {
    steps: withDropOff,
    overallConversion,
    totals: {
      landed: withDropOff[0]?.count || 0,
      clicked: withDropOff[1]?.count || 0,
      captured: withDropOff[2]?.count || 0,
      invited: withDropOff[3]?.count || 0,
    },
    insights,
  };
}

export function countBy(items, keyFn) {
  const map = new Map();
  items.forEach((item) => {
    const k = keyFn(item) || 'Unknown';
    map.set(k, (map.get(k) || 0) + 1);
  });
  return [...map.entries()]
    .map(([name, value]) => ({ name, value }))
    .sort((a, b) => b.value - a.value);
}

export function toPercentShare(rows) {
  const total = rows.reduce((s, r) => s + r.value, 0) || 1;
  return rows.map((r) => ({
    name: r.name,
    value: Math.round((r.value / total) * 100),
    count: r.value,
  }));
}

export function referrerHost(url) {
  if (!url || typeof url !== 'string') return null;
  try {
    const host = new URL(url).hostname.replace(/^www\./, '');
    return host || null;
  } catch {
    return null;
  }
}

/**
 * Build geography + source analytics from BuyerLead / ShowcaseLead / TrackableLink rows.
 * @param {{ leads?: any[], visits?: any[], links?: any[], mode?: 'demo'|'production' }} opts
 */
export function buildTrafficAnalytics({
  leads = [],
  visits = [],
  links = [],
  mode = 'production',
} = {}) {
  const countryRows = countBy(leads, (l) => l.country || l.visitor_country || 'Unknown');
  const cityRows = countBy(
    leads.filter((l) => l.city),
    (l) => {
      const city = l.city;
      const region = l.state || l.country || '';
      return region ? `${city}, ${region}` : city;
    },
  );
  const deviceRows = countBy(leads, (l) => l.device_type || 'Unknown');
  const sourceRows = countBy(
    leads,
    (l) => l.first_touch_source || l.last_touch_source || l.traffic_source || 'Other',
  );

  // Prefer ShowcaseLead referrers (all views); fall back to lead traffic labels
  const visitReferrers = countBy(
    visits.filter((v) => referrerHost(v.referrer)),
    (v) => referrerHost(v.referrer),
  );
  const referrers = visitReferrers.length
    ? visitReferrers
    : countBy(
      leads.filter((l) => l.traffic_source && !['Direct Link', 'Other'].includes(l.traffic_source)),
      (l) => l.traffic_source,
    );

  const visitSources = countBy(
    visits,
    (v) => v.platform_source || v.utm_source || 'Direct',
  );

  const channels = (links || [])
    .map((link) => ({
      id: link.id,
      label: link.label || link.slug || link.platform || 'Link',
      platform: link.platform || 'custom',
      slug: link.slug || '',
      clicks: link.click_count || 0,
      conversions: leads.filter((l) => l.traffic_source === link.slug).length,
    }))
    .sort((a, b) => b.clicks - a.clicks)
    .slice(0, 12);

  const topCountry = countryRows[0];
  const topSource = sourceRows[0];
  const insights = [];
  if (leads.length) {
    insights.push(
      `${leads.length} buyer lead${leads.length === 1 ? '' : 's'} tracked · ${countryRows.length} countr${countryRows.length === 1 ? 'y' : 'ies'} · ${sourceRows.length} source channel${sourceRows.length === 1 ? '' : 's'}.`,
    );
  }
  if (topCountry && topCountry.name !== 'Unknown') {
    insights.push(`Top geography: ${topCountry.name} (${topCountry.value} leads).`);
  }
  if (topSource) {
    insights.push(`Top traffic source: ${topSource.name} (${topSource.value} leads).`);
  }
  if (channels[0]?.clicks) {
    insights.push(`Top share link: ${channels[0].label} · ${channels[0].clicks} clicks · ${channels[0].conversions} conversions.`);
  }
  if (mode === 'production' && !leads.length) {
    insights.push('Production mode — geography and sources populate as buyers open shared listings.');
  }

  return {
    countries: toPercentShare(countryRows.length ? countryRows : []),
    cities: toPercentShare(cityRows.slice(0, 10)),
    devices: toPercentShare(deviceRows.length ? deviceRows : []),
    sources: toPercentShare(sourceRows.slice(0, 10)),
    referrers: toPercentShare(referrers.slice(0, 10)),
    visitSources: toPercentShare(visitSources.slice(0, 10)),
    channels,
    countryCounts: countryRows,
    sourceCounts: sourceRows,
    insights,
  };
}

/**
 * Build pre/post registration geographic + source analytics from SiteTrafficEvent rows.
 * @param {{ events?: any[], mode?: 'demo'|'production' }} opts
 */
export function buildRegistrationTrafficAnalytics({ events = [], mode = 'production' } = {}) {
  const pre = events.filter((e) => e.phase === 'pre_registration' && e.event_type === 'page_view');
  const post = events.filter((e) => e.phase === 'post_registration' && e.event_type === 'page_view');
  const signups = events.filter((e) => e.event_type === 'registration_complete');

  const preCountries = countBy(pre, (e) => e.country || 'Unknown');
  const postCountries = countBy(post, (e) => e.country || 'Unknown');
  const preSources = countBy(pre, (e) => e.traffic_source || 'Direct Link');
  const postSources = countBy(post, (e) => e.traffic_source || 'Direct Link');
  const signupCountries = countBy(signups, (e) => e.country || 'Unknown');
  const signupSources = countBy(signups, (e) => e.traffic_source || 'Direct Link');

  const insights = [];
  if (pre.length || post.length) {
    insights.push(
      `${pre.length} pre-registration visit${pre.length === 1 ? '' : 's'} · ${post.length} post-registration visit${post.length === 1 ? '' : 's'}.`,
    );
  }
  if (signupCountries[0]?.name && signupCountries[0].name !== 'Unknown') {
    insights.push(`Top signup geography: ${signupCountries[0].name} (${signupCountries[0].value}).`);
  }
  if (signupSources[0]) {
    insights.push(`Top signup source: ${signupSources[0].name} (${signupSources[0].value}).`);
  }
  if (mode === 'production' && !events.length) {
    insights.push('Registration traffic populates as visitors browse before signing up and return after creating an account.');
  }

  return {
    preRegistration: {
      total: pre.length,
      countries: toPercentShare(preCountries),
      sources: toPercentShare(preSources),
    },
    postRegistration: {
      total: post.length,
      countries: toPercentShare(postCountries),
      sources: toPercentShare(postSources),
    },
    signupAttribution: {
      total: signups.length,
      countries: toPercentShare(signupCountries),
      sources: toPercentShare(signupSources),
    },
    insights,
  };
}
