/** Admin dashboard demo vs production mode (persisted). */

const STORAGE_KEY = 'hapstr-admin-dashboard-mode-v3';

export const ADMIN_DASHBOARD_MODE = {
  DEMO: 'demo',
  PRODUCTION: 'production',
};

function readMode() {
  return ADMIN_DASHBOARD_MODE.PRODUCTION;
}

export function getAdminDashboardMode() {
  return readMode();
}

export function isAdminDemoMode() {
  return getAdminDashboardMode() === ADMIN_DASHBOARD_MODE.DEMO;
}

export function isAdminProductionMode() {
  return getAdminDashboardMode() === ADMIN_DASHBOARD_MODE.PRODUCTION;
}

export function setAdminDashboardMode(mode) {
  const next = ADMIN_DASHBOARD_MODE.PRODUCTION;
  try {
    localStorage.setItem(STORAGE_KEY, next);
  } catch {
    // private mode / quota
  }
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent('hapstr-admin-mode-change', { detail: { mode: next } }));
  }
  return next;
}

/** Switch to live/production admin dashboards — no mock inventory or demo personas. */
export function enableAdminProductionMode() {
  return setAdminDashboardMode(ADMIN_DASHBOARD_MODE.PRODUCTION);
}

/** Restore the shared connected demo dataset. */
export function enableAdminDemoMode() {
  return setAdminDashboardMode(ADMIN_DASHBOARD_MODE.DEMO);
}