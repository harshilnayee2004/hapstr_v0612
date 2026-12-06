import {
  formatCurrency,
  formatHoaFee,
  formatMonthlyPayment,
  parseListingPrice,
  resolveMonthlyPayment,
} from '@/lib/listingDetails';
import { getListingCardEntry, loadBuyerCardWallet } from '@/lib/buyerBusinessCardWallet';

const STORAGE_PREFIX = 'hapstr-compare-homes-v1';
const AI_HIGHLIGHTS = ['Good school district', 'Walkable area', 'Strong resale market', 'Nearby transit'];

const READINESS_SCORE = {
  'Ready to Buy': 92,
  Serious: 78,
  Evaluating: 58,
  Browsing: 35,
};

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

function estimateWalkScore(lead) {
  const parks = lead?.amenities_viewed?.parks || 0;
  const transport = lead?.amenities_viewed?.transport || 0;
  const grocery = lead?.amenities_viewed?.grocery || 0;
  if (!parks && !transport && !grocery) return null;
  return Math.min(99, 42 + parks * 6 + transport * 8 + grocery * 3);
}

function estimateSchoolRating(lead) {
  const schools = lead?.amenities_viewed?.schools || 0;
  if (!schools) return null;
  return Math.min(10, 6 + schools * 0.4).toFixed(1);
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

function neighborhoodHighlights(showcase, lead) {
  const highlights = [...AI_HIGHLIGHTS];
  const priorities = parseList(lead?.ai_key_priorities);
  priorities.forEach((item) => {
    if (!highlights.some((h) => h.toLowerCase().includes(item.toLowerCase().slice(0, 12)))) {
      highlights.push(item);
    }
  });
  return highlights.slice(0, 4).join(' · ') || null;
}

function aiMatchScore(lead, showcase) {
  if (lead?.buyer_intent_score) return lead.buyer_intent_score;
  const visits = lead?.number_of_visits || 1;
  const engagement = Object.values(lead?.room_engagement || {}).reduce((sum, v) => sum + v, 0);
  const base = 55 + Math.min(visits * 4, 20) + Math.min(Math.floor(engagement / 50), 15);
  if (showcase?.beds >= 3) return Math.min(98, base + 5);
  return Math.min(95, base);
}

function toNumber(value) {
  if (value == null || value === '') return null;
  const n = Number(String(value).replace(/[^\d.]/g, ''));
  return Number.isFinite(n) && n > 0 ? n : null;
}

function lotSqft(showcase) {
  if (showcase?.lot_sqft) return toNumber(showcase.lot_sqft);
  const raw = String(showcase?.lot_size || '');
  const n = toNumber(raw);
  if (!n) return null;
  return /acre/i.test(raw) ? Math.round(n * 43560) : n;
}

/**
 * One comparison row per detail, for any number of homes (2 or 3).
 * Keeps the old valueA / valueB fields and adds:
 *   values   - display value per home ('—' when missing)
 *   bestIndexes - which homes win the row (lowest price/HOA/payment, highest everything else)
 *   allMissing  - every home shows '—'
 *   allSame     - every home has the same value
 */
export function buildComparisonRows(...homes) {
  const list = homes.filter((h) => h !== undefined);
  const sc = list.map((h) => h?.showcase);
  const ld = list.map((h) => h?.lead);

  const row = (label, raw, { highlightDiff = true, better = null, nums = null } = {}) => {
    const values = raw.map((v) => v ?? '—');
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
  const walk = ld.map(estimateWalkScore);
  const school = ld.map(estimateSchoolRating);

  return [
    row('Price', sc.map((s) => s?.price), { better: 'low', nums: sc.map((s) => parseListingPrice(s?.price)) }),
    row('Monthly payment', monthly, { better: 'low', nums: monthly.map((m) => parseListingPrice(m)) }),
    row('Bedrooms', sc.map((s) => s?.beds), { better: 'high', nums: sc.map((s) => toNumber(s?.beds)) }),
    row('Bathrooms', sc.map((s) => s?.baths), { better: 'high', nums: sc.map((s) => toNumber(s?.baths)) }),
    row('Lot size', sc.map(formatLotSize), { better: 'high', nums: sc.map(lotSqft) }),
    row('Year built', sc.map((s) => s?.year_built), { better: 'high', nums: sc.map((s) => toNumber(s?.year_built)) }),
    row('HOA', sc.map((s) => formatHoaFee(s?.hoa_fee)), { better: 'low', nums: sc.map((s) => (s?.hoa_fee == null || s?.hoa_fee === '' ? null : (parseListingPrice(s.hoa_fee) ?? 0.01))) }),
    row('Walk Score', walk, { better: 'high', nums: walk }),
    row('School rating', school, { better: 'high', nums: school.map(toNumber) }),
    row('Commute', ld.map(summarizeCommute)),
    row('Neighborhood highlights', sc.map((s, i) => neighborhoodHighlights(s, ld[i])), { highlightDiff: false }),
    row('AI Match Score', sc.map((s, i) => aiMatchScore(ld[i], s)), { better: 'high', nums: sc.map((s, i) => aiMatchScore(ld[i], s)) }),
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

function buildPros(home, other, comments, user) {
  const { showcase, lead } = home;
  const pros = new Set();

  parseList(lead?.ai_key_priorities).forEach((item) => pros.add(item));

  const priceA = parseListingPrice(showcase?.price);
  const priceB = parseListingPrice(other?.showcase?.price);
  if (priceA && priceB && priceA < priceB) {
    pros.add(`Lower list price saves about ${formatCurrency(priceB - priceA)}`);
  }

  if ((showcase?.beds || 0) > (other?.showcase?.beds || 0)) {
    pros.add(`More bedrooms (${showcase.beds} vs ${other?.showcase?.beds ?? '—'})`);
  }
  if ((showcase?.sqft || 0) > (other?.showcase?.sqft || 0)) {
    pros.add(`Larger living space (${Number(showcase.sqft).toLocaleString()} sqft)`);
  }

  const hoaA = parseListingPrice(showcase?.hoa_fee);
  const hoaB = parseListingPrice(other?.showcase?.hoa_fee);
  if (hoaA && hoaB && hoaA < hoaB) pros.add('Lower monthly HOA fees');

  const walkA = estimateWalkScore(lead);
  const walkB = estimateWalkScore(other?.lead);
  if (walkA && walkB && walkA > walkB) pros.add(`Stronger walkability signal (Walk Score ${walkA})`);

  commentInsights(comments, 2).forEach((line) => {
    if (line.length < 120) pros.add(line);
  });

  const notes = walletNotes(user, showcase?.id);
  if (notes) {
    notes.split(/[.!?]/).map((s) => s.trim()).filter((s) => s.length > 8).slice(0, 1)
      .forEach((s) => pros.add(s));
  }

  if (!pros.size) {
    pros.add('Fits your saved search and workspace activity');
    pros.add('Enough engagement to keep on the short list');
  }

  return [...pros].slice(0, 5);
}

function buildTradeoffs(chosen, other, comments) {
  const items = new Set();
  const { showcase, lead } = chosen;
  const otherShowcase = other?.showcase;
  const otherLead = other?.lead;

  parseList(lead?.ai_concerns).forEach((item) => items.add(item));

  const priceA = parseListingPrice(showcase?.price);
  const priceB = parseListingPrice(otherShowcase?.price);
  if (priceA && priceB && priceA > priceB) {
    items.add(`Higher price than the other option (${formatCurrency(priceA - priceB)} more)`);
  }

  if ((otherShowcase?.beds || 0) > (showcase?.beds || 0)) {
    items.add(`Fewer bedrooms than the other home`);
  }
  if ((otherShowcase?.sqft || 0) > (showcase?.sqft || 0)) {
    items.add(`Less interior space than the alternative`);
  }

  const walkOther = estimateWalkScore(otherLead);
  const walkChosen = estimateWalkScore(lead);
  if (walkOther && walkChosen && walkOther > walkChosen) {
    items.add('The other home scored better on walkability in your workspace');
  }

  const schoolOther = estimateSchoolRating(otherLead);
  const schoolChosen = estimateSchoolRating(lead);
  if (schoolOther && schoolChosen && Number(schoolOther) > Number(schoolChosen)) {
    items.add('School district research favored the other property');
  }

  commentInsights(comments, 3)
    .filter((line) => /but|however|concern|worry|unsure|trade/i.test(line))
    .forEach((line) => items.add(line));

  if (!items.size) {
    items.add('Some features your family liked in the other home');
    items.add('Open questions that still need a final walkthrough');
  }

  return [...items].slice(0, 4);
}

function unansweredQuestions(homeA, homeB, commentsA, commentsB) {
  const questions = new Set();

  [homeA, homeB].forEach((home) => {
    parseList(home?.lead?.ai_concerns).forEach((c) => questions.add(c));
  });

  [...commentsA, ...commentsB]
    .filter((c) => c.content?.includes('?'))
    .map((c) => c.content.trim())
    .slice(0, 3)
    .forEach((q) => questions.add(q));

  if (!questions.size) {
    questions.add('Visit again at a different time of day');
    questions.add('Confirm renovation or repair costs');
    questions.add('Review school district boundaries');
    questions.add('Request inspection report');
  }

  return [...questions].slice(0, 5);
}

function suggestedActions(homeA, homeB, readiness) {
  const actions = new Set();
  const concerns = [
    ...parseList(homeA?.lead?.ai_concerns),
    ...parseList(homeB?.lead?.ai_concerns),
  ];

  concerns.forEach((c) => {
    if (/hoa|fee/i.test(c)) actions.add('Request HOA fee breakdown and reserves');
    if (/school/i.test(c)) actions.add('Check school district assignment');
    if (/reno|repair|cost/i.test(c)) actions.add('Confirm renovation cost with contractor');
    if (/commute|traffic/i.test(c)) actions.add('Test commute during rush hour');
    if (/noise/i.test(c)) actions.add('Visit again at night');
  });

  if (readiness < 70) {
    actions.add('Schedule a second visit with your partner or family');
    actions.add('Share comparison notes with your realtor');
  }
  if (readiness >= 70) {
    actions.add('Discuss offer strategy with your realtor');
    actions.add('Line up financing pre-approval if needed');
  }

  actions.add('Request inspection report');
  return [...actions].slice(0, 5);
}

export function buildCompareInsights({ homeA, homeB, homeC = null, commentsA = [], commentsB = [], commentsC = [], user }) {
  if (!homeA?.showcase || !homeB?.showcase) {
    return null;
  }

  const scoreA = aiMatchScore(homeA.lead, homeA.showcase);
  const scoreB = aiMatchScore(homeB.lead, homeB.showcase);
  const readinessBase = Math.round((scoreA + scoreB) / 2);
  const readinessLead = READINESS_SCORE[homeA.lead?.purchase_readiness]
    || READINESS_SCORE[homeB.lead?.purchase_readiness]
    || readinessBase;
  const commentBonus = Math.min(10, (commentsA.length + commentsB.length) * 2);
  const concernPenalty = parseList(homeA.lead?.ai_concerns).length
    + parseList(homeB.lead?.ai_concerns).length;
  const readiness = Math.max(25, Math.min(95, Math.round((readinessLead + readinessBase) / 2 + commentBonus - concernPenalty * 3)));

  const questions = unansweredQuestions(homeA, homeB, commentsA, commentsB);
  const actions = suggestedActions(homeA, homeB, readiness);

  return {
    homeA: {
      label: 'Home A',
      title: homeA.showcase.title,
      pros: buildPros(homeA, homeB, commentsA, user),
      tradeoffs: buildTradeoffs(homeA, homeB, commentsA),
    },
    homeB: {
      label: 'Home B',
      title: homeB.showcase.title,
      pros: buildPros(homeB, homeA, commentsB, user),
      tradeoffs: buildTradeoffs(homeB, homeA, commentsB),
    },
    // Home C (optional): pros / trade-offs are measured against Home A. Readiness stays A + B.
    homeC: homeC?.showcase
      ? {
        label: 'Home C',
        title: homeC.showcase.title,
        pros: buildPros(homeC, homeA, commentsC, user),
        tradeoffs: buildTradeoffs(homeC, homeA, commentsC),
      }
      : null,
    readiness: {
      percent: readiness,
      questions,
      actions,
      readyForOffer: readiness >= 75 && questions.length <= 3,
    },
  };
}

export function entryByShowcaseId(entries, showcaseId) {
  return entries.find((e) => e.showcase?.id === showcaseId || e.lead?.showcase_id === showcaseId) || null;
}
