export function buyerViewPath(shareToken, { preview = false, slug, from } = {}) {
  if (!shareToken) return null;
  const params = new URLSearchParams();
  if (preview) params.set('preview', '1');
  if (slug) params.set('slug', slug);
  if (from) params.set('from', from);
  const qs = params.toString();
  return `/workspace/${shareToken}${qs ? `?${qs}` : ''}`;
}

export function buyerViewUrl(shareToken, options = {}) {
  const path = buyerViewPath(shareToken, options);
  if (!path) return null;
  if (typeof window === 'undefined') return path;
  return `${window.location.origin}${path}`;
}

export function navigateToBuyerView(shareToken, { preview = true } = {}) {
  const path = buyerViewPath(shareToken, { preview });
  if (!path) return false;
  window.location.assign(path);
  return true;
}
