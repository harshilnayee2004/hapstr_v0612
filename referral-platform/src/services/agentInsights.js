/**
 * Agent insights data layer.
 * Turns AgentProfile fields (+ optional performance stats) into
 * recommendation bullets like:
 *   John Smith — New York
 *   42 transactions
 *   $38.4M estimated transaction volume
 *   …
 *
 * When explicit stats are missing, derives sensible estimates from
 * transactions_count, price band, close_rate, markets, and specialty.
 */

function parseList(str) {
  if (!str) return [];
  return str
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean);
}

export function formatMoneyShort(n) {
  if (n == null || Number.isNaN(Number(n))) return '—';
  const v = Number(n);
  if (v >= 1_000_000_000) return `$${(v / 1_000_000_000).toFixed(1)}B`;
  if (v >= 1_000_000) return `$${(v / 1_000_000).toFixed(1)}M`;
  if (v >= 1_000) return `$${Math.round(v / 1_000)}K`;
  return `$${Math.round(v)}`;
}

function midPrice(agent) {
  const min = agent.price_min || 400000;
  const max = agent.price_max && agent.price_max < 50_000_000 ? agent.price_max : min * 2.2;
  return Math.round((min + max) / 2);
}

/**
 * Normalize / derive performance stats for an agent.
 */
export function getAgentStats(agent = {}) {
  const transactions = Number(agent.transactions_count) || 0;
  const avg =
    Number(agent.avg_transaction_value) ||
    midPrice(agent);
  const volume =
    Number(agent.estimated_volume) ||
    Math.round(transactions * avg * 0.92);

  const closed12 =
    Number(agent.closed_last_12_months) ||
    Math.max(0, Math.round(transactions * 0.18));

  const side = agent.buyer_seller_specialty || 'both';
  let sellerSide = Number(agent.seller_side_count);
  let buyerSide = Number(agent.buyer_side_count);
  if (!Number.isFinite(sellerSide) || !Number.isFinite(buyerSide)) {
    if (side === 'seller') {
      sellerSide = Math.round(transactions * 0.72);
      buyerSide = transactions - sellerSide;
    } else if (side === 'buyer') {
      buyerSide = Math.round(transactions * 0.72);
      sellerSide = transactions - buyerSide;
    } else {
      sellerSide = Math.round(transactions * 0.48);
      buyerSide = transactions - sellerSide;
    }
  }

  const markets = parseList(agent.markets);
  const primaryMarket = markets[0] || agent.license_state || 'Local market';
  const primaryMarketCount =
    Number(agent.primary_market_count) ||
    Math.max(0, Math.round(transactions * (markets.length > 1 ? 0.55 : 0.78)));

  const highlightMarket = agent.highlight_market || null;
  const highlightMarketCount = Number(agent.highlight_market_count) || 0;

  return {
    transactions,
    estimated_volume: volume,
    closed_last_12_months: closed12,
    avg_transaction_value: avg,
    seller_side_count: sellerSide,
    buyer_side_count: buyerSide,
    primary_market: primaryMarket,
    primary_market_count: primaryMarketCount,
    highlight_market: highlightMarket,
    highlight_market_count: highlightMarketCount,
    specialties: parseList(agent.specialties),
    locationLabel: agent.display_market || primaryMarket,
  };
}

/**
 * Headline: "John Smith — New York"
 */
export function getAgentHeadline(agent) {
  const stats = getAgentStats(agent);
  const name = agent.full_name || 'Agent';
  return `${name} — ${stats.locationLabel}`;
}

/**
 * Build recommendation insight bullets for UI + match explanation.
 * @param {object} agent
 * @param {object} [referral] optional — biases which bullets matter most
 */
export function buildAgentInsightBullets(agent, referral = {}) {
  const stats = getAgentStats(agent);
  const bullets = [];

  if (stats.transactions > 0) {
    bullets.push(`${stats.transactions} transactions`);
  }
  if (stats.estimated_volume > 0) {
    bullets.push(`${formatMoneyShort(stats.estimated_volume)} estimated transaction volume`);
  }
  if (stats.closed_last_12_months > 0) {
    bullets.push(`${stats.closed_last_12_months} closed transactions in the last 12 months`);
  }
  if (stats.avg_transaction_value > 0) {
    bullets.push(`Average transaction: ${formatMoneyShort(stats.avg_transaction_value)}`);
  }
  if (stats.highlight_market && stats.highlight_market_count > 0) {
    bullets.push(`${stats.highlight_market_count} ${stats.highlight_market} transactions`);
  } else if (stats.primary_market_count > 0) {
    bullets.push(`${stats.primary_market_count} ${stats.primary_market} transactions`);
  }

  const opp = referral.opportunity_type;
  if (opp === 'seller' && stats.seller_side_count > 0) {
    bullets.push(`${stats.seller_side_count} seller-side transactions`);
  } else if (opp === 'buyer' && stats.buyer_side_count > 0) {
    bullets.push(`${stats.buyer_side_count} buyer-side transactions`);
  } else if (stats.seller_side_count > 0 && stats.buyer_side_count > 0) {
    // Prefer the stronger side
    if (stats.seller_side_count >= stats.buyer_side_count) {
      bullets.push(`${stats.seller_side_count} seller-side transactions`);
    } else {
      bullets.push(`${stats.buyer_side_count} buyer-side transactions`);
    }
  }

  if (stats.specialties[0]) {
    const label = stats.specialties[0];
    bullets.push(/specialist|luxury|relocation|investment|waterfront/i.test(label) ? label : `${label} specialist`);
  }

  if (agent.brokerage) {
    bullets.unshift(agent.brokerage);
  }
  if (agent.license_number) {
    bullets.push(
      `License ${agent.license_number}${agent.license_state ? ` (${agent.license_state})` : ''}`
    );
  }
  if (agent.mls_id) {
    bullets.push(`MLS ID ${agent.mls_id}${agent.mls_board ? ` · ${agent.mls_board}` : ''}`);
  }

  return bullets;
}

/**
 * Full insight package used by matching + UI.
 */
export function getAgentMatchInsights(agent, referral = {}) {
  const stats = getAgentStats(agent);
  const bullets = buildAgentInsightBullets(agent, referral);
  return {
    headline: getAgentHeadline(agent),
    bullets,
    stats,
    why_summary: bullets[0] || `${stats.locationLabel} agent`,
  };
}
