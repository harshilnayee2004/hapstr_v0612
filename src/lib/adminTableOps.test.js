import { test } from 'node:test';
import assert from 'node:assert/strict';
import { compareValues, filterRows, paginate, sortRows } from './adminTableOps.js';

const rows = [
  { id: 1, name: 'Zed Realty', owner: 'ana@x.test', views: 10, created: '2026-12-01T10:00:00Z' },
  { id: 2, name: 'alpha homes', owner: 'ben@x.test', views: 2, created: '2026-12-05T10:00:00Z' },
  { id: 3, name: 'Mid Co', owner: null, views: null, created: null },
  { id: 4, name: 'Beta', owner: 'ana@y.test', views: 100, created: '2026-11-20T10:00:00Z' },
];

test('filterRows: empty query returns the same rows; case-insensitive; falls back to all-words when the phrase is absent', () => {
  assert.equal(filterRows(rows, '  ', (r) => r.name), rows);
  assert.deepEqual(filterRows(rows, 'ANA', (r) => `${r.name} ${r.owner}`).map((r) => r.id), [1, 4]);
  assert.deepEqual(filterRows(rows, 'ana beta', (r) => `${r.name} ${r.owner}`).map((r) => r.id), [4]);
  assert.deepEqual(filterRows(rows, 'beta ana', (r) => `${r.name} ${r.owner}`).map((r) => r.id), [4]);
  assert.deepEqual(filterRows(rows, 'nothing', (r) => r.name), []);
});

test('filterRows: an exact phrase wins over loose word matches ("Realtor 2" is not every row containing a 2)', () => {
  const people = [{ t: 'Realtor 1 acct 266' }, { t: 'Realtor 2 acct 100' }, { t: 'Buyer 3 acct 200' }];
  assert.deepEqual(filterRows(people, 'realtor 2', (r) => r.t).map((r) => r.t), ['Realtor 2 acct 100']);
  assert.deepEqual(filterRows(people, 'realtor 266', (r) => r.t).map((r) => r.t), ['Realtor 1 acct 266']);
  assert.deepEqual(filterRows(people, 'nothing here', (r) => r.t), []);
});

test('filterRows: tolerates null search text', () => {
  assert.deepEqual(filterRows(rows, 'x', () => null), []);
});

test('sortRows: numbers numerically (10 after 2, not before), empty values last in both directions', () => {
  assert.deepEqual(sortRows(rows, 'views', 'asc').map((r) => r.id), [2, 1, 4, 3]);
  assert.deepEqual(sortRows(rows, 'views', 'desc').map((r) => r.id), [4, 1, 2, 3]);
});

test('sortRows: text ignores case; ISO dates sort in time order; stable on ties', () => {
  assert.deepEqual(sortRows(rows, 'name', 'asc').map((r) => r.id), [2, 4, 3, 1]);
  assert.deepEqual(sortRows(rows, 'created', 'desc').map((r) => r.id), [2, 1, 4, 3]);
  const ties = [{ id: 'a', k: 1 }, { id: 'b', k: 1 }, { id: 'c', k: 1 }];
  assert.deepEqual(sortRows(ties, 'k', 'desc').map((r) => r.id), ['a', 'b', 'c']);
});

test('sortRows: does not mutate the input and no key returns the input', () => {
  const copy = rows.map((r) => r.id);
  sortRows(rows, 'name', 'desc');
  assert.deepEqual(rows.map((r) => r.id), copy);
  assert.equal(sortRows(rows, null), rows);
});

test('sortRows: custom getValue', () => {
  const out = sortRows(rows, 'len', 'asc', (r) => r.name.length);
  assert.deepEqual(out.map((r) => r.id), [4, 3, 1, 2]);
});

test('compareValues: natural numeric order inside strings', () => {
  assert.ok(compareValues('Lane 2', 'Lane 10', 'asc') < 0);
  assert.equal(compareValues(null, undefined), 0);
});

test('paginate: clamps the page and reports the count', () => {
  const many = Array.from({ length: 21 }, (_, i) => i);
  assert.deepEqual(paginate(many, 0, 8), { page: 0, pageCount: 3, rows: many.slice(0, 8) });
  assert.deepEqual(paginate(many, 99, 8), { page: 2, pageCount: 3, rows: [16, 17, 18, 19, 20] });
  assert.deepEqual(paginate([], 5, 8), { page: 0, pageCount: 1, rows: [] });
  assert.equal(paginate(many, -3, 8).page, 0);
});
