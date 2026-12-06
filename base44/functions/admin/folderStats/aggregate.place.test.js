import { test } from 'node:test';
import assert from 'node:assert/strict';
import { buildFolderStats } from './aggregate.js';

test('folder rows expose city place or null (UI shows —), owner, and listing count', () => {
  const albums = [
    {
      id: 'f1',
      title: 'Tour folder',
      created_date: '2026-11-18T12:00:00Z',
      owner_email: 'buyer@example.com',
      open_house_id: 'oh1',
    },
    {
      id: 'f2',
      title: 'No place folder',
      created_date: '2026-11-18T13:00:00Z',
      owner_name: 'Guest',
    },
  ];
  const stats = buildFolderStats(
    albums,
    [],
    [],
    Date.parse('2026-11-20T00:00:00Z'),
    {
      locationByAlbumId: { f1: 'San Diego' },
      geoByAlbumId: { f1: { city: 'San Diego', state: 'CA', country: 'United States' } },
    },
  );
  const withCity = stats.folders.find((f) => f.id === 'f1');
  const without = stats.folders.find((f) => f.id === 'f2');
  assert.equal(withCity.location, 'San Diego');
  assert.equal(withCity.owner, 'buyer@example.com');
  assert.equal(withCity.listingCount, 1);
  assert.equal(without.location, null);
  assert.equal(without.owner, 'Guest');
  assert.equal(without.listingCount, 0);
});
