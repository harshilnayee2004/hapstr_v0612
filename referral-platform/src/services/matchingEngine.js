/**
 * Agent matching engine — ranks AgentProfiles against a referral
 * and attaches insight bullets from the agentInsights data layer.
 */

import { getAgentMatchInsights, getAgentStats } from '@/services/agentInsights';

function parseList(str) {
  if (!str) return [];
  return str.split(',').map((s) => s.trim().toLowerCase()).filter(Boolean);
}

function marketMatch(agentMarkets, preferredMarket, city, state) {
  const markets = parseList(agentMarkets);
  const target = [preferredMarket, city, state].filter(Boolean).map((s) => s.toLowerCase());
  if (!markets.length || !target.length) return { score: 0.5 };
  for (const t of target) {
    if (markets.some((m) => m.includes(t) || t.includes(m))) return { score: 1 };
  }
  return { score: 0.25 };
}

function specialtyMatch(agent, referral) {
  const agentSpec = agent.buyer_seller_specialty || 'both';
  const opp = referral.opportunity_type;
  if (agentSpec === 'both') return { score: 1 };
  if (opp === 'buyer' && agentSpec === 'buyer') return { score: 1 };
  if (opp === 'seller' && agentSpec === 'seller') return { score: 1 };
  if (opp === 'investor') return { score: agentSpec === 'buyer' ? 0.8 : 0.5 };
  return { score: 0.3 };
}

function priceMatch(agent, referral) {
  const value = referral.estimated_value || referral.budget || referral.desired_price || 0;
  const min = agent.price_min || 0;
  const max = agent.price_max || Infinity;
  if (!value) return { score: 0.7 };
  if (value >= min && value <= max) return { score: 1 };
  if (value < min) return { score: Math.max(0.3, 1 - (min - value) / min) };
  return { score: Math.max(0.3, 1 - (value - max) / max) };
}

function volumeBoost(agent) {
  const stats = getAgentStats(agent);
  // More recent closings + volume → slight boost
  const closed = Math.min(1, (stats.closed_last_12_months || 0) / 25);
  const volume = Math.min(1, (stats.estimated_volume || 0) / 50_000_000);
  return closed * 0.6 + volume * 0.4;
}

export function matchAgents(referral, agents, { excludeAgentId, limit = 5 } = {}) {
  const candidates = agents.filter((a) => {
    if (excludeAgentId && a.id === excludeAgentId) return false;
    if (a.user_id === referral.referring_agent_id) return false;
    if (a.availability === 'unavailable') return false;
    const role = a.role || 'both';
    if (role === 'referring' || role === 'admin') return false;
    return true;
  });

  const scored = candidates.map((agent) => {
    const market = marketMatch(agent.markets, referral.preferred_market, referral.city, referral.state);
    const specialty = specialtyMatch(agent, referral);
    const price = priceMatch(agent, referral);
    const experience = Math.min(1, (agent.years_experience || 0) / 15);
    const closeRate = (agent.close_rate || 50) / 100;
    const response = 1 - Math.min(1, (agent.avg_response_hours || 24) / 48);
    const rating = (agent.rating || 4) / 5;
    const volume = volumeBoost(agent);

    const raw =
      market.score * 24 +
      specialty.score * 18 +
      price.score * 18 +
      experience * 8 +
      closeRate * 10 +
      response * 6 +
      rating * 6 +
      volume * 10;

    const match_score = Math.round(Math.min(99, raw) * 10) / 10;
    const insights = getAgentMatchInsights(agent, referral);

    return {
      agent,
      match_score,
      reasons: insights.bullets,
      why_summary: insights.why_summary,
      headline: insights.headline,
      stats: insights.stats,
    };
  });

  scored.sort((a, b) => b.match_score - a.match_score);

  return scored.slice(0, limit).map((item, i) => ({
    agent_id: item.agent.id,
    agent: item.agent,
    match_score: item.match_score,
    reasons: item.reasons,
    why_summary: item.why_summary,
    headline: item.headline,
    stats: item.stats,
    rank: i + 1,
    status: 'recommended',
  }));
}
