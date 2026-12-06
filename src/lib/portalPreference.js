const STORAGE_KEY = 'hapstr-portal-preference-v1';

export const PORTALS = {
  buyer: {
    id: 'buyer',
    label: 'Buyer',
    description: 'Explore shared listings, compare homes, and decide with family.',
    path: '/my-properties/dashboard',
  },
  realtor: {
    id: 'realtor',
    label: 'Realtor',
    description: 'Share listings, run buyer workspaces, and guide decisions.',
    path: '/app/listings',
  },
};

export function portalStorageKey(user) {
  return `${STORAGE_KEY}-${user?.id || user?.email || 'default'}`;
}

export function loadPortalPreference(user) {
  try {
    const raw = localStorage.getItem(portalStorageKey(user));
    if (raw === 'buyer' || raw === 'realtor') return raw;
    return null;
  } catch {
    return null;
  }
}

export function savePortalPreference(user, portalId) {
  try {
    localStorage.setItem(portalStorageKey(user), portalId);
  } catch {
    // quota
  }
}

export function portalDestination(portalId, { openUpload = false } = {}) {
  const portal = PORTALS[portalId];
  if (!portal) return '/choose-portal';
  if (portalId === 'realtor' && openUpload) {
    return { pathname: portal.path, state: { openUpload: true } };
  }
  return portal.path;
}

export const POST_LOGIN_PATH = '/choose-portal';