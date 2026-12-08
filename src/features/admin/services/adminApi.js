const ADMIN_ACCESS_ROLES = [
  { value: 'owner', label: 'Owner', description: 'Full control — invite, delete, billing, and settings' },
  { value: 'editor', label: 'Editor', description: 'Can manage users, listings, and support tickets' },
  { value: 'view', label: 'View', description: 'Read-only access to dashboards and reports' },
];
import {
  PRODUCTION_ADMIN_BILLING,
  PRODUCTION_ADMIN_SYSTEM_HEALTH,
} from '@/features/admin/data/productionAdminData';
import {
  fetchLiveAdminActivities,
  fetchLiveAdminAnalytics,
  fetchLiveAdminCompaniesOrEmpty,
  fetchLiveAdminDashboardSnapshot,
  fetchLiveAdminFeatureFlags,
  fetchLiveAdminIntegrations,
  fetchLiveAdminKpis,
  fetchLiveAdminListings,
  fetchLiveAdminRecent,
  fetchLiveAdminTickets,
  fetchLiveAdminUsers,
  fetchLiveAdminUsersStrict,
  fetchLiveAdminVisitors,
  fetchLiveAdminWorkspacesOrEmpty,
  fetchLiveFolderStats,
  fetchLivePosthogGeo,
} from '@/features/admin/data/liveAdminData';
import { fetchLiveProductIntelligence } from '@/features/admin/data/productIntelligenceData';
// Admin data is always live. No demo imports or fixture fallback paths.

async function ok(data) {
  // Sync shells — no artificial delay (was making admin feel slow).
  return structuredClone(data);
}

/** All admin screens use saved records, or empty unavailable-data shells. */
export const adminApi = {
  getDashboard: fetchLiveAdminDashboardSnapshot,
  getKpis: fetchLiveAdminKpis,
  getRecent: fetchLiveAdminRecent,
  getActivities: fetchLiveAdminActivities,
  // Anonymous SiteTraffic visitors stay off the Users table unless explicitly requested.
  listUsers: async ({ includeVisitors = false } = {}) => {
    if (!includeVisitors) return fetchLiveAdminUsersStrict();
    const [registered, visitors] = await Promise.all([fetchLiveAdminUsersStrict(), fetchLiveAdminVisitors()]);
    return [...registered, ...visitors];
  },
  getUser: async (id) => {
    const registered = await fetchLiveAdminUsers();
    const hit = registered.find((user) => user.id === id);
    if (hit) return hit;
    if (String(id || '').startsWith('live-visitor-')) {
      const visitors = await fetchLiveAdminVisitors();
      return visitors.find((user) => user.id === id) || null;
    }
    return null;
  },
  listCompanies: fetchLiveAdminCompaniesOrEmpty,
  // Strict: a failed Showcase fetch must read as an error with Retry, not as "No listings".
  listListings: () => fetchLiveAdminListings({ strict: true }),
  listWorkspaces: fetchLiveAdminWorkspacesOrEmpty,
  getAnalytics: fetchLiveAdminAnalytics,
  getPosthogGeo: (days = 30) => fetchLivePosthogGeo({ days }),
  getFolderStats: fetchLiveFolderStats,
  getProductIntelligence: fetchLiveProductIntelligence,
  getBilling: () => ok(PRODUCTION_ADMIN_BILLING),
  listIntegrations: fetchLiveAdminIntegrations,
  listTickets: fetchLiveAdminTickets,
  listFeatureFlags: fetchLiveAdminFeatureFlags,
  getSystemHealth: () => ok(PRODUCTION_ADMIN_SYSTEM_HEALTH),
  listAccessRoles: () => ok(ADMIN_ACCESS_ROLES),
  search: async (query) => {
    const q = String(query || '').trim().toLowerCase();
    if (!q) return { users: [], listings: [], companies: [], workspaces: [], tickets: [] };
    // Search uses registered users + listings only (skip visitor feed / workspace rebuild).
    const [users, listings, companies] = await Promise.all([
      fetchLiveAdminUsers(),
      fetchLiveAdminListings(),
      fetchLiveAdminCompaniesOrEmpty(),
    ]);
    return {
      users: users.filter((u) => `${u.name} ${u.email}`.toLowerCase().includes(q)).slice(0, 8),
      listings: listings.filter((l) => `${l.address} ${l.title}`.toLowerCase().includes(q)).slice(0, 8),
      companies: companies.filter((c) => c.name.toLowerCase().includes(q)).slice(0, 8),
      workspaces: [],
      tickets: [],
    };
  },
  updateFeatureFlag: async (id, enabled) => ({ id, enabled, persisted: false }),
};