/** localStorage cache so Admin KPIs / folders paint immediately after hard refresh. */

function readJson(key) {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return null;
    return JSON.parse(raw);
  } catch {
    return null;
  }
}

function writeJson(key, value) {
  try {
    localStorage.setItem(key, JSON.stringify({ savedAt: Date.now(), data: value }));
    return true;
  } catch {
    // private mode / quota — try a smaller payload once
    return false;
  }
}

export function readAdminCache(key) {
  const wrapped = readJson(key);
  if (!wrapped || typeof wrapped !== 'object') return undefined;
  return wrapped.data;
}

export function writeAdminCache(key, data) {
  if (data == null) return;
  if (writeJson(key, data)) return;
  // Folder stats with signed thumbs can exceed localStorage — store a slim copy.
  if (key === ADMIN_CACHE_KEYS.folderStats) {
    writeJson(key, slimFolderStats(data));
  }
}

/** Drop signed thumb URLs + cap rows so cache fits localStorage. */
export function slimFolderStats(data) {
  if (!data || typeof data !== 'object') return data;
  const slimRow = (row) => {
    if (!row || typeof row !== 'object') return row;
    const { photoThumbUrls, ...rest } = row;
    return { ...rest, photoThumbUrls: [] };
  };
  return {
    ...data,
    folders: (data.folders || []).slice(0, 80).map(slimRow),
    recent: (data.recent || []).slice(0, 40).map(slimRow),
    daily: data.daily || [],
    calendar: data.calendar || [],
    locations: data.locations || [],
    totals: data.totals || {},
    generatedAt: data.generatedAt || null,
    liveStatus: data.liveStatus || 'live',
  };
}

export const ADMIN_CACHE_KEYS = {
  dashboard: 'hapstr-admin-cache-dashboard-v1',
  kpis: 'hapstr-admin-cache-kpis-v1',
  folderStats: 'hapstr-admin-cache-folder-stats-v3',
};
