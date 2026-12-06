/** Mortgage + currency utilities for the HapSTR Move experiment. */

export const ASSUMED_NEW_RATE = 6.9; // 30-year fixed, illustrative
export const LOAN_TERM_MONTHS = 360;

export function formatCurrency(n) {
  const value = typeof n === 'number' ? n : parseCurrency(n);
  if (!isFinite(value)) return '$0';
  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: 'USD',
    maximumFractionDigits: 0,
  }).format(value);
}

export function formatCurrencyFull(n) {
  const value = typeof n === 'number' ? n : parseCurrency(n);
  if (!isFinite(value)) return '$0.00';
  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: 'USD',
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(value);
}

export function parseCurrency(str) {
  if (str == null) return 0;
  if (typeof str === 'number') return isFinite(str) ? str : 0;
  const num = parseFloat(String(str).replace(/[^0-9.-]/g, ''));
  return isNaN(num) ? 0 : num;
}

/** Standard 30-year fixed mortgage principal & interest payment. */
export function monthlyPayment(principal, annualRatePct, months = LOAN_TERM_MONTHS) {
  const p = Math.max(parseCurrency(principal), 0);
  const r = (Number(annualRatePct) || 0) / 100 / 12;
  if (r === 0) return p / months;
  const factor = Math.pow(1 + r, months);
  return (p * r * factor) / (factor - 1);
}

/** Inverse of monthlyPayment: given a target monthly P&I, what loan principal does that support? */
export function loanFromPayment(monthlyAmount, annualRatePct, months = LOAN_TERM_MONTHS) {
  const m = Math.max(parseCurrency(monthlyAmount), 0);
  const r = (Number(annualRatePct) || 0) / 100 / 12;
  if (r === 0) return m * months;
  const factor = Math.pow(1 + r, months);
  return (m * (factor - 1)) / (r * factor);
}