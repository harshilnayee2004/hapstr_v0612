import {
  formatCurrency,
  formatHoaFee,
  formatMonthlyPayment,
  parseListingPrice,
  resolveMonthlyPayment,
} from '@/lib/listingDetails';
import { getListingCardEntry, loadBuyerCardWallet } from '@/lib/buyerBusinessCardWallet';
import {
  FACTS,
  buildFactInsights,
  computeFactScores,
  computeReadiness,
  homeFacts,
} from '@/lib/compareScoring';

const STORAGE_PREFIX = 'hapstr-compare-homes-v1';

/** Shown for every value a listing does not have. Never replaced by a guess. */
export const NOT_AVAILABLE = 'Not available';
export function compareStorageKey(user) {
  return `${STORAGE_PREFIX}-${user?.id || user?.email || 'anonymous'}`;
}

export function loadCompareSlots(user) {
  try {
    const raw = localStorage.getItem(compareStorageKey(user));
    if (!raw) return { homeAId: null, homeBId: null, homeCId: null };
    const parsed = JSON.parse(raw);
    return {
      homeAId: parsed.homeAId || null,
      homeBId: parsed.homeBId || null,
      homeCId: parsed.homeCId || null,
    };
  } catch {
    return { homeAId: null, homeBId: null, homeCId: null };
  }
}

export function saveCompareSlots(user, slots) {
  try {
    localStorage.setItem(compareStorageKey(user), JSON.stringify(slots));
  } catch {
    // quota
  }
}

function parseList(value) {
  if (!value) return [];
  if (Array.isArray(value)) return value.filter(Boolean);
  return String(value)
    .split(/[,;•\n]/)
    .map((item) => item.trim())
    .filter(Boolean);
}

function formatLotSize(showcase) {
  if (showcase?.lot_size) return String(showcase.lot_size);
  if (showcase?.lot_sqft) return `${Number(showcase.lot_sqft).toLocaleString()} sqft lot`;
  return null;
}

function formatSqft(showcase) {
  const n = homeFacts(showcase).sqft;
  return n ? `${Math.round(n).toLocaleString('en-US')} sqft` : null;
}

function formatPricePerSqft(showcase) {
  const n = homeFacts(showcase).ppsf;
  return n ? formatCurrency(n) : null;
}

/** What the buyer actually looked at in the workspace (real counts), e.g. "Looked at 3 schools, 2 parks". */
function summarizeNeighborhood(lead) {
  const seen = lead?.amenities_viewed || {};
  const names = { schools: 'school', parks: 'park', grocery: 'grocery store', transport: 'transit stop', hospitals: 'hospital', restaurants: 'restaurant' };
  const parts = Object.entries(names)
    .filter(([key]) => Number(seen[key]) > 0)
    .map(([key, name]) => `${Number(seen[key])} ${name}${Number(seen[key]) === 1 ? '' : 's'}`);
  if (parts.length) return `Looked at ${parts.slice(0, 3).join(', ')}`;
  const priorities = parseList(lead?.ai_key_priorities);
  return priorities.length ? `Your priorities: ${priorities.slice(0, 3).join(', ')}` : null;
}

function summarizeCommute(lead) {
  const routes = lead?.route_plans || {};
  const entries = Object.entries(routes).filter(([, count]) => count > 0);
  if (!entries.length) return null;
  const top = entries.sort((a, b) => b[1] - a[1])[0];
  const labels = {
    to_work: 'Work commute explored',
    to_school: 'School route planned',
    to_hospital: 'Hospital access checked',
    to_grocery: 'Errand routes mapped',
    to_transport: 'Transit options reviewed',
  };
  return labels[top[0]] || 'Commute routes explored';
}

/**
 * One comparison row per detail, for any number of homes (2 or 3).
 *   values      - display value per home (NOT_AVAILABLE when the listing lacks it)
 *   bestIndexes - which homes win the row (lowest price/HOA/price per sqft, highest everything else)
 *   allMissing  - every home lacks the value
 *   allSame     - every home has the same value
 */
export function buildComparisonRows(...homes) {
  const list = homes.filter((h) => h !== undefined);
  const sc = list.map((h) => h?.showcase);
  const ld = list.map((h) => h?.lead);
  const facts = sc.map(homeFacts);
  const scores = computeFactScores(sc);

  const row = (label, raw, { highlightDiff = true, better = null, nums = null, note = null } = {}) => {
    const values = raw.map((v) => v ?? NOT_AVAILABLE);
    const present = raw.filter((v) => v != null);
    const differs = highlightDiff && present.length === raw.length && new Set(raw.map(String)).size > 1;
    let bestIndexes = [];
    if (better && nums) {
      const valid = nums.filter((n) => n != null);
      if (valid.length >= 2 && new Set(valid).size > 1) {
        const target = better === 'low' ? Math.min(...valid) : Math.max(...valid);
        bestIndexes = nums.map((n, i) => (n === target ? i : -1)).filter((i) => i >= 0);
      }
    }
    return {
      label,
      note,
      values,
      valueA: values[0],
      valueB: values[1],
      differs,
      bestIndexes,
      allMissing: present.length === 0,
      allSame: present.length === raw.length && raw.length > 1 && new Set(raw.map(String)).size === 1,
    };
  };

  const monthly = sc.map((s) => formatMonthlyPayment(resolveMonthlyPayment(s)));
  const scoreText = scores.map((s) => (s.score == null ? null : `${s.score}/100`));
  const usage = scores.map((s, i) => `${['A', 'B', 'C'][i]} ${s.used} of ${FACTS.length}`).join(' \u00b7 ');

  return [
    row('Fact score', scoreText, { better: 'high', nums: scores.map((s) => s.score), note: `From the facts in this table only. Facts used: ${usage}.` }),
    row('Price', sc.map((s) => s?.price), { better: 'low', nums: facts.map((f) => f.price) }),
    row('Price per sqft', sc.map(formatPricePerSqft), { better: 'low', nums: facts.map((f) => f.ppsf) }),
    row('Monthly payment (est.)', monthly.map((m) => (m ? m.replace(/^Est\.\s*/, '') : m)), { better: 'low', nums: monthly.map((m) => parseListingPrice(m)) }),
    row('Bedrooms', sc.map((s) => s?.beds ?? null), { better: 'high', nums: facts.map((f) => f.beds) }),
    row('Bathrooms', sc.map((s) => s?.baths ?? null), { better: 'high', nums: facts.map((f) => f.baths) }),
    row('Living area', sc.map(formatSqft), { better: 'high', nums: facts.map((f) => f.sqft) }),
    row('Lot size', sc.map(formatLotSize), { better: 'high', nums: facts.map((f) => f.lot) }),
    row('Year built', sc.map((s) => s?.year_built ?? null), { better: 'high', nums: facts.map((f) => f.year) }),
    row('HOA', sc.map((s) => formatHoaFee(s?.hoa_fee)), { better: 'low', nums: facts.map((f) => (f.hoa == null ? null : f.hoa + 0.01)) }),
    row('Neighbourhood research', ld.map(summarizeNeighborhood), { highlightDiff: false }),
    row('Commute', ld.map(summarizeCommute)),
  ];
}

function commentInsights(comments = [], limit = 4) {
  return comments
    .filter((c) => c.content?.trim())
    .map((c) => c.content.trim())
    .slice(0, limit);
}

function walletNotes(user, showcaseId) {
  const entry = getListingCardEntry(user, showcaseId, loadBuyerCardWallet(user));
  return entry?.notes?.trim() || '';
}

/** Insights that come from the buyer's own data (priorities, concerns, notes), added to the fact-based ones. */
function personalInsights(home, comments, user) {
  const { showcase, lead } = home;
  const pros = [];
  const tradeoffs = [];
  parseList(lead?.ai_key_priorities).slice(0, 2).forEach((item) => pros.push(`Your priority: ${item}`));
  parseList(lead?.ai_concerns).slice(0, 2).forEach((item) => tradeoffs.push(`Open concern: ${item}`));
  commentInsights(comments, 3).forEach((line) => {
    if (line.length >= 120) return;
    if (/but|however|concern|worry|unsure|trade/i.test(line)) tradeoffs.push(`Your note: \u201c${line}\u201d`);
    else if (pros.length < 3) pros.push(`Your note: \u201c${line}\u201d`);
  });
  const notes = walletNotes(user, showcase?.id);
  if (notes) {
    const first = notes.split(/[.!?]/).map((x) => x.trim()).find((x) => x.length > 8);
    if (first && first.length < 120) pros.push(`Your note: \u201c${first}\u201d`);
  }
  return { pros, tradeoffs, noteCount: commentInsights(comments, 100).length + (notes ? 1 : 0) };
}

function unansweredQuestions(homes, commentsList) {
  const questions = new Set();
  homes.forEach((home) => parseList(home?.lead?.ai_concerns).forEach((c) => questions.add(c)));
  commentsList.flat()
    .filter((c) => c.content?.includes('?'))
    .map((c) => c.content.trim())
    .slice(0, 3)
    .forEach((q) => questions.add(q));
  // Facts a listing lacks become real questions for the listing agent.
  const asks = {
    hoa: 'HOA fee', lot: 'lot size', year: 'year built', sqft: 'living area', baths: 'bathrooms', beds: 'bedrooms', price: 'list price',
  };
  homes.forEach((home, i) => {
    const f = homeFacts(home.showcase);
    const lacking = Object.keys(asks).filter((k) => f[k] == null).map((k) => asks[k]);
    if (lacking.length) questions.add(`Ask the listing agent for ${['Home A', 'Home B', 'Home C'][i]}: ${lacking.slice(0, 3).join(', ')}`);
  });
  return [...questions].slice(0, 5);
}

function suggestedActions(homes, readiness) {
  const actions = new Set();
  const concerns = homes.flatMap((h) => parseList(h?.lead?.ai_concerns));
  concerns.forEach((c) => {
    if (/hoa|fee/i.test(c)) actions.add('Request HOA fee breakdown and reserves');
    if (/school/i.test(c)) actions.add('Check school district assignment');
    if (/reno|repair|cost/i.test(c)) actions.add('Confirm renovation cost with contractor');
    if (/commute|traffic/i.test(c)) actions.add('Test commute during rush hour');
    if (/noise/i.test(c)) actions.add('Visit again at night');
  });
  readiness.checklist.filter((c) => !c.done).forEach((c) => {
    if (c.id === 'visited') actions.add('Visit the homes you have not seen yet');
    if (c.id === 'notes') actions.add('Add notes to each home you are considering');
    if (c.id === 'facts') actions.add('Ask your realtor for the missing home details');
  });
  if (readiness.readyForOffer) actions.add('Discuss offer strategy with your realtor');
  actions.add('Request the inspection report');
  return [...actions].slice(0, 5);
}

export function buildCompareInsights({ homeA, homeB, homeC = null, commentsA = [], commentsB = [], commentsC = [], user }) {
  if (!homeA?.showcase || !homeB?.showcase) {
    return null;
  }

  const homes = [homeA, homeB, homeC?.showcase ? homeC : null].filter(Boolean);
  const commentsList = [commentsA, commentsB, commentsC].slice(0, homes.length);
  const factInsights = buildFactInsights(homes.map((h) => h.showcase));
  const personal = homes.map((h, i) => personalInsights(h, commentsList[i], user));
  const readiness = computeReadiness(homes.map((h, i) => ({
    showcase: h.showcase,
    lead: h.lead,
    noteCount: personal[i].noteCount,
    concernCount: parseList(h.lead?.ai_concerns).length,
  })));

  const column = (i) => ({
    label: ['Home A', 'Home B', 'Home C'][i],
    title: homes[i].showcase.title,
    pros: [...factInsights[i].pros, ...personal[i].pros].slice(0, 5),
    tradeoffs: [...factInsights[i].tradeoffs, ...personal[i].tradeoffs].slice(0, 5),
    missing: factInsights[i].missing,
  });

  return {
    homeA: column(0),
    homeB: column(1),
    homeC: homes[2] ? column(2) : null,
    readiness: {
      ...readiness,
      questions: unansweredQuestions(homes, commentsList),
      actions: suggestedActions(homes, readiness),
    },
  };
}

export function entryByShowcaseId(entries, showcaseId) {
  return entries.find((e) => e.showcase?.id === showcaseId || e.lead?.showcase_id === showcaseId) || null;
}
