/**
 * Illustrative local-market + ACS-style income data for the Seller Calculator.
 * Replaced by live comps / Census ACS when backend wiring is available.
 */

export const CURRENT_MORTGAGE_RATE = 6.73;

/** Seeded PRNG so the same address always yields the same comps. */
function mulberry32(seed) {
  let t = seed >>> 0;
  return () => {
    t += 0x6d2b79f5;
    let r = Math.imul(t ^ (t >>> 15), 1 | t);
    r ^= r + Math.imul(r ^ (r >>> 7), 61 | r);
    return ((r ^ (r >>> 14)) >>> 0) / 4294967296;
  };
}

function hashString(str) {
  let h = 2166136261;
  for (let i = 0; i < str.length; i += 1) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

export const MARKET_PRESETS = [
  {
    id: 'sf-mission',
    label: 'Mission District, San Francisco, CA',
    city: 'San Francisco',
    state: 'CA',
    zip: '94110',
    avgSold: 1_285_000,
    medianSold: 1_210_000,
    avgDom: 28,
    propertyTaxRate: 1.18,
    totalHouseholds: 42_800,
    incomeBrackets: [
      { min: 0, max: 25000, pct: 8 },
      { min: 25000, max: 50000, pct: 10 },
      { min: 50000, max: 75000, pct: 11 },
      { min: 75000, max: 100000, pct: 12 },
      { min: 100000, max: 150000, pct: 18 },
      { min: 150000, max: 200000, pct: 14 },
      { min: 200000, max: 300000, pct: 15 },
      { min: 300000, max: null, pct: 12 },
    ],
  },
  {
    id: 'austin-travis',
    label: 'Travis Heights, Austin, TX',
    city: 'Austin',
    state: 'TX',
    zip: '78704',
    avgSold: 685_000,
    medianSold: 640_000,
    avgDom: 34,
    propertyTaxRate: 1.85,
    totalHouseholds: 38_200,
    incomeBrackets: [
      { min: 0, max: 25000, pct: 10 },
      { min: 25000, max: 50000, pct: 14 },
      { min: 50000, max: 75000, pct: 15 },
      { min: 75000, max: 100000, pct: 14 },
      { min: 100000, max: 150000, pct: 20 },
      { min: 150000, max: 200000, pct: 12 },
      { min: 200000, max: 300000, pct: 9 },
      { min: 300000, max: null, pct: 6 },
    ],
  },
  {
    id: 'seattle-ballard',
    label: 'Ballard, Seattle, WA',
    city: 'Seattle',
    state: 'WA',
    zip: '98107',
    avgSold: 925_000,
    medianSold: 875_000,
    avgDom: 22,
    propertyTaxRate: 0.92,
    totalHouseholds: 31_500,
    incomeBrackets: [
      { min: 0, max: 25000, pct: 7 },
      { min: 25000, max: 50000, pct: 9 },
      { min: 50000, max: 75000, pct: 11 },
      { min: 75000, max: 100000, pct: 12 },
      { min: 100000, max: 150000, pct: 21 },
      { min: 150000, max: 200000, pct: 16 },
      { min: 200000, max: 300000, pct: 14 },
      { min: 300000, max: null, pct: 10 },
    ],
  },
  {
    id: 'miami-coral',
    label: 'Coral Gables, Miami, FL',
    city: 'Miami',
    state: 'FL',
    zip: '33134',
    avgSold: 1_050_000,
    medianSold: 975_000,
    avgDom: 41,
    propertyTaxRate: 1.05,
    totalHouseholds: 27_900,
    incomeBrackets: [
      { min: 0, max: 25000, pct: 12 },
      { min: 25000, max: 50000, pct: 15 },
      { min: 50000, max: 75000, pct: 14 },
      { min: 75000, max: 100000, pct: 13 },
      { min: 100000, max: 150000, pct: 18 },
      { min: 150000, max: 200000, pct: 11 },
      { min: 200000, max: 300000, pct: 10 },
      { min: 300000, max: null, pct: 7 },
    ],
  },
  {
    id: 'denver-highland',
    label: 'Highland, Denver, CO',
    city: 'Denver',
    state: 'CO',
    zip: '80211',
    avgSold: 745_000,
    medianSold: 710_000,
    avgDom: 26,
    propertyTaxRate: 0.55,
    totalHouseholds: 29_400,
    incomeBrackets: [
      { min: 0, max: 25000, pct: 9 },
      { min: 25000, max: 50000, pct: 13 },
      { min: 50000, max: 75000, pct: 14 },
      { min: 75000, max: 100000, pct: 15 },
      { min: 100000, max: 150000, pct: 21 },
      { min: 150000, max: 200000, pct: 13 },
      { min: 200000, max: 300000, pct: 9 },
      { min: 300000, max: null, pct: 6 },
    ],
  },
  {
    id: 'chicago-lincoln',
    label: 'Lincoln Park, Chicago, IL',
    city: 'Chicago',
    state: 'IL',
    zip: '60614',
    avgSold: 780_000,
    medianSold: 725_000,
    avgDom: 31,
    propertyTaxRate: 2.05,
    totalHouseholds: 45_100,
    incomeBrackets: [
      { min: 0, max: 25000, pct: 11 },
      { min: 25000, max: 50000, pct: 12 },
      { min: 50000, max: 75000, pct: 13 },
      { min: 75000, max: 100000, pct: 13 },
      { min: 100000, max: 150000, pct: 19 },
      { min: 150000, max: 200000, pct: 13 },
      { min: 200000, max: 300000, pct: 11 },
      { min: 300000, max: null, pct: 8 },
    ],
  },
  {
    id: 'brooklyn-park',
    label: 'Park Slope, Brooklyn, NY',
    city: 'Brooklyn',
    state: 'NY',
    zip: '11215',
    avgSold: 1_650_000,
    medianSold: 1_520_000,
    avgDom: 45,
    propertyTaxRate: 0.88,
    totalHouseholds: 36_700,
    incomeBrackets: [
      { min: 0, max: 25000, pct: 7 },
      { min: 25000, max: 50000, pct: 8 },
      { min: 50000, max: 75000, pct: 9 },
      { min: 75000, max: 100000, pct: 10 },
      { min: 100000, max: 150000, pct: 17 },
      { min: 150000, max: 200000, pct: 15 },
      { min: 200000, max: 300000, pct: 18 },
      { min: 300000, max: null, pct: 16 },
    ],
  },
];

const STREET_NAMES = [
  'Oak', 'Maple', 'Cedar', 'Pine', 'Willow', 'Hillcrest', 'Sunset', 'River',
  'Park', 'Lake', 'Valley', 'Garden', 'Highland', 'Vista', 'Meadow',
];
const STREET_TYPES = ['St', 'Ave', 'Blvd', 'Dr', 'Way', 'Ct', 'Ln'];

/**
 * Resolve typed address text to the closest preset market (keyword match),
 * falling back to a deterministic pick from the hash of the address.
 */
export function resolveMarketFromAddress(address) {
  const q = String(address || '').trim().toLowerCase();
  if (!q) return null;

  const scored = MARKET_PRESETS.map((m) => {
    const hay = `${m.label} ${m.city} ${m.state} ${m.zip}`.toLowerCase();
    let score = 0;
    for (const token of q.split(/[\s,]+/).filter(Boolean)) {
      if (hay.includes(token)) score += token.length;
    }
    return { m, score };
  }).sort((a, b) => b.score - a.score);

  if (scored[0].score > 0) return scored[0].m;
  return MARKET_PRESETS[hashString(q) % MARKET_PRESETS.length];
}

/**
 * Generate illustrative comparable sales around a market's average sold price.
 */
export function generateComparables(market, { radiusMiles = 1, months = 6, address = '' } = {}) {
  const seed = hashString(`${market.id}|${radiusMiles}|${months}|${address}`);
  const rand = mulberry32(seed);
  const countBase = Math.round(8 + radiusMiles * 6 + months * 1.2);
  const count = Math.min(48, Math.max(6, countBase + Math.floor(rand() * 5) - 2));

  const comps = [];
  const now = new Date();
  for (let i = 0; i < count; i += 1) {
    const jitter = 0.78 + rand() * 0.44;
    const price = Math.round((market.avgSold * jitter) / 1000) * 1000;
    const daysAgo = Math.floor(rand() * months * 30) + 3;
    const soldDate = new Date(now);
    soldDate.setDate(soldDate.getDate() - daysAgo);
    const beds = 2 + Math.floor(rand() * 3);
    const baths = 1 + Math.floor(rand() * 3);
    const sqft = Math.round((1100 + rand() * 1600) / 50) * 50;
    const streetNum = 100 + Math.floor(rand() * 8900);
    const street = STREET_NAMES[Math.floor(rand() * STREET_NAMES.length)];
    const stType = STREET_TYPES[Math.floor(rand() * STREET_TYPES.length)];
    comps.push({
      id: `${market.id}-comp-${i}`,
      address: `${streetNum} ${street} ${stType}`,
      soldPrice: price,
      soldDate: soldDate.toISOString().slice(0, 10),
      beds,
      baths,
      sqft,
      dom: Math.round(8 + rand() * (market.avgDom * 1.8)),
      distanceMiles: Number((rand() * radiusMiles).toFixed(2)),
    });
  }

  comps.sort((a, b) => b.soldDate.localeCompare(a.soldDate));

  const prices = comps.map((c) => c.soldPrice).sort((a, b) => a - b);
  const avgSold = Math.round(prices.reduce((s, p) => s + p, 0) / prices.length);
  const mid = Math.floor(prices.length / 2);
  const medianSold =
    prices.length % 2 === 0
      ? Math.round((prices[mid - 1] + prices[mid]) / 2)
      : prices[mid];
  const avgDom = Math.round(comps.reduce((s, c) => s + c.dom, 0) / comps.length);

  return {
    comps,
    summary: {
      count: comps.length,
      avgSold,
      medianSold,
      avgDom,
      radiusMiles,
      months,
      mortgageRate: CURRENT_MORTGAGE_RATE,
      periodLabel: `Last ${months} months`,
    },
  };
}

export function bracketLabel(bracket) {
  if (bracket.max == null) {
    return `$${Math.round(bracket.min / 1000)}K+`;
  }
  if (bracket.min === 0) {
    return `Under $${Math.round(bracket.max / 1000)}K`;
  }
  return `$${Math.round(bracket.min / 1000)}K–$${Math.round(bracket.max / 1000)}K`;
}
