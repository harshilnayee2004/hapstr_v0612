/** Search and unread filter for the realtor Messages list. Read-only; reorders nothing. */

const norm = (v) => String(v ?? '').toLowerCase().replace(/\s+/g, ' ').trim();

export const THREAD_FILTERS = [
  { id: 'all', label: 'All' },
  { id: 'unread', label: 'Unread' },
  { id: 'waiting', label: 'Waiting' },
];

function threadText(t) {
  return norm([
    t?.lead?.lead_name,
    t?.lead?.email,
    t?.showcase?.title,
    t?.showcase?.address,
    t?.lead?.property_viewed,
    t?.lastMessage,
  ].filter(Boolean).join(' '));
}

/**
 * @param {Array<object>} threads  as built by the Messages page
 * @param {{ query?: string, filter?: 'all'|'unread'|'waiting' }} opts
 */
export function filterThreads(threads, { query = '', filter = 'all' } = {}) {
  const words = norm(query).split(' ').filter(Boolean);
  return (Array.isArray(threads) ? threads : []).filter((t) => {
    if (filter === 'unread' && !(t?.unreadCount > 0)) return false;
    // "Waiting" = the realtor wrote and the buyer has not answered yet.
    if (filter === 'waiting' && !(t?.messages?.length > 0 && !t?.hasBuyerMessage)) return false;
    if (!words.length) return true;
    const hay = threadText(t);
    return words.every((w) => hay.includes(w));
  });
}
