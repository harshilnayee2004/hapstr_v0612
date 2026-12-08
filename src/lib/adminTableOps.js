/** Pure helpers behind admin tables (search, sort, page). The hook in useAdminTable.js wraps these. */

export function filterRows(rows, query, getSearchText) {
  const phrase = String(query || '').trim().toLowerCase();
  if (!phrase) return rows;
  const text = typeof getSearchText === 'function' ? getSearchText : (row) => Object.values(row || {}).join(' ');
  const hay = rows.map((row) => String(text(row) ?? '').toLowerCase());
  // 1) the exact phrase ("realtor 2"); 2) if nothing contains it, every word anywhere in the row ("ana austin").
  const exact = rows.filter((_, i) => hay[i].includes(phrase));
  if (exact.length) return exact;
  const tokens = phrase.split(/\s+/).filter(Boolean);
  if (tokens.length < 2) return exact;
  return rows.filter((_, i) => tokens.every((t) => hay[i].includes(t)));
}

/** Empty values always sort last, in both directions. Numbers sort numerically, dates by time, text without case. */
export function compareValues(a, b, dir = 'asc') {
  const empty = (v) => v == null || v === '' || (typeof v === 'number' && Number.isNaN(v));
  if (empty(a) && empty(b)) return 0;
  if (empty(a)) return 1;
  if (empty(b)) return -1;
  const sign = dir === 'desc' ? -1 : 1;
  if (typeof a === 'number' && typeof b === 'number') return (a - b) * sign;
  if (a instanceof Date && b instanceof Date) return (a - b) * sign;
  const as = String(a).toLowerCase();
  const bs = String(b).toLowerCase();
  if (as === bs) return 0;
  // ISO-like dates and plain numbers in strings compare in their natural order.
  return as.localeCompare(bs, undefined, { numeric: true, sensitivity: 'base' }) * sign;
}

export function sortRows(rows, key, dir = 'asc', getValue) {
  if (!key) return rows;
  const read = typeof getValue === 'function' ? getValue : (row, k) => row?.[k];
  return rows.map((row, i) => ({ row, i }))
    .sort((x, y) => compareValues(read(x.row, key), read(y.row, key), dir) || x.i - y.i)
    .map((x) => x.row);
}

export function paginate(rows, page, pageSize) {
  const size = Math.max(1, Number(pageSize) || 10);
  const pageCount = Math.max(1, Math.ceil(rows.length / size));
  const safePage = Math.min(Math.max(0, Number(page) || 0), pageCount - 1);
  return { page: safePage, pageCount, rows: rows.slice(safePage * size, safePage * size + size) };
}
