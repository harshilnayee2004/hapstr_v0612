import { test } from 'node:test';
import assert from 'node:assert/strict';
import { getPosthogGeoSnapshot } from './posthogGeoSnapshot.js';

test('snapshot regions and cities carry a country so a country click can filter them', () => {
  const geo = getPosthogGeoSnapshot(30);
  assert.ok(geo.regions.length > 0 && geo.cities.length > 0);
  assert.ok(geo.regions.every((r) => r.country), 'every region has a country');
  assert.ok(geo.cities.every((c) => c.country), 'every city has a country');
});

test('clicking Japan (the reported case) finds its regions and cities', () => {
  const geo = getPosthogGeoSnapshot(30);
  const japanLocations = geo.locations.filter((l) => l.country === 'Japan');
  assert.ok(japanLocations.length > 0, 'snapshot has Japan rows');
  const regions = geo.regions.filter((r) => r.country === 'Japan');
  const cities = geo.cities.filter((c) => c.country === 'Japan');
  assert.ok(regions.length > 0, 'Japan regions found');
  assert.ok(cities.length > 0, 'Japan cities found');
  assert.ok(cities.some((c) => /Tokyo|Osaka/.test(c.name)));
});

test('country rows still work without a country field', () => {
  const geo = getPosthogGeoSnapshot(30);
  assert.ok(geo.countries.some((c) => c.name === 'Japan'));
});
