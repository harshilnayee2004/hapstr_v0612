import { createContext, useContext, useState, useEffect, useCallback } from 'react';
import { base44 } from '@/api/base44Client';
import {
  SAMPLE_AGENTS,
  SAMPLE_REFERRALS,
  SAMPLE_TRANSACTIONS,
  SAMPLE_FEES,
  SAMPLE_PAYMENTS,
  SAMPLE_SETTINGS,
  SAMPLE_NOTIFICATIONS,
  SAMPLE_REVIEWS,
  SAMPLE_MATCHES,
  SAMPLE_AGREEMENTS,
  SAMPLE_EVENTS,
  SAMPLE_VERTICALS,
  SAMPLE_NETWORK_CONNECTIONS,
  SAMPLE_CREDIT_BALANCES,
  SAMPLE_CREDIT_LEDGER,
  SAMPLE_CREDIT_PACKAGES,
  SAMPLE_SUCCESS_FEE_BANDS,
  SAMPLE_REWARD_RECORDS,
  SAMPLE_REFERRAL_PATHS,
} from '@/data/sampleData';
import { isDemoMode, setDemoMode } from '@/lib/utils';

const ENTITIES = {
  AgentProfile: base44.entities.AgentProfile,
  Referral: base44.entities.Referral,
  ReferralMatch: base44.entities.ReferralMatch,
  Transaction: base44.entities.Transaction,
  TransactionEvent: base44.entities.TransactionEvent,
  ReferralFeeAgreement: base44.entities.ReferralFeeAgreement,
  ReferralFee: base44.entities.ReferralFee,
  Payment: base44.entities.Payment,
  Notification: base44.entities.Notification,
  PlatformSettings: base44.entities.PlatformSettings,
  Review: base44.entities.Review,
  Vertical: base44.entities.Vertical,
  NetworkConnection: base44.entities.NetworkConnection,
  ReferralPath: base44.entities.ReferralPath,
  CreditBalance: base44.entities.CreditBalance,
  CreditLedger: base44.entities.CreditLedger,
  CreditPackage: base44.entities.CreditPackage,
  SuccessFeeBand: base44.entities.SuccessFeeBand,
  RewardRecord: base44.entities.RewardRecord,
  OutcomeReport: base44.entities.OutcomeReport,
};

/**
 * In-memory demo store only — never writes to Base44.
 * Cleared when the tab is closed / demo session ends so inputs are not persisted.
 */
let memoryDemoStore = null;

function freshDemoStore() {
  return {
    AgentProfile: SAMPLE_AGENTS.map((a) => ({ ...a })),
    Referral: SAMPLE_REFERRALS.map((r) => ({ ...r })),
    ReferralMatch: SAMPLE_MATCHES.map((m) => ({ ...m })),
    Transaction: SAMPLE_TRANSACTIONS.map((t) => ({ ...t })),
    TransactionEvent: SAMPLE_EVENTS.map((e) => ({ ...e })),
    ReferralFeeAgreement: SAMPLE_AGREEMENTS.map((a) => ({ ...a })),
    ReferralFee: SAMPLE_FEES.map((f) => ({ ...f })),
    Payment: SAMPLE_PAYMENTS.map((p) => ({ ...p })),
    Notification: SAMPLE_NOTIFICATIONS.map((n) => ({ ...n })),
    PlatformSettings: [{ ...SAMPLE_SETTINGS }],
    Review: SAMPLE_REVIEWS.map((r) => ({ ...r })),
    Vertical: SAMPLE_VERTICALS.map((v) => ({ ...v })),
    NetworkConnection: SAMPLE_NETWORK_CONNECTIONS.map((c) => ({ ...c })),
    ReferralPath: SAMPLE_REFERRAL_PATHS.map((p) => ({ ...p })),
    CreditBalance: SAMPLE_CREDIT_BALANCES.map((b) => ({ ...b })),
    CreditLedger: SAMPLE_CREDIT_LEDGER.map((l) => ({ ...l })),
    CreditPackage: SAMPLE_CREDIT_PACKAGES.map((p) => ({ ...p })),
    SuccessFeeBand: SAMPLE_SUCCESS_FEE_BANDS.map((b) => ({ ...b })),
    RewardRecord: SAMPLE_REWARD_RECORDS.map((r) => ({ ...r })),
    OutcomeReport: [],
  };
}

export function resetDemoStore() {
  memoryDemoStore = freshDemoStore();
  return memoryDemoStore;
}

export function clearDemoStore() {
  memoryDemoStore = null;
}

function loadDemoStore() {
  if (!memoryDemoStore) memoryDemoStore = freshDemoStore();
  return memoryDemoStore;
}

function useDemo() {
  return isDemoMode();
}

async function listEntity(name) {
  if (useDemo()) {
    const store = loadDemoStore();
    return store[name] || [];
  }
  if (!ENTITIES[name]) return [];
  // Production: never silently flip into demo — surface empty/errors so real MLS agents stay live.
  return ENTITIES[name].list();
}

async function getEntity(name, id) {
  const items = await listEntity(name);
  return items.find((i) => i.id === id) || null;
}

async function createEntity(name, data) {
  if (useDemo()) {
    const store = loadDemoStore();
    const item = {
      ...data,
      id: `${name.toLowerCase()}-${Date.now()}`,
      created_date: new Date().toISOString(),
    };
    store[name] = [...(store[name] || []), item];
    return item;
  }
  if (!ENTITIES[name]) throw new Error(`Unknown entity: ${name}`);
  return ENTITIES[name].create(data);
}

async function updateEntity(name, id, data) {
  if (useDemo()) {
    const store = loadDemoStore();
    store[name] = (store[name] || []).map((i) => (i.id === id ? { ...i, ...data } : i));
    return store[name].find((i) => i.id === id);
  }
  return ENTITIES[name].update(id, data);
}

async function filterEntity(name, query) {
  const items = await listEntity(name);
  return items.filter((item) => Object.entries(query).every(([k, v]) => item[k] === v));
}

/**
 * Seed reference config for an empty live backend.
 * @param {{ allowSampleAgents?: boolean }} [opts]
 *   allowSampleAgents — only true for intentional demo bootstrap. Production
 *   login passes false so fictitious SAMPLE_AGENTS never overwrite real MLS roster.
 */
export async function seedIfEmpty({ allowSampleAgents = false } = {}) {
  const seedRows = async (entityName, rows) => {
    if (!ENTITIES[entityName] || !rows?.length) return;
    for (const row of rows) {
      const { id, ...data } = row;
      await ENTITIES[entityName].create(data);
    }
  };

  // Always ensure fee bands / verticals / settings exist (safe for production).
  try {
    const bands = await ENTITIES.SuccessFeeBand.list();
    if (bands.length === 0) await seedRows('SuccessFeeBand', SAMPLE_SUCCESS_FEE_BANDS);
  } catch {
    /* entity may be missing in some envs */
  }
  try {
    const verticals = await ENTITIES.Vertical.list();
    if (verticals.length === 0) await seedRows('Vertical', SAMPLE_VERTICALS);
  } catch {
    /* ignore */
  }
  try {
    const settings = await ENTITIES.PlatformSettings.list();
    if (settings.length === 0) {
      const { id, ...data } = SAMPLE_SETTINGS;
      await ENTITIES.PlatformSettings.create(data);
    }
  } catch {
    /* ignore */
  }

  if (!allowSampleAgents) {
    return { seeded: false, production: true };
  }

  try {
    const agents = await ENTITIES.AgentProfile.list();
    if (agents.length === 0) {
      await seedRows('AgentProfile', SAMPLE_AGENTS);
      await seedRows('Referral', SAMPLE_REFERRALS);
      await seedRows('ReferralMatch', SAMPLE_MATCHES);
      await seedRows('Transaction', SAMPLE_TRANSACTIONS);
      await seedRows('TransactionEvent', SAMPLE_EVENTS);
      await seedRows('ReferralFeeAgreement', SAMPLE_AGREEMENTS);
      await seedRows('ReferralFee', SAMPLE_FEES);
      await seedRows('Payment', SAMPLE_PAYMENTS);
      await seedRows('Notification', SAMPLE_NOTIFICATIONS);
      await seedRows('Review', SAMPLE_REVIEWS);
      await seedRows('NetworkConnection', SAMPLE_NETWORK_CONNECTIONS);
      await seedRows('ReferralPath', SAMPLE_REFERRAL_PATHS);
      await seedRows('CreditBalance', SAMPLE_CREDIT_BALANCES);
      await seedRows('CreditLedger', SAMPLE_CREDIT_LEDGER);
      await seedRows('CreditPackage', SAMPLE_CREDIT_PACKAGES);
      await seedRows('RewardRecord', SAMPLE_REWARD_RECORDS);
      return { seeded: true };
    }
    return { seeded: false };
  } catch (err) {
    // Do not sticky-fallback to demo here — caller decides.
    throw err;
  }
}

export const dataApi = {
  listAgents: () => listEntity('AgentProfile'),
  getAgent: (id) => getEntity('AgentProfile', id),
  getAgentByUserId: async (userId) => {
    const agents = await listEntity('AgentProfile');
    return agents.find((a) => a.user_id === userId) || null;
  },
  createAgent: (data) => createEntity('AgentProfile', data),
  updateAgent: (id, data) => updateEntity('AgentProfile', id, data),

  listReferrals: () => listEntity('Referral'),
  getReferral: (id) => getEntity('Referral', id),
  getReferralByInviteToken: async (token) => {
    const refs = await listEntity('Referral');
    return refs.find((r) => r.invite_token === token) || null;
  },
  createReferral: (data) => createEntity('Referral', data),
  updateReferral: (id, data) => updateEntity('Referral', id, data),

  listMatches: (referralId) =>
    filterEntity('ReferralMatch', referralId ? { referral_id: referralId } : {}),
  createMatch: (data) => createEntity('ReferralMatch', data),
  updateMatch: (id, data) => updateEntity('ReferralMatch', id, data),

  listTransactions: () => listEntity('Transaction'),
  getTransaction: (id) => getEntity('Transaction', id),
  getTransactionByReferral: async (referralId) => {
    const txns = await listEntity('Transaction');
    return txns.find((t) => t.referral_id === referralId) || null;
  },
  createTransaction: (data) => createEntity('Transaction', data),
  updateTransaction: (id, data) => updateEntity('Transaction', id, data),

  listEvents: (referralId) => {
    if (!referralId) return listEntity('TransactionEvent');
    return filterEntity('TransactionEvent', { referral_id: referralId });
  },
  createEvent: (data) => createEntity('TransactionEvent', data),

  listAgreements: () => listEntity('ReferralFeeAgreement'),
  createAgreement: (data) => createEntity('ReferralFeeAgreement', data),
  updateAgreement: (id, data) => updateEntity('ReferralFeeAgreement', id, data),

  listFees: () => listEntity('ReferralFee'),
  createFee: (data) => createEntity('ReferralFee', data),
  updateFee: (id, data) => updateEntity('ReferralFee', id, data),

  listPayments: () => listEntity('Payment'),
  createPayment: (data) => createEntity('Payment', data),

  listNotifications: (userId) => {
    if (!userId) return listEntity('Notification');
    return filterEntity('Notification', { user_id: userId });
  },
  createNotification: (data) => createEntity('Notification', data),
  updateNotification: (id, data) => updateEntity('Notification', id, data),

  getSettings: async () => {
    const settings = await listEntity('PlatformSettings');
    return settings[0] || SAMPLE_SETTINGS;
  },
  updateSettings: async (data) => {
    const settings = await listEntity('PlatformSettings');
    if (settings[0]) return updateEntity('PlatformSettings', settings[0].id, data);
    return createEntity('PlatformSettings', data);
  },

  listReviews: (agentId) => {
    if (!agentId) return listEntity('Review');
    return filterEntity('Review', { agent_id: agentId });
  },

  // V2 entities
  listVerticals: () => listEntity('Vertical'),
  createVertical: (data) => createEntity('Vertical', data),
  updateVertical: (id, data) => updateEntity('Vertical', id, data),

  listNetworkConnections: () => listEntity('NetworkConnection'),
  createNetworkConnection: (data) => createEntity('NetworkConnection', data),

  listReferralPaths: (referralId) => {
    if (!referralId) return listEntity('ReferralPath');
    return filterEntity('ReferralPath', { referral_id: referralId });
  },
  createReferralPath: (data) => createEntity('ReferralPath', data),

  listCreditBalances: () => listEntity('CreditBalance'),
  createCreditBalance: (data) => createEntity('CreditBalance', data),
  updateCreditBalance: (id, data) => updateEntity('CreditBalance', id, data),

  listCreditLedger: async (agentId) => {
    if (!agentId) return listEntity('CreditLedger');
    const items = await listEntity('CreditLedger');
    return items.filter((l) => l.agent_id === agentId);
  },
  createCreditLedger: (data) => createEntity('CreditLedger', data),

  listCreditPackages: () => listEntity('CreditPackage'),
  createCreditPackage: (data) => createEntity('CreditPackage', data),
  updateCreditPackage: (id, data) => updateEntity('CreditPackage', id, data),

  listSuccessFeeBands: () => listEntity('SuccessFeeBand'),
  createSuccessFeeBand: (data) => createEntity('SuccessFeeBand', data),
  updateSuccessFeeBand: (id, data) => updateEntity('SuccessFeeBand', id, data),

  listRewardRecords: async (agentId) => {
    if (!agentId) return listEntity('RewardRecord');
    const items = await listEntity('RewardRecord');
    return items.filter((r) => r.agent_id === agentId);
  },
  getRewardByToken: async (token) => {
    const items = await listEntity('RewardRecord');
    return items.find((r) => r.claim_token === token) || null;
  },
  createRewardRecord: (data) => createEntity('RewardRecord', data),
  updateRewardRecord: (id, data) => updateEntity('RewardRecord', id, data),

  listOutcomeReports: () => listEntity('OutcomeReport'),
  createOutcomeReport: (data) => createEntity('OutcomeReport', data),
};
