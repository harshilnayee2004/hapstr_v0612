/** Buyer portal demo vs production mode (persisted, independent of admin). */

const STORAGE_KEY = 'hapstr-buyer-mode-v1';

export const BUYER_MODE = {
  DEMO: 'demo',
  PRODUCTION: 'production',
};

function readMode() {
  try {
    const value = localStorage.getItem(STORAGE_KEY);
    if (value === BUYER_MODE.DEMO) return BUYER_MODE.DEMO;
    if (value === BUYER_MODE.PRODUCTION) return BUYER_MODE.PRODUCTION;
  } catch {
    // private mode / quota
  }
  return BUYER_MODE.PRODUCTION;
}

export function getBuyerMode() {
  return readMode();
}

export function isBuyerDemoMode() {
  return getBuyerMode() === BUYER_MODE.DEMO;
}

export function setBuyerMode(mode) {
  const next = mode === BUYER_MODE.DEMO ? BUYER_MODE.DEMO : BUYER_MODE.PRODUCTION;
  try {
    localStorage.setItem(STORAGE_KEY, next);
  } catch {
    // private mode / quota
  }
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent('hapstr-buyer-mode-change', { detail: { mode: next } }));
  }
  return next;
}