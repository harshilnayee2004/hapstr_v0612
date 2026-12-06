import { clsx } from 'clsx';
import { twMerge } from 'tailwind-merge';

export function cn(...inputs) {
  return twMerge(clsx(inputs));
}

export function formatCurrency(amount) {
  if (amount == null || Number.isNaN(amount)) return '—';
  return new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD', maximumFractionDigits: 0 }).format(amount);
}

export function formatPercent(value) {
  if (value == null) return '—';
  return `${value}%`;
}

export function formatDate(date) {
  if (!date) return '—';
  return new Date(date).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
}

export function generateReferralNumber() {
  const n = Date.now().toString(36).toUpperCase();
  return `REF-${n.slice(-6)}`;
}

export const STATUS_LABELS = {
  new: 'New',
  matched: 'Matched',
  accepted: 'Accepted',
  contacted: 'Contacted',
  showing: 'Showing',
  offer: 'Offer',
  under_contract: 'Under Contract',
  closed: 'Closed',
  cancelled: 'Cancelled',
  declined: 'Declined',
};

export const PIPELINE_COLUMNS = [
  { key: 'new', label: 'New' },
  { key: 'matched', label: 'Matched' },
  { key: 'accepted', label: 'Accepted' },
  { key: 'contacted', label: 'Contacted' },
  { key: 'showing', label: 'Showing' },
  { key: 'offer', label: 'Offer' },
  { key: 'under_contract', label: 'Under Contract' },
  { key: 'closed', label: 'Closed' },
];

export const PAYMENT_TERMS = `By accepting this referral, you agree to pay the fixed success-fee amounts shown (to the referrer and to network connectors) only after a verified successful outcome. Payment only if successful outcome — you are not paying for a lead. Amounts are fixed dollar figures and are charged only after MLS updates the deal as closed by you.`;

export const DEMO_MODE_KEY = 'referral_demo_mode';
export const DEMO_SESSION_KEY = 'referral_demo_session';
export const DEMO_PERSONA_KEY = 'referral_demo_persona';

export function isDemoMode() {
  try {
    return sessionStorage.getItem(DEMO_MODE_KEY) === '1' || localStorage.getItem(DEMO_MODE_KEY) === '1';
  } catch {
    return false;
  }
}

export function setDemoMode(enabled) {
  try {
    if (enabled) {
      sessionStorage.setItem(DEMO_MODE_KEY, '1');
      localStorage.setItem(DEMO_MODE_KEY, '1');
    } else {
      sessionStorage.removeItem(DEMO_MODE_KEY);
      localStorage.removeItem(DEMO_MODE_KEY);
    }
  } catch {
    // ignore
  }
}

export function getDemoPersona() {
  try {
    return sessionStorage.getItem(DEMO_PERSONA_KEY) || localStorage.getItem(DEMO_PERSONA_KEY) || 'demo';
  } catch {
    return 'demo';
  }
}

export function setDemoPersona(persona) {
  try {
    if (persona) {
      sessionStorage.setItem(DEMO_PERSONA_KEY, persona);
      localStorage.setItem(DEMO_PERSONA_KEY, persona);
    } else {
      sessionStorage.removeItem(DEMO_PERSONA_KEY);
      localStorage.removeItem(DEMO_PERSONA_KEY);
    }
  } catch {
    // ignore
  }
}

/** Clear demo session flags (does not touch HapSTR storage). */
export function clearDemoSession() {
  try {
    sessionStorage.removeItem(DEMO_MODE_KEY);
    sessionStorage.removeItem(DEMO_SESSION_KEY);
    sessionStorage.removeItem(DEMO_PERSONA_KEY);
    localStorage.removeItem(DEMO_MODE_KEY);
    localStorage.removeItem(DEMO_SESSION_KEY);
    localStorage.removeItem(DEMO_PERSONA_KEY);
    localStorage.removeItem('referral_demo_store');
  } catch {
    // ignore
  }
}
