/**
 * Disclosure package engagement.
 *
 * Turns raw view events into one row per viewer with an engagement score and tier.
 * This is a transparent score of what a viewer DID (documents opened, visits,
 * recency, downloads). It is not a prediction that someone will make an offer.
 */

export const DISCLOSURE_TIERS = [
  { key: 'hot', label: 'Hot', min: 70, hint: 'Reviewed most of the package, recently' },
  { key: 'warm', label: 'Warm', min: 50, hint: 'Engaged, still reading' },
  { key: 'interested', label: 'Interested', min: 30, hint: 'Showing early interest' },
  { key: 'cool', label: 'Cool', min: 0, hint: 'Browsing or low activity' },
];

const DAY_MS = 24 * 60 * 60 * 1000;

export function tierForScore(score) {
  const value = Number.isFinite(score) ? score : 0;
  return DISCLOSURE_TIERS.find((tier) => value >= tier.min) || DISCLOSURE_TIERS[DISCLOSURE_TIERS.length - 1];
}

function recencyPoints(lastSeenAt, now) {
  if (!lastSeenAt) return 0;
  const age = now - new Date(lastSeenAt).getTime();
  if (!Number.isFinite(age)) return 0;
  if (age <= DAY_MS) return 20;
  if (age <= 3 * DAY_MS) return 15;
  if (age <= 7 * DAY_MS) return 10;
  if (age <= 14 * DAY_MS) return 5;
  return 0;
}

/**
 * Score a viewer from 0 to 100.
 * 45 points for how much of the package they opened, 25 for repeat visits,
 * 20 for recency, 10 for downloading something.
 */
export function scoreViewer({ docsViewed = 0, docsTotal = 0, visits = 0, lastSeenAt = null, downloaded = false }, now = Date.now()) {
  const coverage = docsTotal > 0 ? Math.min(docsViewed / docsTotal, 1) : 0;
  const visitPoints = (Math.min(Math.max(visits, 0), 8) / 8) * 25;
  const total = coverage * 45 + visitPoints + recencyPoints(lastSeenAt, now) + (downloaded ? 10 : 0);
  return Math.max(0, Math.min(100, Math.round(total)));
}

/**
 * Group raw events into viewers.
 * event: { viewerKey, viewerName, viewerRole, viewerOrg, action, documentId, at }
 * action is one of: opened_package, viewed_document, downloaded_document
 */
export function aggregateViewers(events = [], docsTotal = 0, now = Date.now()) {
  const byViewer = new Map();

  for (const event of events) {
    if (!event?.viewerKey) continue;
    let viewer = byViewer.get(event.viewerKey);
    if (!viewer) {
      viewer = {
        viewerKey: event.viewerKey,
        name: event.viewerName || 'Guest',
        role: event.viewerRole || 'buyer',
        org: event.viewerOrg || '',
        docIds: new Set(),
        visits: 0,
        downloaded: false,
        lastSeenAt: null,
      };
      byViewer.set(event.viewerKey, viewer);
    }
    if (event.action === 'opened_package') viewer.visits += 1;
    if (event.action === 'viewed_document' || event.action === 'downloaded_document') {
      if (event.documentId) viewer.docIds.add(event.documentId);
    }
    if (event.action === 'downloaded_document') viewer.downloaded = true;
    const time = event.at ? new Date(event.at).getTime() : NaN;
    if (Number.isFinite(time) && (!viewer.lastSeenAt || time > new Date(viewer.lastSeenAt).getTime())) {
      viewer.lastSeenAt = new Date(time).toISOString();
    }
  }

  const rows = [...byViewer.values()].map((viewer) => {
    // A viewer who only opened a document still counts as one visit.
    const visits = Math.max(viewer.visits, viewer.docIds.size > 0 ? 1 : 0);
    const docsViewed = viewer.docIds.size;
    const score = scoreViewer(
      { docsViewed, docsTotal, visits, lastSeenAt: viewer.lastSeenAt, downloaded: viewer.downloaded },
      now,
    );
    return {
      viewerKey: viewer.viewerKey,
      name: viewer.name,
      role: viewer.role,
      org: viewer.org,
      docsViewed,
      docsTotal,
      visits,
      downloaded: viewer.downloaded,
      lastSeenAt: viewer.lastSeenAt,
      score,
      tier: tierForScore(score).key,
    };
  });

  rows.sort((a, b) => b.score - a.score || new Date(b.lastSeenAt || 0) - new Date(a.lastSeenAt || 0));
  return rows;
}

export function countByTier(rows = []) {
  const counts = Object.fromEntries(DISCLOSURE_TIERS.map((tier) => [tier.key, 0]));
  for (const row of rows) counts[row.tier] = (counts[row.tier] || 0) + 1;
  return counts;
}

/** "Today", "Yesterday", "3 days ago", or a short date. */
export function formatLastSeen(iso, now = Date.now()) {
  if (!iso) return 'Never';
  const time = new Date(iso).getTime();
  if (!Number.isFinite(time)) return 'Never';
  const days = Math.floor((startOfDay(now) - startOfDay(time)) / DAY_MS);
  if (days <= 0) return 'Today';
  if (days === 1) return 'Yesterday';
  if (days < 14) return `${days} days ago`;
  return new Date(time).toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
}

function startOfDay(ms) {
  const d = new Date(ms);
  d.setHours(0, 0, 0, 0);
  return d.getTime();
}
