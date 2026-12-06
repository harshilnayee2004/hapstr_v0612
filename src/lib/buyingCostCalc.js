export const LOAN_TERMS = [
  { id: '30', label: '30 years', months: 360 },
  { id: '20', label: '20 years', months: 240 },
  { id: '15', label: '15 years', months: 180 },
];

export const DOWN_PAYMENT_PRESETS = [5, 10, 20, 30];

export const DEFAULT_INPUTS = {
  homePrice: 1000000,
  downPaymentPct: 20,
  mortgageRate: 6.9,
  loanTermMonths: 360,
  propertyTaxRate: 1.1,
  homeInsurance: 330,
  hoa: 0,
  pmiRate: 0.5,
  // One-time at purchase
  closingCostPct: 2.5,
  // Recurring reserves & utilities
  maintenanceReservePct: 1,
  electricity: 0,
  water: 0,
  gas: 0,
  internet: 0,
  otherMonthly: 0,
  monthlyRent: 0,
  propertyManagementPct: 0,
};

/**
 * Pure monthly + one-time cost-of-ownership engine.
 */
export function computeBuyingCost(inputs) {
  const homePrice = Math.max(0, Number(inputs.homePrice) || 0);
  const downPct = Math.min(100, Math.max(0, Number(inputs.downPaymentPct) || 0));
  const downPayment = homePrice * (downPct / 100);
  const loanAmount = Math.max(0, homePrice - downPayment);

  const annualRate = Math.max(0, Number(inputs.mortgageRate) || 0);
  const r = annualRate / 100 / 12;
  const n = Number(inputs.loanTermMonths) || 360;

  let monthlyPI;
  if (loanAmount <= 0) {
    monthlyPI = 0;
  } else if (r === 0) {
    monthlyPI = loanAmount / n;
  } else {
    const factor = Math.pow(1 + r, n);
    monthlyPI = (loanAmount * (r * factor)) / (factor - 1);
  }

  const monthlyTax = (homePrice * (Number(inputs.propertyTaxRate) || 0) / 100) / 12;
  const monthlyInsurance = Math.max(0, Number(inputs.homeInsurance) || 0);
  const monthlyHOA = Math.max(0, Number(inputs.hoa) || 0);
  const pmiRatePct = downPct >= 20 ? 0 : (Number(inputs.pmiRate) || 0);
  const monthlyPMI = (loanAmount * (pmiRatePct / 100)) / 12;

  // Maintenance reserve — annual % of home price, contributed monthly.
  const annualMaintenance = homePrice * (Number(inputs.maintenanceReservePct) || 0) / 100;
  const monthlyMaintenance = annualMaintenance / 12;

  const electricity = Math.max(0, Number(inputs.electricity) || 0);
  const water = Math.max(0, Number(inputs.water) || 0);
  const gas = Math.max(0, Number(inputs.gas) || 0);
  const internet = Math.max(0, Number(inputs.internet) || 0);
  const otherMonthly = Math.max(0, Number(inputs.otherMonthly) || 0);
  const utilitiesTotal = electricity + water + gas + internet + otherMonthly;

  const monthlyRent = Math.max(0, Number(inputs.monthlyRent) || 0);
  const propertyManagementPct = Math.min(100, Math.max(0, Number(inputs.propertyManagementPct) || 0));
  const monthlyPropertyManagement = (monthlyRent * propertyManagementPct) / 100;

  const monthlyTotal =
    monthlyPI + monthlyTax + monthlyInsurance + monthlyHOA + monthlyPMI + monthlyMaintenance + utilitiesTotal + monthlyPropertyManagement;

  // One-time costs at purchase
  const closingCosts = homePrice * (Number(inputs.closingCostPct) || 0) / 100;
  const cashToClose = downPayment + closingCosts;

  return {
    downPayment,
    loanAmount,
    closingCosts,
    cashToClose,
    monthlyPI,
    monthlyTax,
    monthlyInsurance,
    monthlyHOA,
    monthlyPMI,
    pmiRate: pmiRatePct,
    monthlyMaintenance,
    annualMaintenance,
    utilities: { electricity, water, gas, internet, other: otherMonthly },
    utilitiesTotal,
    monthlyPropertyManagement,
    monthlyTotal,
  };
}

export function formatCurrency(value, { maximumFractionDigits = 0 } = {}) {
  const n = Number.isFinite(Number(value)) ? Number(value) : 0;
  return n.toLocaleString('en-US', {
    style: 'currency',
    currency: 'USD',
    maximumFractionDigits,
  });
}

/**
 * Estimate realistic monthly home insurance from the home price.
 * Zillow/real-world US home insurance runs ~0.35–0.45% of home value per year.
 * Defaults to 0.4%/yr to align with major listing sites.
 */
export function estimateMonthlyInsurance(homePrice, annualRatePct = 0.4) {
  const price = Math.max(0, Number(homePrice) || 0);
  if (price <= 0) return 0;
  return Math.round((price * (annualRatePct / 100)) / 12);
}

/** Parse a listing price string like "$1,250,000" into a number (or null). */
export function parseListingPrice(price) {
  if (typeof price === 'number') return price > 0 ? price : null;
  if (!price) return null;
  const digits = String(price).replace(/[^0-9.]/g, '');
  const n = parseFloat(digits);
  return Number.isFinite(n) && n > 0 ? n : null;
}