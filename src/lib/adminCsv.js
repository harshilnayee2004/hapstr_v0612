/**
 * Client-side CSV export for admin tables. Pure functions + one browser helper.
 * Nothing is sent anywhere: the file is built in the browser from rows already on screen.
 */

const FORMULA_START = /^[=+\-@\t\r]/;

/**
 * One CSV cell. Quotes when needed (comma, quote, newline), doubles inner quotes, and
 * neutralises spreadsheet formulas ("=SUM(...)", "+1", "-1", "@x") by prefixing an apostrophe,
 * so an exported email or address can never run as a formula in Excel / Sheets.
 * Real numbers (typeof number) are written as they are, including negatives.
 */
export function csvCell(value) {
  if (value == null) return '';
  if (typeof value === 'number') return Number.isFinite(value) ? String(value) : '';
  if (typeof value === 'boolean') return value ? 'true' : 'false';
  let text = value instanceof Date ? (Number.isNaN(value.getTime()) ? '' : value.toISOString()) : String(value);
  if (FORMULA_START.test(text)) text = `'${text}`;
  return /[",\r\n]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
}

/**
 * columns: [{ key | get, label }]. `get(row)` wins over `key`. Rows are written in the order given.
 * Returns CRLF-separated text (RFC 4180) with a header row; no BOM (see downloadCsv).
 */
export function toCsv(columns = [], rows = []) {
  const cols = columns.filter(Boolean);
  const read = (row, col) => (typeof col.get === 'function' ? col.get(row) : row?.[col.key]);
  const lines = [cols.map((c) => csvCell(c.label ?? c.key ?? '')).join(',')];
  for (const row of rows) lines.push(cols.map((c) => csvCell(read(row, c))).join(','));
  return lines.join('\r\n');
}

/** "hapstr-users-2026-12-08.csv" — date in the viewer's local time. */
export function csvFilename(name, now = new Date()) {
  const slug = String(name || 'export').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '') || 'export';
  const pad = (n) => String(n).padStart(2, '0');
  return `hapstr-${slug}-${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}.csv`;
}

/** Browser only: downloads the text as a UTF-8 CSV (BOM so Excel reads accents). Returns the byte length. */
export function downloadCsv(filename, text) {
  const blob = new Blob(['\uFEFF', text], { type: 'text/csv;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.rel = 'noopener';
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
  return blob.size;
}
