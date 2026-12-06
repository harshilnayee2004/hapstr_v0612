/** Success Fee lookup — fixed dollar bands only, never expose percentages */

import { SAMPLE_SUCCESS_FEE_BANDS } from '@/data/sampleData';

/**
 * Look up success fee for a vertical + value.
 * @param {string} verticalSlug
 * @param {number} value - deal/opportunity value
 * @param {Array} bands - optional override (defaults to sample)
 * @returns {{ fee_amount: number, band_id: string|null, currency: string }}
 */
export function lookupSuccessFee(verticalSlug, value, bands = SAMPLE_SUCCESS_FEE_BANDS) {
  const numValue = Number(value) || 0;
  const active = bands.filter(
    (b) => b.active !== false && b.vertical_slug === verticalSlug
  );

  const match = active.find(
    (b) =>
      numValue >= (b.min_value || 0) &&
      (b.max_value == null || b.max_value === 0 || numValue <= b.max_value)
  );

  if (match) {
    return {
      fee_amount: match.fee_amount,
      band_id: match.id,
      currency: match.currency || 'USD',
    };
  }

  const fallback = active[active.length - 1];
  if (fallback) {
    return {
      fee_amount: fallback.fee_amount,
      band_id: fallback.id,
      currency: fallback.currency || 'USD',
    };
  }

  return { fee_amount: 2500, band_id: null, currency: 'USD' };
}

export function formatSuccessFee(amount, currency = 'USD') {
  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency,
    maximumFractionDigits: 0,
  }).format(amount);
}
