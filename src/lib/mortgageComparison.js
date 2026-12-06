/**
 * Mortgage Comparison engine.
 *
 * Compares the current owner's existing mortgage (estimated from the prior
 * sale price + the Freddie Mac 30-yr fixed rate at the purchase date) against
 * a new mortgage a buyer would take to purchase the home today.
 *
 * IMPORTANT: A seller's actual mortgage rate is NOT public record. The
 * "rate at purchase" is estimated from the Freddie Mac Primary Mortgage Market
 * Survey (PMMS) historical averages — a free, public dataset. All outputs are
 * estimates and clearly labeled as such in the UI.
 */

// Freddie Mac PMMS — monthly average US 30-year fixed mortgage rate (%).
// Used to estimate the owner's "rate at purchase" from the prior sale date.
const MONTHLY_30YR_RATES = {
  '2015-01': 3.67, '2015-02': 3.71, '2015-03': 3.77, '2015-04': 3.67, '2015-05': 3.84,
  '2015-06': 4.04, '2015-07': 4.05, '2015-08': 3.92, '2015-09': 3.89, '2015-10': 3.80,
  '2015-11': 3.94, '2015-12': 3.96,
  '2016-01': 3.87, '2016-02': 3.66, '2016-03': 3.69, '2016-04': 3.60, '2016-05': 3.60,
  '2016-06': 3.57, '2016-07': 3.44, '2016-08': 3.44, '2016-09': 3.46, '2016-10': 3.47,
  '2016-11': 3.77, '2016-12': 4.20,
  '2017-01': 4.15, '2017-02': 4.17, '2017-03': 4.20, '2017-04': 4.05, '2017-05': 4.01,
  '2017-06': 3.91, '2017-07': 3.97, '2017-08': 3.88, '2017-09': 3.85, '2017-10': 3.90,
  '2017-11': 3.92, '2017-12': 3.95,
  '2018-01': 4.03, '2018-02': 4.33, '2018-03': 4.44, '2018-04': 4.47, '2018-05': 4.59,
  '2018-06': 4.57, '2018-07': 4.53, '2018-08': 4.55, '2018-09': 4.72, '2018-10': 4.90,
  '2018-11': 4.87, '2018-12': 4.64,
  '2019-01': 4.46, '2019-02': 4.37, '2019-03': 4.27, '2019-04': 4.14, '2019-05': 4.07,
  '2019-06': 3.80, '2019-07': 3.77, '2019-08': 3.62, '2019-09': 3.61, '2019-10': 3.69,
  '2019-11': 3.69, '2019-12': 3.72,
  '2020-01': 3.62, '2020-02': 3.47, '2020-03': 3.45, '2020-04': 3.31, '2020-05': 3.23,
  '2020-06': 3.16, '2020-07': 3.02, '2020-08': 2.94, '2020-09': 2.89, '2020-10': 2.83,
  '2020-11': 2.77, '2020-12': 2.68,
  '2021-01': 2.73, '2021-02': 2.81, '2021-03': 3.08, '2021-04': 3.06, '2021-05': 2.96,
  '2021-06': 2.98, '2021-07': 2.87, '2021-08': 2.84, '2021-09': 2.90, '2021-10': 3.07,
  '2021-11': 3.10, '2021-12': 3.11,
  '2022-01': 3.45, '2022-02': 3.76, '2022-03': 4.17, '2022-04': 5.00, '2022-05': 5.23,
  '2022-06': 5.52, '2022-07': 5.30, '2022-08': 5.22, '2022-09': 6.09, '2022-10': 6.90,
  '2022-11': 6.81, '2022-12': 6.36,
  '2023-01': 6.27, '2023-02': 6.32, '2023-03': 6.54, '2023-04': 6.34, '2023-05': 6.43,
  '2023-06': 6.45, '2023-07': 6.84, '2023-08': 7.07, '2023-09': 7.19, '2023-10': 7.62,
  '2023-11': 7.29, '2023-12': 6.81,
  '2024-01': 6.62, '2024-02': 6.78, '2024-03': 6.79, '2024-04': 7.09, '2024-05': 7.06,
  '2024-06': 6.92, '2024-07': 6.85, '2024-08': 6.50, '2024-09': 6.18, '2024-10': 6.43,
  '2024-11': 6.81, '2024-12': 6.72,
  '2025-01': 6.95, '2025-02': 6.89, '2025-03': 6.65, '2025-04': 6.82, '2025-05': 6.89,
  '2025-06': 6.77, '2025-07': 6.82, '2025-08': 6.66, '2025-09': 6.50,
};

// Yearly fallback for dates before the monthly table begins.
const YEARLY_30YR_RATES = {
  2010: 4.69, 2011: 4.45, 2012: 3.66, 2013: 3.98, 2014: 4.17,
};

export const DEFAULT_CURRENT_RATE = 6.6;
export const DEFAULT_DISCOUNT_RATE = 5.0;
export const DEFAULT_DOWN_PCT = 20;
export const DEFAULT_TERM_YEARS = 30;

/** Most recent monthly rate in the table — used as the default "current" rate. */
function latestRate() {
  const keys = Object.keys(MONTHLY_30YR_RATES).sort();
  return MONTHLY_30YR_RATES[keys[keys.length - 1]] || DEFAULT_CURRENT_RATE;
}

/** Estimate the 30-yr fixed rate (%) for a given date from the PMMS table. */
export function historicalRate(dateStr) {
  if (!dateStr) return null;
  const d = new Date(dateStr);
  if (Number.isNaN(d.getTime())) return null;
  const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
  if (MONTHLY_30YR_RATES[key] != null) return MONTHLY_30YR_RATES[key];
  const year = d.getFullYear();
  if (MONTHLY_30YR_RATES[`${year}-01`] != null) {
    // Future month within a partially-known year — use the latest known that year.
    const known = Object.keys(MONTHLY_30YR_RATES)
      .filter((k) => k.startsWith(`${year}-`))
      .sort();
    return MONTHLY_30YR_RATES[known[known.length - 1]];
  }
  if (YEARLY_30YR_RATES[year] != null) return YEARLY_30YR_RATES[year];
  return latestRate();
}

export function currentRate() {
  return latestRate();
}

function parseDate(s) {
  if (!s) return null;
  const d = new Date(s);
  return Number.isNaN(d.getTime()) ? null : d;
}

function addMonths(date, n) {
  const d = new Date(date);
  d.setMonth(d.getMonth() + n);
  return d;
}

/** Whole months from `start` to `end` (floor), min 0. */
export function monthsBetween(start, end) {
  const a = parseDate(start);
  const b = parseDate(end);
  if (!a || !b || b < a) return 0;
  let months = (b.getFullYear() - a.getFullYear()) * 12 + (b.getMonth() - a.getMonth());
  if (b.getDate() < a.getDate()) months -= 1;
  return Math.max(0, months);
}

export function monthlyPayment(principal, annualRatePct, termMonths) {
  const p = Math.max(0, Number(principal) || 0);
  if (p <= 0) return 0;
  const n = Math.max(1, Number(termMonths) || 1);
  const r = (Number(annualRatePct) || 0) / 100 / 12;
  if (r === 0) return p / n;
  const f = Math.pow(1 + r, n);
  return (p * (r * f)) / (f - 1);
}

export function remainingBalance(principal, annualRatePct, termMonths, monthsElapsed) {
  const p = Math.max(0, Number(principal) || 0);
  const n = Math.max(1, Number(termMonths) || 1);
  const elapsed = Math.max(0, Math.min(n, Number(monthsElapsed) || 0));
  if (elapsed <= 0) return p;
  if (elapsed >= n) return 0;
  const pmt = monthlyPayment(p, annualRatePct, n);
  const r = (Number(annualRatePct) || 0) / 100 / 12;
  if (r === 0) return Math.max(0, p - pmt * elapsed);
  const f = Math.pow(1 + r, elapsed);
  return Math.max(0, p * f - pmt * ((f - 1) / r));
}

/**
 * Full comparison of the owner's existing mortgage vs. a buyer's new mortgage.
 * Both are aligned to the existing loan's original term end ("through <year>").
 */
export function computeMortgageComparison({
  askingPrice,
  lastSoldPrice,
  lastSoldDate,
  downPct = DEFAULT_DOWN_PCT,
  existingTermYears = DEFAULT_TERM_YEARS,
  currentRatePct,
  discountRatePct = DEFAULT_DISCOUNT_RATE,
  asOfDate = new Date(),
}) {
  const down = Math.min(100, Math.max(0, Number(downPct) || 0)) / 100;
  const termMonths = Math.round(existingTermYears * 12);
  const newRate = Number(currentRatePct) || currentRate();
  const discount = Number(discountRatePct) || DEFAULT_DISCOUNT_RATE;

  // --- Buyer's new mortgage (always computable if askingPrice exists) ---
  const purchasePrice = Math.max(0, Number(askingPrice) || 0);
  const buyerDownPayment = purchasePrice * down;
  const buyerLoanAmount = Math.max(0, purchasePrice - buyerDownPayment);

  // --- Owner's existing mortgage (only if prior sale data exists) ---
  const soldPrice = Math.max(0, Number(lastSoldPrice) || 0);
  const origination = parseDate(lastSoldDate);
  const existingRate = origination ? historicalRate(lastSoldDate) : null;
  const termEndDate = origination ? addMonths(origination, termMonths) : null;
  const remainingMonths = termEndDate ? monthsBetween(asOfDate, termEndDate) : 0;
  const monthsElapsed = Math.max(0, termMonths - remainingMonths);

  const existingPrincipal = soldPrice * (1 - down);
  const existingPayment = existingRate != null ? monthlyPayment(existingPrincipal, existingRate, termMonths) : 0;
  const currentBalance = existingRate != null
    ? remainingBalance(existingPrincipal, existingRate, termMonths, monthsElapsed)
    : 0;
  const existingMonthlyInterest = currentBalance * ((existingRate || 0) / 100 / 12);
  const existingRemainingInterest = Math.max(0, existingPayment * remainingMonths - currentBalance);

  // New loan aligned to the same term end ("through <year>"); fallback full term.
  const newTermMonths = remainingMonths > 0 ? remainingMonths : termMonths;
  const newPayment = monthlyPayment(buyerLoanAmount, newRate, newTermMonths);
  const newTotalInterest = Math.max(0, newPayment * newTermMonths - buyerLoanAmount);

  // Savings if the existing low-rate loan is assumable.
  const interestSavings = Math.max(0, newTotalInterest - existingRemainingInterest);
  const monthlySavings = Math.max(0, newPayment - existingPayment);

  // NPV of the monthly savings stream through the term end.
  const dr = discount / 100 / 12;
  let discountedSavings = 0;
  if (remainingMonths > 0) {
    discountedSavings = dr === 0
      ? monthlySavings * remainingMonths
      : monthlySavings * (1 - Math.pow(1 + dr, -remainingMonths)) / dr;
  }
  const impliedValueForOwner = purchasePrice > 0 ? purchasePrice + discountedSavings : 0;

  return {
    hasOwnerData: Boolean(origination && soldPrice > 0 && existingRate != null),
    existing: {
      purchasePrice: soldPrice,
      downPayment: soldPrice * down,
      principal: existingPrincipal,
      originationDate: lastSoldDate || null,
      termEndDate: termEndDate ? termEndDate.toISOString().slice(0, 10) : null,
      rate: existingRate,
      payment: existingPayment,
      currentBalance,
      principalPaid: Math.max(0, existingPrincipal - currentBalance),
      interestPaidSoFar: Math.max(0, existingPayment * monthsElapsed - (existingPrincipal - currentBalance)),
      totalInterestFullTerm: Math.max(0, existingPayment * termMonths - existingPrincipal),
      monthlyInterest: existingMonthlyInterest,
      remainingInterest: existingRemainingInterest,
      remainingMonths,
      monthsElapsed,
    },
    buyer: {
      purchasePrice,
      downPayment: buyerDownPayment,
      loanAmount: buyerLoanAmount,
      rate: newRate,
      termMonths: newTermMonths,
      payment: newPayment,
      totalInterest: newTotalInterest,
    },
    interestSavings,
    monthlySavings,
    discountedSavings,
    impliedValueForOwner,
    termEndYear: termEndDate ? termEndDate.getFullYear() : null,
  };
}