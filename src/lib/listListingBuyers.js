import { base44 } from '@/api/base44Client';

async function listByShowcaseIds(entityName, showcaseIds, sort, limit) {
  if (!showcaseIds.length) return [];
  const batches = await Promise.all(
    showcaseIds.map((id) =>
      base44.entities[entityName].filter({ showcase_id: id }, sort, limit).catch(() => []),
    ),
  );
  const byId = new Map();
  for (const batch of batches) {
    for (const row of Array.isArray(batch) ? batch : []) {
      if (row?.id) byId.set(String(row.id), row);
    }
  }
  return [...byId.values()];
}

/**
 * Load BuyerLead + ClassicWorkspaceInvite rows for the authenticated realtor's
 * listings. Joins via Showcase ownership (not lead.created_by_id — buyers own
 * their lead rows).
 *
 * Prefers the service-role analytics function; falls back to direct showcase_id
 * entity filters when the function is unavailable.
 *
 * @returns {Promise<{ leads: object[], invites: object[], showcase_ids: string[] }>}
 */
export async function listListingBuyers(options = {}) {
  const showcase_ids = options?.showcase_ids;
  const requestedIds = Array.isArray(showcase_ids)
    ? showcase_ids.map(String).filter(Boolean)
    : [];

  try {
    const res = await base44.functions.invoke('analytics/listListingBuyers', {
      ...(requestedIds.length > 0 ? { showcase_ids: requestedIds } : {}),
    });
    const data = res?.data || {};
    if (data?.error) throw new Error(data.error);
    return {
      leads: Array.isArray(data.leads) ? data.leads : [],
      invites: Array.isArray(data.invites) ? data.invites : [],
      showcase_ids: Array.isArray(data.showcase_ids) ? data.showcase_ids : requestedIds,
    };
  } catch {
    // Fallback: client-side join by showcase_id (BuyerLead has no RLS).
    let ids = requestedIds;
    if (ids.length === 0) {
      const me = await base44.auth.me().catch(() => null);
      if (!me?.id) return { leads: [], invites: [], showcase_ids: [] };
      const owned = await base44.entities.Showcase.filter(
        { created_by_id: me.id },
        '-created_date',
        200,
      ).catch(() => []);
      ids = (owned || []).map((s) => String(s.id)).filter(Boolean);
    }
    const [leads, invites] = await Promise.all([
      listByShowcaseIds('BuyerLead', ids, '-created_date', 200),
      listByShowcaseIds('ClassicWorkspaceInvite', ids, '-created_date', 500),
    ]);
    return { leads, invites, showcase_ids: ids };
  }
}
