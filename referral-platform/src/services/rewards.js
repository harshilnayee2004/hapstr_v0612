/** Connector / originator rewards — all amounts are fixed dollars in the UI */

function generateToken() {
  return `rw_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 10)}`;
}

/**
 * Build reward records from a fixed-dollar fee breakdown + path.
 * Never expose percentage math to callers beyond the precomputed dollars.
 */
export function calculateConnectorRewards({
  successFeeAmount,
  referrerAskAmount,
  connectorRewardAmount,
  path = [],
  referralId,
  originatorId,
}) {
  const ask = Math.max(0, Math.round(Number(referrerAskAmount) || 0));
  const connectorPool =
    connectorRewardAmount != null
      ? Math.max(0, Math.round(Number(connectorRewardAmount) || 0))
      : Math.max(0, Math.round((Number(successFeeAmount) || 0) - ask));

  const connectors = (path || []).filter((n) => n.role === 'connector');
  const records = [];

  if (connectors.length > 0 && connectorPool > 0) {
    const perConnector = Math.round(connectorPool / connectors.length);
    for (const node of connectors) {
      records.push({
        referral_id: referralId,
        agent_id: node.agent_id,
        amount: perConnector,
        role: 'connector',
        status: 'claimable',
        claim_token: generateToken(),
        is_registered: true,
      });
    }
  } else if (connectorPool > 0 && originatorId) {
    // No mid-path connectors — hold pool against the referral for later path fills
    records.push({
      referral_id: referralId,
      agent_id: originatorId,
      amount: 0,
      role: 'connector_pool_held',
      status: 'pending',
      claim_token: generateToken(),
      is_registered: true,
      note: `Connector pool reserved: $${connectorPool}`,
    });
  }

  if (originatorId && ask > 0) {
    records.push({
      referral_id: referralId,
      agent_id: originatorId,
      amount: ask,
      role: 'originator',
      status: 'pending',
      claim_token: generateToken(),
      is_registered: true,
    });
  }

  const recipient = (path || []).find((n) => n.role === 'recipient');
  if (recipient?.agent_id) {
    records.push({
      referral_id: referralId,
      agent_id: recipient.agent_id,
      amount: 0,
      role: 'recipient',
      status: 'pending',
      claim_token: generateToken(),
      is_registered: true,
    });
  }

  return records.filter((r) => r.role !== 'connector_pool_held');
}

export async function createRewardsForPath(dataApi, params) {
  const rewards = calculateConnectorRewards(params);
  const created = [];
  for (const r of rewards) {
    const row = await dataApi.createRewardRecord(r);
    created.push(row);
  }
  return created;
}
