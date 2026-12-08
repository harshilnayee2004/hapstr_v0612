/**
 * Browser-tab titles for every admin route ("Feedback · Admin · HapSTR").
 * Presentational only: one route → label map, set once from AdminLayout.
 */
export const DEFAULT_DOCUMENT_TITLE = 'HapSTR';

const LABELS = {
  '/admin': null, // dashboard → "Admin · HapSTR"
  '/admin/users': 'Users',
  '/admin/companies': 'Companies',
  '/admin/listings': 'Listings',
  '/admin/folders': 'Folders',
  '/admin/listing-history': 'URL history',
  '/admin/workspaces': 'Workspaces',
  '/admin/analytics': 'Analytics',
  '/admin/product-intelligence': 'Product intelligence',
  '/admin/billing': 'Billing',
  '/admin/integrations': 'Integrations',
  '/admin/feedback': 'Feedback',
  '/admin/support': 'Support',
  '/admin/feature-flags': 'Feature flags',
  '/admin/system-health': 'System health',
  '/admin/settings': 'Settings',
  '/admin/settings/internal': 'Internal accounts',
  '/admin/hapstr-move': 'HapSTR Move',
  '/admin/accept-invite': 'Accept invite',
};

export function adminTitleLabel(pathname = '') {
  const path = String(pathname).split(/[?#]/)[0].replace(/\/+$/, '') || '/admin';
  if (Object.prototype.hasOwnProperty.call(LABELS, path)) return LABELS[path];
  if (/^\/admin\/users\/.+/.test(path)) return 'User profile';
  // Redirects (/admin/ai, /admin/heatmap) never reach the title; anything else under /admin is a 404.
  if (/^\/admin\/.+/.test(path)) return 'Page not found';
  return null;
}

export function adminDocumentTitle(pathname) {
  const label = adminTitleLabel(pathname);
  return label ? `${label} · Admin · ${DEFAULT_DOCUMENT_TITLE}` : `Admin · ${DEFAULT_DOCUMENT_TITLE}`;
}
