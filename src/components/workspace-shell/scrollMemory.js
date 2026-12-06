/** Per-path scroll positions for the workspace scroll container (kept for the tab session). */
const positions = new Map();
export const SCROLL_TOP_EVENT = 'hapstr:workspace-scroll-top';

export function saveScroll(path, top) {
  positions.set(path, top);
}

export function readScroll(path) {
  return positions.get(path) ?? 0;
}

export function clearScroll(path) {
  positions.delete(path);
}

/** Ask the workspace scroll container to glide back to the top (re-tapping the active tab). */
export function requestScrollTop() {
  window.dispatchEvent(new CustomEvent(SCROLL_TOP_EVENT));
}
