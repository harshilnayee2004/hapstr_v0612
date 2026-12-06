import { useEffect, useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { adminApi } from '@/features/admin/services/adminApi';
import {
  acceptAdminInvite,
  deleteAdminMember,
  getAdminMe,
  inviteAdmin,
  listAdminTeam,
  updateAdminAccessRole,
} from '@/lib/adminTeamApi';
import {
  enableAdminDemoMode,
  enableAdminProductionMode,
  getAdminDashboardMode,
  isAdminProductionMode,
} from '@/lib/adminDemoMode';
import { ADMIN_CACHE_KEYS, readAdminCache, slimFolderStats, writeAdminCache } from '@/lib/adminQueryCache';

/** Subscribe to demo ↔ production mode changes (localStorage + custom event). */
export function useAdminDashboardMode() {
  const [mode, setMode] = useState(() => getAdminDashboardMode());
  const qc = useQueryClient();

  useEffect(() => {
    const sync = () => {
      setMode(getAdminDashboardMode());
      qc.invalidateQueries({ queryKey: ['admin'] });
    };
    window.addEventListener('hapstr-admin-mode-change', sync);
    window.addEventListener('storage', sync);
    return () => {
      window.removeEventListener('hapstr-admin-mode-change', sync);
      window.removeEventListener('storage', sync);
    };
  }, [qc]);

  return {
    mode,
    isDemo: mode !== 'production',
    isProduction: mode === 'production',
    enableProduction: () => {
      enableAdminProductionMode();
      setMode('production');
      qc.invalidateQueries({ queryKey: ['admin'] });
    },
    enableDemo: () => {
      enableAdminProductionMode();
      setMode('production');
      qc.invalidateQueries({ queryKey: ['admin'] });
    },
  };
}

function adminQueryKey(parts) {
  return ['admin', ...parts, isAdminProductionMode() ? 'production' : 'demo'];
}

const ADMIN_STALE_MS = 60_000;

export function useAdminDashboard() {
  const cached = readAdminCache(ADMIN_CACHE_KEYS.dashboard);
  return useQuery({
    queryKey: adminQueryKey(['dashboard']),
    queryFn: async () => {
      const data = await adminApi.getDashboard();
      writeAdminCache(ADMIN_CACHE_KEYS.dashboard, data);
      if (data?.kpis) writeAdminCache(ADMIN_CACHE_KEYS.kpis, data.kpis);
      return data;
    },
    initialData: cached,
    initialDataUpdatedAt: cached ? Date.now() : undefined,
    placeholderData: (prev) => prev ?? cached ?? readAdminCache(ADMIN_CACHE_KEYS.dashboard),
    staleTime: ADMIN_STALE_MS,
  });
}

export function useAdminKpis() {
  return useQuery({
    queryKey: adminQueryKey(['kpis']),
    queryFn: async () => {
      const data = await adminApi.getKpis();
      writeAdminCache(ADMIN_CACHE_KEYS.kpis, data);
      return data;
    },
    initialData: () => readAdminCache(ADMIN_CACHE_KEYS.kpis),
    placeholderData: (prev) => prev ?? readAdminCache(ADMIN_CACHE_KEYS.kpis),
    staleTime: ADMIN_STALE_MS,
  });
}

export function useAdminRecent() {
  return useQuery({
    queryKey: adminQueryKey(['recent']),
    queryFn: adminApi.getRecent,
    staleTime: ADMIN_STALE_MS,
  });
}

export function useAdminActivities() {
  return useQuery({
    queryKey: adminQueryKey(['activities']),
    queryFn: adminApi.getActivities,
    staleTime: ADMIN_STALE_MS,
  });
}

export function useAdminUsers({ includeVisitors = false } = {}) {
  return useQuery({
    queryKey: adminQueryKey(['users', includeVisitors ? 'all' : 'registered']),
    queryFn: () => adminApi.listUsers({ includeVisitors }),
    staleTime: ADMIN_STALE_MS,
  });
}

export function useAdminUser(id) {
  return useQuery({
    queryKey: adminQueryKey(['users', id]),
    queryFn: () => adminApi.getUser(id),
    enabled: Boolean(id),
  });
}

export function useAdminCompanies() {
  return useQuery({ queryKey: adminQueryKey(['companies']), queryFn: adminApi.listCompanies });
}

export function useAdminListings() {
  return useQuery({ queryKey: adminQueryKey(['listings']), queryFn: adminApi.listListings });
}

export function useAdminWorkspaces() {
  return useQuery({ queryKey: adminQueryKey(['workspaces']), queryFn: adminApi.listWorkspaces });
}

export function useAdminAnalytics() {
  const { isProduction } = useAdminDashboardMode();
  return useQuery({
    queryKey: adminQueryKey(['analytics']),
    queryFn: adminApi.getAnalytics,
    staleTime: isProduction ? 30_000 : 60_000,
    refetchInterval: isProduction ? 45_000 : false,
  });
}

export function useAdminPosthogGeo({ days = 30 } = {}) {
  const { isProduction } = useAdminDashboardMode();
  return useQuery({
    queryKey: adminQueryKey(['posthog-geo', days]),
    queryFn: () => adminApi.getPosthogGeo(days),
    enabled: isProduction,
    staleTime: 60_000,
    refetchInterval: isProduction ? 120_000 : false,
  });
}

export function useAdminFolderStats() {
  const { isProduction } = useAdminDashboardMode();
  // Read once so hard refresh paints KPIs/heatmap immediately (full thumbs refresh in bg).
  const cached = readAdminCache(ADMIN_CACHE_KEYS.folderStats);
  return useQuery({
    queryKey: adminQueryKey(['folder-stats']),
    queryFn: async () => {
      const data = await adminApi.getFolderStats();
      writeAdminCache(ADMIN_CACHE_KEYS.folderStats, slimFolderStats(data));
      return data;
    },
    enabled: isProduction,
    initialData: cached,
    initialDataUpdatedAt: cached ? Date.now() : undefined,
    placeholderData: (prev) => prev ?? cached ?? readAdminCache(ADMIN_CACHE_KEYS.folderStats),
    staleTime: 60_000,
    refetchInterval: isProduction ? 120_000 : false,
  });
}

export function useAdminProductIntelligence() {
  const { isProduction } = useAdminDashboardMode();
  return useQuery({
    queryKey: adminQueryKey(['product-intelligence']),
    queryFn: adminApi.getProductIntelligence,
    staleTime: isProduction ? 30_000 : 60_000,
    refetchInterval: isProduction ? 60_000 : false,
  });
}

export function useAdminBilling() {
  return useQuery({
    queryKey: adminQueryKey(['billing']),
    queryFn: adminApi.getBilling,
    staleTime: Infinity,
  });
}

export function useAdminIntegrations() {
  return useQuery({ queryKey: adminQueryKey(['integrations']), queryFn: adminApi.listIntegrations });
}

export function useAdminTickets() {
  return useQuery({ queryKey: adminQueryKey(['tickets']), queryFn: adminApi.listTickets });
}

export function useAdminFeatureFlags() {
  return useQuery({ queryKey: adminQueryKey(['feature-flags']), queryFn: adminApi.listFeatureFlags });
}

export function useAdminSystemHealth() {
  return useQuery({
    queryKey: adminQueryKey(['system-health']),
    queryFn: adminApi.getSystemHealth,
    staleTime: Infinity,
  });
}

export function useAdminSearch(query) {
  return useQuery({
    queryKey: adminQueryKey(['search', query]),
    queryFn: () => adminApi.search(query),
    enabled: String(query || '').trim().length >= 2,
    staleTime: 30_000,
  });
}

export function useToggleFeatureFlag() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, enabled }) => adminApi.updateFeatureFlag(id, enabled),
    onMutate: async ({ id, enabled }) => {
      await qc.cancelQueries({ queryKey: ['admin', 'feature-flags'] });
      const previous = qc.getQueryData(['admin', 'feature-flags']);
      qc.setQueryData(['admin', 'feature-flags'], (flags = []) =>
        flags.map((flag) => (flag.id === id ? { ...flag, enabled } : flag)),
      );
      return { previous };
    },
    onError: (_err, _vars, ctx) => {
      if (ctx?.previous) qc.setQueryData(['admin', 'feature-flags'], ctx.previous);
    },
    onSettled: () => qc.invalidateQueries({ queryKey: ['admin', 'feature-flags'] }),
  });
}

export function useAdminMe() {
  return useQuery({
    queryKey: ['admin', 'me'],
    queryFn: getAdminMe,
    retry: false,
  });
}

export function useAdminTeam() {
  return useQuery({ queryKey: ['admin', 'team'], queryFn: listAdminTeam });
}

export function useAdminAccessRoles() {
  return useQuery({ queryKey: ['admin', 'access-roles'], queryFn: adminApi.listAccessRoles });
}

export function useInviteAdmin() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (payload) => inviteAdmin(payload),
    onSuccess: (member) => {
      if (member) {
        qc.setQueryData(['admin', 'team'], (list = []) => [member, ...list.filter((m) => m.id !== member.id)]);
      }
    },
    onSettled: () => {
      qc.invalidateQueries({ queryKey: ['admin', 'team'] });
      qc.invalidateQueries({ queryKey: ['admin', 'me'] });
    },
  });
}

export function useUpdateAdminAccessRole() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, accessRole }) => updateAdminAccessRole(id, accessRole),
    onMutate: async ({ id, accessRole }) => {
      await qc.cancelQueries({ queryKey: ['admin', 'team'] });
      const previous = qc.getQueryData(['admin', 'team']);
      qc.setQueryData(['admin', 'team'], (list = []) =>
        list.map((m) => (m.id === id ? { ...m, accessRole } : m)),
      );
      return { previous };
    },
    onError: (_err, _vars, ctx) => {
      if (ctx?.previous) qc.setQueryData(['admin', 'team'], ctx.previous);
    },
    onSettled: () => qc.invalidateQueries({ queryKey: ['admin', 'team'] }),
  });
}

export function useDeleteAdmin() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id) => deleteAdminMember(id),
    onMutate: async (id) => {
      await qc.cancelQueries({ queryKey: ['admin', 'team'] });
      const previous = qc.getQueryData(['admin', 'team']);
      qc.setQueryData(['admin', 'team'], (list = []) => list.filter((m) => m.id !== id));
      return { previous };
    },
    onError: (_err, _vars, ctx) => {
      if (ctx?.previous) qc.setQueryData(['admin', 'team'], ctx.previous);
    },
    onSettled: () => qc.invalidateQueries({ queryKey: ['admin', 'team'] }),
  });
}

export function useAcceptAdminInvite() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (token) => acceptAdminInvite(token),
    onSettled: () => {
      qc.invalidateQueries({ queryKey: ['admin', 'team'] });
      qc.invalidateQueries({ queryKey: ['admin', 'me'] });
    },
  });
}