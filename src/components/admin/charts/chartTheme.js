/**
 * Admin chart theme — presentation only (no data fetching, no new metrics).
 * Hex values mirror the --ds-* tokens in src/styles/design-tokens.css, because SVG
 * fill/stroke attributes set by Recharts can't read CSS variables reliably.
 */
export const DS = {
  text1: '#0F172A', // --ds-text-1 / --ds-hero
  text2: '#475569', // --ds-text-2
  text3: '#64748B', // --ds-text-3
  iconMuted: '#CBD5E1', // --ds-icon-muted
  border: '#E2E8F0', // --ds-border
  divider: '#EEF2F6', // --ds-divider
  surface2: '#F1F5F9', // --ds-surface-2
  success: '#15803D', // --ds-success
  warn: '#B45309', // --ds-warn
  error: '#B91C1C', // --ds-error
};

/** Motion: draw-in once, ease-out (matches --ds-ease-out intent). */
export const CHART_MS = 600;
export const DIM_OPACITY = 0.22; // faded enough that a dimmed navy slice can't be mistaken for slate
export const EASE_OUT = [0.22, 1, 0.36, 1];

/** Same colour for the same meaning everywhere in Admin. */
export const ROLE_SLICES = {
  buyers: { label: 'Buyers', color: DS.text1 },
  realtors: { label: 'Realtors', color: DS.text3 },
  other: { label: 'Other roles', hatch: true },
};

/** Ready for Hep's data wiring (Showcase.status). Order = meaning, not size. */
export const LISTING_STATUS_SLICES = {
  active: { label: 'Active', color: DS.success },
  draft: { label: 'Draft', color: DS.text3 },
  archived: { label: 'Archived', hatch: true },
  unspecified: { label: 'Unspecified', hatch: true },
};

/** Ready for Hep's data wiring (BuyerLead.status). Green/red only where they mean status. */
export const LEAD_STATUS_SLICES = {
  New: { label: 'New', color: DS.text3 },
  Engaged: { label: 'Engaged', color: DS.text2 },
  Hot: { label: 'Hot', color: DS.text1 },
  Converted: { label: 'Converted', color: DS.success },
  Lost: { label: 'Lost', color: DS.error },
  Unspecified: { label: 'Unspecified', hatch: true },
};

/**
 * Display rounding only: whole-number percents that always add up to 100
 * (largest-remainder). Input counts are untouched.
 */
export function shareLabels(counts) {
  const total = counts.reduce((s, n) => s + (Number.isFinite(n) ? n : 0), 0);
  if (!total) return counts.map(() => null);
  const raw = counts.map((n) => (100 * n) / total);
  const floor = raw.map(Math.floor);
  let left = 100 - floor.reduce((s, n) => s + n, 0);
  const order = raw.map((r, i) => [r - Math.floor(r), i]).sort((a, b) => b[0] - a[0]);
  for (const [, i] of order) { if (left <= 0) break; floor[i] += 1; left -= 1; }
  return floor.map((p, i) => (counts[i] > 0 && p === 0 ? '<1%' : `${p}%`));
}

/** CSS swatch for legend dots (hatch = diagonal stripes, so "Other" isn't colour-only). */
export function swatchStyle(slice) {
  if (slice?.hatch) {
    return {
      backgroundColor: DS.border,
      backgroundImage: `repeating-linear-gradient(135deg, ${DS.text3} 0 1.5px, transparent 1.5px 4px)`,
      boxShadow: `inset 0 0 0 1px ${DS.text3}`,
    };
  }
  return { backgroundColor: slice?.color || DS.text3 };
}

export const fmtCount = (n) => (Number.isFinite(n) ? n.toLocaleString() : '—');
