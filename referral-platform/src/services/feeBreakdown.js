/**
 * Fixed-dollar fee breakdown for referrals.
 *
 * Regulatory-friendly: UI never shows percentages. Connectors' share is
 * computed internally from deal value and presented only as exact dollars.
 */

import { lookupSuccessFee } from '@/services/successFee';

/** Internal only — never surface in UI copy. */
const CONNECTOR_OF_DEAL_BPS = 100; // 100 bps = 1% of estimated closing value

/**
 * @param {object} params
 * @param {number} params.dealValue - estimated sale / opportunity value
 * @param {number} params.referrerAsk - fixed $ the referrer wants on close
 * @param {number} [params.connectorCount] - known connectors on path (optional)
 * @param {string} [params.verticalSlug]
 * @returns {object} fixed-dollar breakdown for UI + persistence
 */
export function buildFeeBreakdown({
  dealValue = 0,
  referrerAsk = 0,
  connectorCount = 0,
  verticalSlug = 'real_estate',
} = {}) {
  const value = Math.max(0, Number(dealValue) || 0);
  const ask = Math.max(0, Math.round(Number(referrerAsk) || 0));

  // Fixed connector pool from deal value (internal rate → rounded dollars)
  let connectorPool = Math.round((value * CONNECTOR_OF_DEAL_BPS) / 10000);
  // Floor so tiny deals still have a meaningful connector reward when paths exist
  if (value > 0 && connectorPool < 250) connectorPool = 250;
  if (value <= 0) {
    // No deal value yet — use a modest fixed placeholder from fee bands as connector pool
    const band = lookupSuccessFee(verticalSlug, 750000);
    connectorPool = Math.round(band.fee_amount * 0.4);
  }

  const perConnector =
    connectorCount > 0 ? Math.round(connectorPool / connectorCount) : connectorPool;

  const totalSuccessFee = ask + connectorPool;

  return {
    referrer_ask_amount: ask,
    connector_reward_amount: connectorPool,
    connector_per_person_amount: perConnector,
    connector_count: connectorCount,
    success_fee_amount: totalSuccessFee,
    deal_value: value,
    // Human lines — dollars only, no %
    lines: {
      referrer: ask,
      connectors: connectorPool,
      total: totalSuccessFee,
    },
  };
}

/**
 * Derive breakdown from a total "willing to give" amount (receiver pays on close).
 * Referrer take = total − connector pool (floored at 0).
 */
export function buildFeeBreakdownFromGive({
  dealValue = 0,
  totalGive = 0,
  connectorCount = 0,
  verticalSlug = 'real_estate',
} = {}) {
  const skeleton = buildFeeBreakdown({
    dealValue,
    referrerAsk: 0,
    connectorCount,
    verticalSlug,
  });
  const total = Math.max(0, Math.round(Number(totalGive) || 0));
  const ask = Math.max(0, total - skeleton.connector_reward_amount);
  return buildFeeBreakdown({
    dealValue,
    referrerAsk: ask,
    connectorCount,
    verticalSlug,
  });
}

/** Suggested ask for the referrer input — from fee bands, shown as fixed $. */
export function suggestReferrerAsk(dealValue, verticalSlug = 'real_estate') {
  const band = lookupSuccessFee(verticalSlug, dealValue);
  return band.fee_amount;
}

export function describeFeeBreakdown(breakdown) {
  const { referrer_ask_amount: ask, connector_reward_amount: connectors, success_fee_amount: total } =
    breakdown;
  return {
    referrerLabel: `${formatUsd(ask)} to the referrer`,
    connectorsLabel: `${formatUsd(connectors)} to network connectors`,
    totalLabel: `${formatUsd(total)} total if this closes`,
  };
}

function formatUsd(n) {
  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: 'USD',
    maximumFractionDigits: 0,
  }).format(n || 0);
}
