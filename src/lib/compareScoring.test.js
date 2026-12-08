import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  buildFactInsights,
  computeFactScores,
  computeReadiness,
  homeFacts,
  offerGate,
  toPositive,
} from './compareScoring.js';

const A = { price: '$625,000', beds: 4, baths: 3, sqft: 2800, lot_sqft: 9500, year_built: 2012, hoa_fee: 85 };
const B = { price: '$540,000', beds: 3, baths: 2, sqft: 2400, year_built: 1998 };
const C = { price: '$580,000', beds: 4, baths: 2.5, sqft: 3100, lot_size: '0.3 acres', year_built: 2005, hoa_fee: 0 };

test('homeFacts reads real fields and leaves missing ones null', () => {
  const f = homeFacts(B);
  assert.equal(f.price, 540000);
  assert.equal(f.ppsf, 225);
  assert.equal(f.lot, null);
  assert.equal(f.hoa, null);
  assert.equal(homeFacts({}).price, null);
  assert.equal(homeFacts(null).beds, null);
});

test('zero is a real value for HOA and beds only', () => {
  assert.equal(homeFacts({ hoa_fee: 0 }).hoa, 0);
  assert.equal(homeFacts({ hoa_fee: '' }).hoa, null);
  assert.equal(homeFacts({ baths: 0 }).baths, null);
  assert.equal(toPositive('abc'), null);
  assert.equal(homeFacts({ lot_size: '0.5 acres' }).lot, 21780);
});

test('fact score: transparent formula, hand-checked for two homes', () => {
  const [a, b] = computeFactScores([A, B]);
  // Facts both homes have: price, ppsf, beds, baths, sqft, year (lot and HOA only on A).
  assert.equal(a.used, 6);
  assert.equal(b.used, 6);
  const pts = (home, key) => home.parts.find((p) => p.key === key).points;
  assert.equal(pts(a, 'price'), 86); // 540000 / 625000
  assert.equal(pts(b, 'price'), 100);
  assert.equal(pts(a, 'beds'), 100);
  assert.equal(pts(b, 'beds'), 75); // 3 / 4
  assert.equal(pts(a, 'year'), 100);
  assert.equal(pts(b, 'year'), 86); // 14 years older
  assert.equal(a.score, 98);
  assert.equal(b.score, 86);
});

test('fact score is never invented: too few shared facts gives null', () => {
  const [a, b] = computeFactScores([{ price: '$500,000' }, { price: '$450,000' }]);
  assert.equal(a.score, null);
  assert.equal(b.score, null);
  const [c] = computeFactScores([{}, {}]);
  assert.equal(c.score, null);
  assert.equal(c.used, 0);
});

test('a fact only one home has is not counted', () => {
  const scores = computeFactScores([A, B]);
  assert.ok(!scores[0].parts.some((p) => p.key === 'hoa' || p.key === 'lot'));
});

test('different homes get different scores, not a fixed number', () => {
  const scores = computeFactScores([A, B, C]).map((s) => s.score);
  assert.equal(new Set(scores).size, 3);
  scores.forEach((s) => assert.ok(s >= 0 && s <= 100));
});

test('insights are per home and based on facts', () => {
  const [a, b] = buildFactInsights([A, B]);
  assert.ok(a.pros.some((x) => x.startsWith('Most bedrooms')));
  assert.ok(a.tradeoffs.some((x) => x.startsWith('Highest list price')));
  assert.ok(b.pros.some((x) => x.startsWith('Lowest list price')));
  assert.notDeepEqual(a.pros, b.pros);
  assert.deepEqual(b.missing, ['Lot size', 'HOA fee']);
});

test('insights with no usable facts are empty, never generic filler', () => {
  const [x, y] = buildFactInsights([{}, {}]);
  assert.deepEqual(x.pros, []);
  assert.deepEqual(y.tradeoffs, []);
  assert.equal(x.missing.length, 8);
});

test('three homes: a pro needs to be best of all three', () => {
  const [a, , c] = buildFactInsights([A, B, C]);
  assert.ok(a.pros.some((x) => x.startsWith('Newest build')));
  assert.ok(!c.pros.some((x) => x.startsWith('Newest build')));
  assert.ok(c.pros.some((x) => x.startsWith('Most living space')));
});

test('readiness is a checklist that adds 20 points per done item', () => {
  const none = computeReadiness([{ showcase: {}, lead: null }, { showcase: {}, lead: null }]);
  assert.equal(none.percent, 20); // only "no open concerns" is true
  assert.equal(none.readyForOffer, false);
  const full = computeReadiness([
    { showcase: A, lead: { number_of_visits: 2, purchase_readiness: 'Serious' }, noteCount: 1, concernCount: 0 },
    { showcase: B, lead: { number_of_visits: 1 }, noteCount: 2, concernCount: 0 },
  ]);
  assert.equal(full.percent, 100);
  assert.equal(full.readyForOffer, true);
  const concern = computeReadiness([
    { showcase: A, lead: { number_of_visits: 2, purchase_readiness: 'Serious' }, noteCount: 1, concernCount: 2 },
    { showcase: B, lead: { number_of_visits: 1 }, noteCount: 2, concernCount: 0 },
  ]);
  assert.equal(concern.percent, 80);
  assert.equal(concern.checklist.find((c) => c.id === 'concerns').done, false);
});

test('Generate offer is gated on at least 2 selected homes', () => {
  assert.equal(offerGate(0).enabled, false);
  assert.equal(offerGate(1).enabled, false);
  assert.match(offerGate(1).hint, /at least 2 homes/i);
  assert.match(offerGate(0).hint, /at least 2 homes/i);
  assert.equal(offerGate(2).enabled, true);
  assert.equal(offerGate(3).enabled, true);
  assert.equal(offerGate(2).hint, '');
  assert.equal(offerGate(undefined).enabled, false);
});
