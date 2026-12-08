/**
 * Compare-homes scoring: pure, transparent and based only on the fields a listing really has.
 * No invented neighbourhood text, no fixed scores. A missing field is "Not available", never a guess.
 *
 * Fact score (0-100), per home, relative to the homes the buyer selected:
 *   - Facts used: list price, price per sqft, bedrooms, bathrooms, living area, lot size, year built, HOA fee.
 *   - "Lower is better" facts (price, price per sqft, HOA): points = lowest value / this home's value x 100
 *     (HOA of $0 scores 100; any HOA is measured against the lowest HOA).
 *   - "Higher is better" facts (beds, baths, living area, lot): points = this home's value / highest value x 100.
 *   - Year built: 100 for the newest home, minus 1 point per year older (floor 0).
 *   - A fact counts only when at least 2 selected homes have it. The score is the average of the facts that
 *     count for that home, and is shown only when at least 3 facts count ("n of 8 facts").
 * It is not a valuation. It ignores condition, location and the buyer's own preferences.
 */

export const MIN_HOMES_TO_COMPARE = 2;
export const MIN_FACTS_FOR_SCORE = 3;

export const FACTS = [
  { key: 'price', label: 'List price', better: 'low', pro: 'Lowest list price', con: 'Highest list price', fmt: (v) => money(v) },
  { key: 'ppsf', label: 'Price per sqft', better: 'low', pro: 'Lowest price per sqft', con: 'Highest price per sqft', fmt: (v) => `${money(v)}/sqft` },
  { key: 'beds', label: 'Bedrooms', better: 'high', pro: 'Most bedrooms', con: 'Fewest bedrooms', fmt: (v) => String(v) },
  { key: 'baths', label: 'Bathrooms', better: 'high', pro: 'Most bathrooms', con: 'Fewest bathrooms', fmt: (v) => String(v) },
  { key: 'sqft', label: 'Living area', better: 'high', pro: 'Most living space', con: 'Least living space', fmt: (v) => `${Math.round(v).toLocaleString('en-US')} sqft` },
  { key: 'lot', label: 'Lot size', better: 'high', pro: 'Largest lot', con: 'Smallest lot', fmt: (v) => `${Math.round(v).toLocaleString('en-US')} sqft lot` },
  { key: 'year', label: 'Year built', better: 'year', pro: 'Newest build', con: 'Oldest build', fmt: (v) => String(v) },
  { key: 'hoa', label: 'HOA fee', better: 'low', pro: 'Lowest HOA fee', con: 'Highest HOA fee', fmt: (v) => (v === 0 ? 'No HOA' : `${money(v)}/mo`) },
];

function money(v) {
  return `$${Math.round(v).toLocaleString('en-US')}`;
}

/** A positive number from "$450,000", "2,400", 3, "0.3 acres"... or null. Zero is only allowed when allowZero. */
export function toPositive(value, { allowZero = false } = {}) {
  if (value == null || value === '') return null;
  const n = typeof value === 'number' ? value : Number(String(value).replace(/[^\d.]/g, ''));
  if (!Number.isFinite(n)) return null;
  if (n > 0) return n;
  return allowZero && n === 0 && /\d/.test(String(value)) ? 0 : null;
}

function lotSqftOf(showcase) {
  if (showcase?.lot_sqft) return toPositive(showcase.lot_sqft);
  const raw = String(showcase?.lot_size ?? '');
  const n = toPositive(raw);
  if (!n) return null;
  return /acre/i.test(raw) ? Math.round(n * 43560) : n;
}

/** The numeric facts of one listing; null when the listing does not have the field. */
export function homeFacts(showcase) {
  const price = toPositive(showcase?.price);
  const sqft = toPositive(showcase?.sqft);
  const year = toPositive(showcase?.year_built);
  return {
    price,
    ppsf: price && sqft ? Math.round(price / sqft) : null,
    beds: toPositive(showcase?.beds, { allowZero: true }),
    baths: toPositive(showcase?.baths),
    sqft,
    lot: lotSqftOf(showcase),
    year: year && year > 1700 && year < 2200 ? year : null,
    hoa: toPositive(showcase?.hoa_fee, { allowZero: true }),
  };
}

function pointsFor(fact, value, values) {
  const present = values.filter((v) => v != null);
  if (fact.better === 'year') return Math.max(0, 100 - (Math.max(...present) - value));
  if (fact.better === 'high') {
    const best = Math.max(...present);
    return best > 0 ? (value / best) * 100 : 100;
  }
  const best = Math.min(...present);
  if (value === best) return 100;
  return value > 0 ? (best / value) * 100 : 100;
}

/** Fact score for every home: [{ score: 0-100 | null, used, total, parts: [{ key, label, points }] }] */
export function computeFactScores(showcases) {
  const facts = showcases.map(homeFacts);
  const out = showcases.map(() => ({ score: null, used: 0, total: FACTS.length, parts: [] }));
  for (const fact of FACTS) {
    const values = facts.map((f) => f[fact.key]);
    if (values.filter((v) => v != null).length < MIN_HOMES_TO_COMPARE) continue;
    values.forEach((v, i) => {
      if (v == null) return;
      out[i].parts.push({ key: fact.key, label: fact.label, points: Math.round(pointsFor(fact, v, values)) });
    });
  }
  out.forEach((o) => {
    o.used = o.parts.length;
    if (o.used >= MIN_FACTS_FOR_SCORE) {
      o.score = Math.round(o.parts.reduce((s, p) => s + p.points, 0) / o.used);
    }
  });
  return out;
}

/**
 * Pros and trade-offs for each home from the facts alone. A pro is a fact where the home is strictly the best
 * of the selected homes; a trade-off is one where it is strictly the worst. Also lists the facts a home lacks.
 */
export function buildFactInsights(showcases) {
  const facts = showcases.map(homeFacts);
  return showcases.map((_, i) => {
    const pros = [];
    const tradeoffs = [];
    for (const fact of FACTS) {
      const values = facts.map((f) => f[fact.key]);
      const mine = values[i];
      const others = values.filter((v, j) => j !== i && v != null);
      if (mine == null || !others.length) continue;
      const betterThan = (a, b) => (fact.better === 'low' ? a < b : a > b);
      const isBest = others.every((o) => betterThan(mine, o));
      const isWorst = others.every((o) => betterThan(o, mine));
      const detail = `${fact.fmt(mine)}, others ${others.map(fact.fmt).join(' and ')}`;
      if (isBest) pros.push(`${fact.pro} (${detail})`);
      else if (isWorst) tradeoffs.push(`${fact.con} (${detail})`);
    }
    const missing = FACTS.filter((fact) => facts[i][fact.key] == null).map((fact) => fact.label);
    return { pros, tradeoffs, missing };
  });
}

/** Decision readiness: a plain checklist, 20 points per item. Nothing is guessed. */
export function computeReadiness(homes) {
  const facts = homes.map((h) => homeFacts(h.showcase));
  const core = ['price', 'beds', 'baths', 'sqft'];
  const missingCore = homes.flatMap((h, i) => core.filter((k) => facts[i][k] == null).map((k) => ({ home: i, key: k })));
  const unvisited = homes.filter((h) => !(Number(h.lead?.number_of_visits) > 0));
  const withoutNotes = homes.filter((h) => !(h.noteCount > 0));
  const concerns = homes.reduce((sum, h) => sum + (h.concernCount || 0), 0);
  const stageOk = homes.some((h) => ['Serious', 'Ready to Buy'].includes(h.lead?.purchase_readiness));

  const checklist = [
    { id: 'facts', label: 'Key facts on every home', done: missingCore.length === 0, detail: missingCore.length ? `${missingCore.length} missing (price, beds, baths or area)` : 'Price, beds, baths and area are listed' },
    { id: 'visited', label: 'Every home visited', done: unvisited.length === 0, detail: unvisited.length ? `${unvisited.length} of ${homes.length} with no visit recorded` : 'A visit is recorded for each home' },
    { id: 'notes', label: 'Notes on every home', done: withoutNotes.length === 0, detail: withoutNotes.length ? `${withoutNotes.length} of ${homes.length} with no notes yet` : 'Each home has notes or comments' },
    { id: 'concerns', label: 'No open concerns', done: concerns === 0, detail: concerns ? `${concerns} open concern${concerns === 1 ? '' : 's'} recorded` : 'No concerns recorded' },
    { id: 'stage', label: 'Buying stage is Serious or Ready', done: stageOk, detail: stageOk ? 'Recorded in your workspace' : 'Not recorded as Serious or Ready to Buy' },
  ];
  const doneCount = checklist.filter((c) => c.done).length;
  const percent = Math.round((doneCount / checklist.length) * 100);
  return { percent, doneCount, total: checklist.length, checklist, readyForOffer: percent >= 80 };
}

/** The Compare page gate: Generate offer needs at least 2 homes. */
export function offerGate(selectedCount) {
  const n = Number(selectedCount) || 0;
  const enabled = n >= MIN_HOMES_TO_COMPARE;
  return {
    enabled,
    hint: enabled ? '' : n === 1
      ? 'Select at least 2 homes to generate an offer. You have 1 selected.'
      : 'Select at least 2 homes to generate an offer.',
  };
}
