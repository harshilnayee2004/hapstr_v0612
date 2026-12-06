/**
 * Seller affordability & pricing calculator engine.
 * Reuses mortgage math from buyingCostCalc; adds income-threshold and
 * household-reach estimates from ACS-style income brackets.
 */
import { computeBuyingCost, formatCurrency } from '@/lib/buyingCostCalc';

export { formatCurrency };

export const DEFAULT_SELLER_INPUTS = {
  askingPrice: 0,
  downPaymentPct: 20,
  mortgageRate: 6.73,
  loanTermMonths: 360,
  propertyTaxRate: 1.1,
  homeInsurance: 0,
  hoa: 0,
  monthlyDebt: 0,
  housingIncomeRatio: 30,
};

export const PRICE_SIM_DELTAS = [-15, -10, -5, 0, 5, 10, 15];

/** Monthly housing payment for seller affordability (P&I + tax + insurance + HOA). */
export function computeSellerHousingPayment(inputs) {
  const cost = computeBuyingCost({
    homePrice: inputs.askingPrice,
    downPaymentPct: inputs.downPaymentPct,
    mortgageRate: inputs.mortgageRate,
    loanTermMonths: inputs.loanTermMonths,
    propertyTaxRate: inputs.propertyTaxRate,
    homeInsurance: inputs.homeInsurance,
    hoa: inputs.hoa,
    pmiRate: 0.5,
    closingCostPct: 0,
    maintenanceReservePct: 0,
    electricity: 0,
    water: 0,
    gas: 0,
    internet: 0,
    otherMonthly: 0,
    monthlyRent: 0,
    propertyManagementPct: 0,
  });

  const monthlyHousing =
    cost.monthlyPI + cost.monthlyTax + cost.monthlyInsurance + cost.monthlyHOA + cost.monthlyPMI;
  const monthlyDebt = Math.max(0, Number(inputs.monthlyDebt) || 0);
  const ratio = Math.min(100, Math.max(1, Number(inputs.housingIncomeRatio) || 30)) / 100;
  const requiredAnnualIncome =
    ratio > 0 ? ((monthlyHousing + monthlyDebt) * 12) / ratio : 0;

  return {
    ...cost,
    monthlyHousing,
    monthlyDebt,
    requiredAnnualIncome,
    housingIncomeRatio: ratio * 100,
  };
}

/**
 * Estimate share of households that can afford a given income threshold
 * from ACS-style cumulative brackets: [{ max: number|null, pct: number }, ...]
 * where max=null is the open-ended top bracket and pct is share of households
 * in that bracket (sums ~100).
 */
export function estimateHouseholdsAboveIncome(brackets, threshold, totalHouseholds) {
  const t = Math.max(0, Number(threshold) || 0);
  const total = Math.max(0, Number(totalHouseholds) || 0);
  let belowPct = 0;

  for (const bracket of brackets) {
    const pct = Math.max(0, Number(bracket.pct) || 0);
    const max = bracket.max == null ? Infinity : Number(bracket.max);
    const min = Number(bracket.min) || 0;

    if (t <= min) {
      break;
    }
    if (t >= max) {
      belowPct += pct;
      continue;
    }
    // Linear interpolate within the bracket the threshold falls into.
    const span = max - min;
    const frac = span > 0 ? (t - min) / span : 1;
    belowPct += pct * Math.min(1, Math.max(0, frac));
    break;
  }

  const abovePct = Math.min(100, Math.max(0, 100 - belowPct));
  const aboveCount = Math.round((abovePct / 100) * total);
  return { abovePct, aboveCount, belowPct: 100 - abovePct };
}

export function buildPriceSimulationRows(baseInputs, deltas = PRICE_SIM_DELTAS, market) {
  const base = Number(baseInputs.askingPrice) || 0;
  return deltas.map((delta) => {
    const askingPrice = Math.round(base * (1 + delta / 100));
    const result = computeSellerHousingPayment({ ...baseInputs, askingPrice });
    const reach = estimateHouseholdsAboveIncome(
      market.incomeBrackets,
      result.requiredAnnualIncome,
      market.totalHouseholds,
    );
    return {
      delta,
      askingPrice,
      monthlyHousing: result.monthlyHousing,
      requiredAnnualIncome: result.requiredAnnualIncome,
      abovePct: reach.abovePct,
      aboveCount: reach.aboveCount,
      isBase: delta === 0,
    };
  });
}

export function formatCompactCurrency(value) {
  const n = Number(value) || 0;
  if (n >= 1_000_000) return `$${(n / 1_000_000).toFixed(n % 1_000_000 === 0 ? 0 : 2)}M`;
  if (n >= 1_000) return `$${Math.round(n / 1_000)}K`;
  return formatCurrency(n);
}

export function formatPct(value, digits = 0) {
  const n = Number(value);
  if (!Number.isFinite(n)) return '—';
  return `${n.toFixed(digits)}%`;
}

/** Typical seller-side agent commission used for the FSBO savings pitch. */
export const DEFAULT_SELLER_COMMISSION_PCT = 2.5;

export function estimateSellerCommissionSavings(
  askingPrice,
  commissionPct = DEFAULT_SELLER_COMMISSION_PCT,
) {
  const price = Math.max(0, Number(askingPrice) || 0);
  const pct = Math.max(0, Number(commissionPct) || 0);
  const savings = Math.round(price * (pct / 100));
  return { commissionPct: pct, savings, askingPrice: price };
}
