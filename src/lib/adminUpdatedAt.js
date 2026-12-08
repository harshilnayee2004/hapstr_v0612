/** "Updated just now / 4 min ago / 3:42 PM" for admin pages. Pure; `now` is injectable for tests. */
export function formatUpdatedAt(updatedAt, now = Date.now(), { timeZone } = {}) {
  const t = Number(updatedAt);
  if (!Number.isFinite(t) || t <= 0) return '';
  const diff = Math.max(0, now - t);
  if (diff < 45_000) return 'Updated just now';
  if (diff < 90_000) return 'Updated 1 min ago';
  if (diff < 55 * 60_000) return `Updated ${Math.round(diff / 60_000)} min ago`;
  const fmt = new Intl.DateTimeFormat('en-US', { hour: 'numeric', minute: '2-digit', ...(timeZone ? { timeZone } : {}) });
  const sameDay = new Date(t).toDateString() === new Date(now).toDateString();
  if (sameDay) return `Updated ${fmt.format(t)}`;
  const day = new Intl.DateTimeFormat('en-US', { month: 'short', day: 'numeric', ...(timeZone ? { timeZone } : {}) }).format(t);
  return `Updated ${day}, ${fmt.format(t)}`;
}

/** "Dec 8, 2026" or an em dash for missing / invalid dates (never throws, never prints "Invalid Date"). */
export function formatShortDate(value, { timeZone } = {}) {
  if (value == null || value === '') return '—';
  const d = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(d.getTime())) return '—';
  return new Intl.DateTimeFormat('en-US', { month: 'short', day: 'numeric', year: 'numeric', ...(timeZone ? { timeZone } : {}) }).format(d);
}
