/**
 * Sample disclosure package for the public demo (/demo/disclosures).
 * Events are generated relative to "now" so the demo always looks current,
 * then scored by the same code the live page uses.
 */

export const DISCLOSURE_CATEGORIES = {
  seller_disclosure: { label: 'Seller disclosure' },
  lead_paint: { label: 'Lead-based paint' },
  hoa: { label: 'HOA' },
  inspection: { label: 'Inspection' },
  survey_title: { label: 'Survey & title' },
  other: { label: 'Other' },
};

const HOUR = 3600_000;

const DEMO_DOCUMENTS = [
  { id: 'doc-1', title: "Seller's property disclosure", category: 'seller_disclosure', pages: 8, sizeKb: 412, ageHours: 96 },
  { id: 'doc-2', title: 'Lead-based paint disclosure', category: 'lead_paint', pages: 2, sizeKb: 138, ageHours: 96 },
  { id: 'doc-3', title: 'Pre-listing home inspection report', category: 'inspection', pages: 41, sizeKb: 6240, ageHours: 90 },
  { id: 'doc-4', title: 'HOA rules and fees', category: 'hoa', pages: 12, sizeKb: 905, ageHours: 72 },
  { id: 'doc-5', title: 'Boundary survey', category: 'survey_title', pages: 3, sizeKb: 1580, ageHours: 72 },
  { id: 'doc-6', title: 'Utility cost summary (12 months)', category: 'other', pages: 2, sizeKb: 96, ageHours: 48 },
];

/** Each viewer lists the visits (hours ago) and the documents opened on the latest visit. */
const DEMO_VIEWERS = [
  {
    key: 'v-pat', name: 'Pat Morgan', role: 'agent', org: "Buyer's agent · Heartland Realty",
    visitsAgo: [2, 20, 44, 70], docs: ['doc-1', 'doc-2', 'doc-3', 'doc-4', 'doc-5', 'doc-6'], downloadedDoc: 'doc-3',
  },
  {
    key: 'v-jamie', name: 'Jamie Rivera', role: 'buyer', org: 'Buyer · Unrepresented',
    visitsAgo: [5, 26, 50, 75, 99], docs: ['doc-1', 'doc-2', 'doc-3', 'doc-4', 'doc-5', 'doc-6'], downloadedDoc: 'doc-1',
  },
  {
    key: 'v-sally', name: 'Sally Chen', role: 'agent', org: "Buyer's agent · Prairie Homes",
    visitsAgo: [30, 78, 120], docs: ['doc-1', 'doc-2', 'doc-3', 'doc-4'], downloadedDoc: null,
  },
  {
    key: 'v-kim', name: 'Kim Patel', role: 'buyer', org: 'Buyer · Unrepresented',
    visitsAgo: [60, 140], docs: ['doc-1', 'doc-2', 'doc-3'], downloadedDoc: null,
  },
  {
    key: 'v-mark', name: 'Mark Olsen', role: 'agent', org: "Buyer's agent · Sample Homes",
    visitsAgo: [24 * 6], docs: ['doc-1', 'doc-2'], downloadedDoc: null,
  },
  {
    key: 'v-dana', name: 'Dana Whitfield', role: 'buyer', org: 'Buyer · Unrepresented',
    visitsAgo: [24 * 12], docs: ['doc-1'], downloadedDoc: null,
  },
  {
    key: 'v-guest', name: 'Guest', role: 'buyer', org: 'Opened the link without signing in',
    visitsAgo: [24 * 21], docs: [], downloadedDoc: null,
  },
];

/**
 * What each buyer chose to do with their own inspection report.
 * The realtor only ever sees "shared" ones. Everything else stays with the buyer.
 */
const DEMO_INSPECTION_SHARES = {
  'v-pat': { status: 'shared', label: 'Shared with you', sharedHoursAgo: 18 },
  'v-jamie': { status: 'private', label: 'Private to buyer' },
  'v-sally': { status: 'none', label: 'None uploaded' },
  'v-kim': { status: 'shared', label: 'Shared with you', sharedHoursAgo: 40 },
  'v-mark': { status: 'none', label: 'None uploaded' },
  'v-dana': { status: 'private', label: 'Private to buyer' },
  'v-guest': { status: 'none', label: 'None uploaded' },
};

function buildEvents(now) {
  const events = [];
  for (const viewer of DEMO_VIEWERS) {
    const common = {
      viewerKey: viewer.key,
      viewerName: viewer.name,
      viewerRole: viewer.role,
      viewerOrg: viewer.org,
    };
    viewer.visitsAgo.forEach((ago, visitIndex) => {
      events.push({ ...common, action: 'opened_package', at: new Date(now - ago * HOUR).toISOString() });
      // Opened documents are recorded against the most recent visit.
      if (visitIndex === 0) {
        viewer.docs.forEach((docId, i) => {
          events.push({
            ...common,
            action: 'viewed_document',
            documentId: docId,
            at: new Date(now - (ago - (i + 1) * 0.05) * HOUR).toISOString(),
          });
        });
        if (viewer.downloadedDoc) {
          events.push({
            ...common,
            action: 'downloaded_document',
            documentId: viewer.downloadedDoc,
            at: new Date(now - (ago - 0.4) * HOUR).toISOString(),
          });
        }
      }
    });
  }

  for (const [key, share] of Object.entries(DEMO_INSPECTION_SHARES)) {
    if (share.status !== 'shared') continue;
    const viewer = DEMO_VIEWERS.find((v) => v.key === key);
    events.push({
      viewerKey: key,
      viewerName: viewer.name,
      viewerRole: viewer.role,
      viewerOrg: viewer.org,
      action: 'shared_inspection_report',
      at: new Date(now - share.sharedHoursAgo * HOUR).toISOString(),
    });
  }

  return events.sort((a, b) => new Date(b.at) - new Date(a.at));
}

export function getDemoDisclosurePackage(now = Date.now()) {
  return {
    listing: {
      id: 'demo-listing',
      title: '1428 Maple Ridge Dr',
      address: 'Overland Park, KS 66213',
      price: '$612,000',
      beds: 4,
      baths: 3,
      sqft: '2,940',
      status: 'Open house live',
      photoUrl:
        'https://images.unsplash.com/photo-1564013799919-ab600027ffc6?w=400&h=300&fit=crop',
    },
    sharedAt: new Date(now - 90 * HOUR).toISOString(),
    documents: DEMO_DOCUMENTS.map((doc) => ({
      ...doc,
      updatedAt: new Date(now - doc.ageHours * HOUR).toISOString(),
    })),
    events: buildEvents(now),
    inspectionShares: DEMO_INSPECTION_SHARES,
  };
}
