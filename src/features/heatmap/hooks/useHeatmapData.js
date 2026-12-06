import { useMemo, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { heatmapApi } from '../services/heatmapApi';
import { track } from '@/lib/analytics';

const DEFAULT_FILTERS = {
  datePreset: 'last_7',
  listingId: '',
  realtorId: '',
  brokerageId: '',
  city: '',
  propertyType: '',
  priceMin: '',
  priceMax: '',
  bedrooms: '',
  customFrom: '',
  customTo: '',
};

export function useHeatmapFilters(initial = {}) {
  const [filters, setFilters] = useState({ ...DEFAULT_FILTERS, ...initial });
  const update = (patch) => setFilters((prev) => ({ ...prev, ...patch }));
  const reset = () => setFilters({ ...DEFAULT_FILTERS });
  return { filters, update, reset };
}

function normalizeFilters(filters) {
  return {
    ...filters,
    priceMin: filters.priceMin === '' ? undefined : Number(filters.priceMin),
    priceMax: filters.priceMax === '' ? undefined : Number(filters.priceMax),
    bedrooms: filters.bedrooms === '' ? undefined : Number(filters.bedrooms),
    listingId: filters.listingId || undefined,
    realtorId: filters.realtorId || undefined,
    brokerageId: filters.brokerageId || undefined,
    city: filters.city || undefined,
    propertyType: filters.propertyType || undefined,
  };
}


export function useAdminHeatmap(filters) {
  const normalized = useMemo(() => normalizeFilters(filters), [filters]);
  return useQuery({
    queryKey: ['heatmap', 'admin', normalized],
    queryFn: async () => {
      track('heatmap_viewed', { scope: 'admin' });
      return heatmapApi.getAdminDashboard(normalized);
    },
  });
}