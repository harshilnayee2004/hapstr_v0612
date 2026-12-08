import { test } from 'node:test';
import assert from 'node:assert/strict';
import { filterAndSortListings, matchesListingQuery } from './realtorListingFilters.js';

const A = { id: 'a', title: 'Maple Cottage', address: '12 Maple St, Austin, TX 78701', created_date: '2026-11-01T00:00:00Z', view_count: 5, lat: 30.2, lng: -97.7 };
const B = { id: 'b', title: 'Zephyr Loft', address: '9 Lake Rd, Dallas, TX 75001', created_date: '2026-12-01T00:00:00Z', view_count: 90 };
const C = { id: 'c', title: 'Birch House', address: '3 Birch Ln, Austin, TX 78702', created_date: '2026-10-01T00:00:00Z', view_count: 0, lat: '0', lng: '0' };
const all = [A, B, C];

test('every typed word must match (title, address, zip)', () => {
  assert.deepEqual(filterAndSortListings(all, { query: 'austin' }).map((x) => x.id), ['a', 'c']);
  assert.deepEqual(filterAndSortListings(all, { query: 'austin 78702' }).map((x) => x.id), ['c']);
  assert.deepEqual(filterAndSortListings(all, { query: '  MAPLE  ' }).map((x) => x.id), ['a']);
  assert.equal(matchesListingQuery(A, ''), true);
  assert.equal(matchesListingQuery(A, 'nope'), false);
});

test('sorts: newest default, oldest, most views, A to Z', () => {
  assert.deepEqual(filterAndSortListings(all).map((x) => x.id), ['b', 'a', 'c']);
  assert.deepEqual(filterAndSortListings(all, { sort: 'oldest' }).map((x) => x.id), ['c', 'a', 'b']);
  assert.deepEqual(filterAndSortListings(all, { sort: 'views' }).map((x) => x.id), ['b', 'a', 'c']);
  assert.deepEqual(filterAndSortListings(all, { sort: 'title' }).map((x) => x.id), ['c', 'a', 'b']);
});

test('filters by open house state and missing map pin', () => {
  const oh = { a: { status: 'active' }, c: { status: 'ended' } };
  assert.deepEqual(filterAndSortListings(all, { filter: 'live', openHouseByShowcase: oh }).map((x) => x.id), ['a']);
  assert.deepEqual(filterAndSortListings(all, { filter: 'no-open-house', openHouseByShowcase: oh }).map((x) => x.id), ['b']);
  assert.deepEqual(filterAndSortListings(all, { filter: 'needs-pin' }).map((x) => x.id), ['b', 'c']);
});

test('does not mutate the input and tolerates bad input', () => {
  const copy = [...all];
  filterAndSortListings(all, { sort: 'title' });
  assert.deepEqual(all, copy);
  assert.deepEqual(filterAndSortListings(null), []);
  assert.deepEqual(filterAndSortListings([{ id: 'x' }], { sort: 'views' }).map((x) => x.id), ['x']);
});
