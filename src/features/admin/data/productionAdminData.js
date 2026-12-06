/**
 * Empty production-shaped admin payloads (no mock personas, listings, or tickets).
 * Demo mode continues to use mockAdminData.js exclusively.
 */

export const PRODUCTION_ADMIN_KPIS = {
  totalUsers: 0,
  buyers: 0,
  realtors: 0,
  companies: 0,
  dailyActiveUsers: 0,
  newSignupsToday: 0,
  listingsImportedToday: 0,
  aiRequestsToday: 0,
  workspacesCreatedToday: 0,
  conversionRate: 0,
  revenueMrr: 0,
  systemHealth: 'healthy',
  totalVisits: 0,
  saves: 0,
  shares: 0,
  hotBuyers: 0,
  avgIntent: 0,
  listings: 0,
};

export const PRODUCTION_ADMIN_ANALYTICS = {
  dau: [],
  funnel: [
    { stage: 'Viewed', value: 0 },
    { stage: 'Saved', value: 0 },
    { stage: 'Shared', value: 0 },
    { stage: 'Discussion', value: 0 },
    { stage: 'Ready / Hot', value: 0 },
  ],
  platformSalesFunnel: {
    steps: [
      {
        id: 'landed',
        label: 'Landed on page',
        detail: 'Unique visitors on landing / marketing pages',
        count: 0,
        dropOffFromPrevious: null,
        conversionFromPrevious: null,
      },
      {
        id: 'clicked',
        label: 'Clicked button',
        detail: 'Landing / open-house CTA interactions',
        count: 0,
        dropOffFromPrevious: null,
        conversionFromPrevious: null,
      },
      {
        id: 'captured',
        label: 'Open house capture',
        detail: 'People who added photos, videos, or notes',
        count: 0,
        dropOffFromPrevious: null,
        conversionFromPrevious: null,
      },
      {
        id: 'invited',
        label: 'Invited family',
        detail: 'Family / workspace invites sent',
        count: 0,
        dropOffFromPrevious: null,
        conversionFromPrevious: null,
      },
    ],
    overallConversion: null,
    totals: { landed: 0, clicked: 0, captured: 0, invited: 0 },
    insights: [],
  },
  countries: [],
  cities: [],
  devices: [],
  sources: [],
  referrers: [],
  visitSources: [],
  channels: [],
  registrationTraffic: {
    preRegistration: { total: 0, countries: [], sources: [] },
    postRegistration: { total: 0, countries: [], sources: [] },
    signupAttribution: { total: 0, countries: [], sources: [] },
    insights: [],
  },
  insights: [],
};

export const PRODUCTION_ADMIN_BILLING = {
  available: false,
  mrr: 0,
  failedPayments: 0,
  plans: [],
  invoices: [],
};

export const PRODUCTION_ADMIN_SYSTEM_HEALTH = {
  available: false,
  server: 'unknown',
  apiLatencyMs: 0,
  queueDepth: 0,
  backgroundJobs: 0,
  storageUsedGb: 0,
  storageTotalGb: 0,
  errorRate: 0,
  webhookStatus: 'healthy',
  database: 'healthy',
};

export const PRODUCTION_ADMIN_RECENT = {
  signups: [],
  listings: [],
  workspaces: [],
  errors: [],
};

export const PRODUCTION_ADMIN_INTEGRATIONS = [];
export const PRODUCTION_ADMIN_FEATURE_FLAGS = [];
export const PRODUCTION_ADMIN_COMPANIES = [];
export const PRODUCTION_ADMIN_WORKSPACES = [];
export const PRODUCTION_ADMIN_TICKETS = [];
export const PRODUCTION_ADMIN_ACTIVITIES = [];