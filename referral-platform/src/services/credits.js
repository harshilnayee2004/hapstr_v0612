/** Credit balance helpers wrapping dataApi demo store */

import { dataApi } from '@/lib/dataApi';

export async function getBalance(agentId) {
  const balances = await dataApi.listCreditBalances();
  const row = balances.find((b) => b.agent_id === agentId);
  return row?.balance ?? 0;
}

export async function spend(agentId, amount, { reason, referralId, note } = {}) {
  const balances = await dataApi.listCreditBalances();
  let row = balances.find((b) => b.agent_id === agentId);
  const current = row?.balance ?? 0;
  if (current < amount) {
    throw new Error('Insufficient credits');
  }
  const balanceAfter = current - amount;
  if (row) {
    await dataApi.updateCreditBalance(row.id, { balance: balanceAfter });
  } else {
    row = await dataApi.createCreditBalance({ agent_id: agentId, balance: balanceAfter });
  }
  await dataApi.createCreditLedger({
    agent_id: agentId,
    delta: -amount,
    balance_after: balanceAfter,
    reason: reason || 'spend',
    referral_id: referralId || '',
    created_note: note || '',
  });
  return balanceAfter;
}

export async function grant(agentId, amount, { reason, note } = {}) {
  const balances = await dataApi.listCreditBalances();
  let row = balances.find((b) => b.agent_id === agentId);
  const current = row?.balance ?? 0;
  const balanceAfter = current + amount;
  if (row) {
    await dataApi.updateCreditBalance(row.id, { balance: balanceAfter });
  } else {
    row = await dataApi.createCreditBalance({ agent_id: agentId, balance: balanceAfter });
  }
  await dataApi.createCreditLedger({
    agent_id: agentId,
    delta: amount,
    balance_after: balanceAfter,
    reason: reason || 'grant',
    referral_id: '',
    created_note: note || '',
  });
  return balanceAfter;
}

export async function purchasePackage(agentId, pkg) {
  const totalCredits = (pkg.credits || 0) + (pkg.bonus_credits || 0);
  return grant(agentId, totalCredits, {
    reason: 'purchase',
    note: `Purchased ${pkg.name} ($${pkg.price_usd})`,
  });
}
