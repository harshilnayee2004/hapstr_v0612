/**
 * Admin dashboard mock datasets — derived from the unified HapSTR demo platform.
 * Listings, buyers, realtors, workspaces, KPIs, and activity all mirror
 * `demoBuyerIntelligence` (Alex Rivera · Crystyl Ranch · Manhattan · Park Lane).
 */

import {
  DEMO_PRIMARY_REALTOR,
  buildAdminActivities,
  buildAdminAnalytics,
  buildAdminCompanies,
  buildAdminKpis,
  buildAdminListings,
  buildAdminRecent,
  buildAdminUsers,
  buildAdminWorkspaces,
} from '@/data/demoPlatform';

export const ADMIN_KPIS = buildAdminKpis();
export const ADMIN_USERS = buildAdminUsers();
export const ADMIN_COMPANIES = buildAdminCompanies();
export const ADMIN_LISTINGS = buildAdminListings();
export const ADMIN_WORKSPACES = buildAdminWorkspaces();
export const ADMIN_ANALYTICS = buildAdminAnalytics();
export const ADMIN_ACTIVITIES = buildAdminActivities();
export const ADMIN_RECENT = buildAdminRecent();

export const ADMIN_AI_METRICS = {
  dailyRequests: ADMIN_KPIS.aiRequestsToday,
  monthlyRequests: ADMIN_KPIS.aiRequestsToday * 22,
  costUsd: 184.25,
  avgResponseMs: 820,
  tokenUsage: 2_500_000,
  topFeatures: [
    { name: 'Property Summary', count: Math.round(ADMIN_KPIS.aiRequestsToday * 0.35) },
    { name: 'Neighborhood Summary', count: Math.round(ADMIN_KPIS.aiRequestsToday * 0.22) },
    { name: 'Buyer Preference Analysis', count: Math.round(ADMIN_KPIS.aiRequestsToday * 0.18) },
    { name: 'Style Recommendation', count: Math.round(ADMIN_KPIS.aiRequestsToday * 0.12) },
  ],
  errors: [],
};

export const ADMIN_BILLING = {
  mrr: ADMIN_KPIS.revenueMrr,
  failedPayments: 0,
  plans: [
    { id: 'free', name: 'Free', price: 0, subscribers: 0 },
    { id: 'starter', name: 'Starter', price: 49, subscribers: 0 },
    { id: 'professional', name: 'Professional', price: 149, subscribers: 1 },
    { id: 'enterprise', name: 'Enterprise', price: 499, subscribers: 0 },
  ],
  invoices: [
    {
      id: 'inv-demo-1',
      company: DEMO_PRIMARY_REALTOR.brokerage,
      amount: 149,
      status: 'paid',
      date: '2026-07-01',
    },
  ],
};

export const ADMIN_INTEGRATIONS = [
  { id: 'mls', name: 'MLS', status: 'healthy', lastSync: '2026-07-11T12:00:00Z' },
  { id: 'fub', name: 'Follow Up Boss', status: 'healthy', lastSync: '2026-07-11T11:40:00Z' },
  { id: 'gmaps', name: 'Google Maps', status: 'healthy', lastSync: '2026-07-11T12:01:00Z' },
  { id: 'mapbox', name: 'Mapbox', status: 'healthy', lastSync: '2026-07-11T12:01:00Z' },
  { id: 'cesium', name: 'Cesium', status: 'healthy', lastSync: '2026-07-11T11:55:00Z' },
  { id: 'posthog', name: 'PostHog', status: 'healthy', lastSync: '2026-07-11T12:02:00Z' },
  { id: 'openai', name: 'OpenAI', status: 'healthy', lastSync: '2026-07-11T12:00:00Z' },
];

export const ADMIN_TICKETS = [
  {
    id: 'tkt-1',
    type: 'bug',
    title: 'Ask AI panel clipped on CRM page',
    user: DEMO_PRIMARY_REALTOR.name,
    status: 'open',
    createdAt: '2026-07-11T06:50:00Z',
  },
  {
    id: 'tkt-2',
    type: 'feature',
    title: 'Bulk export buyer insights to CSV',
    user: DEMO_PRIMARY_REALTOR.name,
    status: 'assigned',
    createdAt: '2026-07-10T14:20:00Z',
  },
];

export const ADMIN_FEATURE_FLAGS = [
  { id: 'ff-workspace', name: 'New Workspace', enabled: true, description: 'Collaborative buyer workspace v2' },
  { id: 'ff-3d', name: '3D Walkthrough', enabled: true, description: 'Interactive walkthrough controls' },
  { id: 'ff-ai-style', name: 'AI Style', enabled: true, description: 'AI staging / style suggestions' },
  { id: 'ff-neighborhood', name: 'Neighborhood AI', enabled: true, description: 'Neighborhood intelligence cards' },
  { id: 'ff-voice', name: 'Voice Assistant', enabled: false, description: 'Voice message + intent capture' },
  { id: 'ff-compare', name: 'Property Comparison', enabled: true, description: 'Compare homes journey' },
  { id: 'ff-beta', name: 'Beta Features', enabled: false, description: 'Global beta channel' },
];

export const ADMIN_SYSTEM_HEALTH = {
  server: 'healthy',
  apiLatencyMs: 142,
  queueDepth: 18,
  backgroundJobs: 6,
  storageUsedGb: 42,
  storageTotalGb: 512,
  errorRate: 0.004,
  webhookStatus: 'healthy',
  database: 'healthy',
};

/** Access roles for platform admin panel: owner (full), editor (manage), view (read-only). */
export const ADMIN_ACCESS_ROLES = [
  {
    value: 'owner',
    label: 'Owner',
    description: 'Full control — invite, delete, billing, and settings',
  },
  {
    value: 'editor',
    label: 'Editor',
    description: 'Can manage users, listings, and support tickets',
  },
  {
    value: 'view',
    label: 'View',
    description: 'Read-only access to dashboards and reports',
  },
];

export const ADMIN_TEAM_MEMBERS = [
  {
    id: 'adm-1',
    name: 'Kai-Yin Lin',
    email: 'hapstrca@gmail.com',
    accessRole: 'owner',
    status: 'active',
    invitedAt: '2025-11-02T10:00:00Z',
    lastActiveAt: '2026-07-12T09:00:00Z',
  },
  {
    id: 'adm-2',
    name: DEMO_PRIMARY_REALTOR.name,
    email: DEMO_PRIMARY_REALTOR.email,
    accessRole: 'editor',
    status: 'active',
    invitedAt: '2026-03-14T15:10:00Z',
    lastActiveAt: '2026-07-11T18:22:00Z',
  },
];
