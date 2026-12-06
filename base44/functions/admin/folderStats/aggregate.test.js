import { test } from 'node:test';
import assert from 'node:assert/strict';
import { buildFolderStats, parseLocation } from './aggregate.js';

const NOW = Date.UTC(2026, 10, 25, 12, 0, 0);
const at = (daysAgo) => new Date(NOW - daysAgo * 86400000).toISOString();

const albums = [
  { id: 'a1', title: 'Maple Ridge tour', created_date: at(0.5), tour_started_at: at(0.4) },
  { id: 'a2', title: 'Oak Ave', created_date: at(3) },
  { id: 'a3', created_date: at(20) },
  { id: 'a4', title: 'Old folder', created_date: at(60) },
];

test('counts folders by time window and active folders', () => {
  const photos = [
    { album_id: 'a1', created_date: at(0.3) },
    { album_id: 'a1', created_date: at(0.2), parent_note_id: 'n1' },
    { album_id: 'a2', created_date: at(2) },
  ];
  const messages = [{ album_id: 'a1', created_date: at(0.1) }];
  const stats = buildFolderStats(albums, photos, messages, NOW);

  assert.equal(stats.totals.folders, 4);
  assert.equal(stats.totals.created24h, 1);
  assert.equal(stats.totals.created7d, 2);
  assert.equal(stats.totals.created30d, 3);
  assert.equal(stats.totals.activeFolders, 2);
  assert.equal(stats.totals.activeRate, 50);
  assert.equal(stats.totals.toursStarted, 1);
});

test('replies to notes are not counted as photos', () => {
  const photos = [
    { album_id: 'a1', created_date: at(0.3) },
    { album_id: 'a1', created_date: at(0.2), parent_photo_id: 'p1' },
    { album_id: 'a1', created_date: at(0.2), parent_note_id: 'n1' },
  ];
  const stats = buildFolderStats(albums, photos, [], NOW);
  assert.equal(stats.totals.photos, 1);
  assert.equal(stats.totals.avgPhotosPerFolder, 0.3);
});

test('recent list is newest first and carries per-folder activity', () => {
  const photos = [{ album_id: 'a2', created_date: at(1) }];
  const stats = buildFolderStats(albums, photos, [], NOW);
  assert.equal(stats.recent[0].id, 'a1');
  assert.equal(stats.recent[0].title, 'Maple Ridge tour');
  assert.equal(stats.recent[0].tourStarted, true);
  const oak = stats.recent.find((r) => r.id === 'a2');
  assert.equal(oak.photoCount, 1);
  assert.equal(oak.lastActivityAt, at(1));
  assert.equal(stats.recent.find((r) => r.id === 'a3').title, 'Untitled folder');
});

test('recent rows include timeline timestamps for the detail view', () => {
  const photos = [{ album_id: 'a1', created_date: at(0.3) }];
  const messages = [{ album_id: 'a1', created_date: at(0.1) }];
  const stats = buildFolderStats(albums, photos, messages, NOW);
  const a1 = stats.recent.find((r) => r.id === 'a1');
  assert.equal(a1.tourStartedAt, at(0.4));
  assert.equal(a1.lastPhotoAt, at(0.3));
  assert.equal(a1.lastMessageAt, at(0.1));
  const a3 = stats.recent.find((r) => r.id === 'a3');
  assert.equal(a3.tourStartedAt, null);
  assert.equal(a3.lastPhotoAt, null);
  assert.equal(a3.lastMessageAt, null);
});

test('timestamps without a zone are UTC, so created and last activity match when nothing happened', () => {
  // Base44 style: no "Z". Previously Created was shown 5h30m off in IST.
  const naive = [{ id: 'n1', title: '128 Palm Ave, San Diego', created_date: '2026-11-18T07:04:00.123000' }];
  const stats = buildFolderStats(naive, [], [], NOW);
  const row = stats.recent[0];
  assert.equal(row.createdAt, '2026-11-18T07:04:00.123Z');
  assert.equal(row.lastActivityAt, row.createdAt);
});

test('naive tour and activity timestamps are read as UTC too', () => {
  const naive = [{ id: 'n2', created_date: '2026-11-18T07:00:00', tour_started_at: '2026-11-18T07:30:00' }];
  const photos = [{ album_id: 'n2', created_date: '2026-11-18T08:00:00' }];
  const stats = buildFolderStats(naive, photos, [], NOW);
  const row = stats.recent[0];
  assert.equal(row.tourStartedAt, '2026-11-18T07:30:00.000Z');
  assert.equal(row.lastPhotoAt, '2026-11-18T08:00:00.000Z');
  assert.equal(row.lastActivityAt, '2026-11-18T08:00:00.000Z');
});

test('daily series covers the last 14 days, oldest first', () => {
  const stats = buildFolderStats(albums, [], [], NOW);
  assert.equal(stats.daily.length, 14);
  assert.equal(stats.daily[13].folders, 1); // a1 created 0.5 days ago
  assert.equal(stats.daily.reduce((s, d) => s + d.folders, 0), 2); // a3/a4 fall outside 14 days
});

test('empty data returns zeros, not errors', () => {
  const stats = buildFolderStats([], [], [], NOW);
  assert.equal(stats.totals.folders, 0);
  assert.equal(stats.totals.withLocation, 0);
  assert.deepEqual(stats.folders, []);
  assert.deepEqual(stats.recent, []);
  assert.equal(stats.calendar.length, 84);
});

test('parseLocation reads the place after the last comma', () => {
  assert.equal(parseLocation('128 Palm Ave, San Diego'), 'San Diego');
  // Prefer city when last segment is state / state+ZIP.
  assert.equal(parseLocation('12 Main St, Austin, TX'), 'Austin');
  assert.equal(parseLocation('128 Palm Ave, San Diego, CA 92101'), 'San Diego');
  assert.equal(parseLocation('My private album'), null);
  assert.equal(parseLocation('Sample Home Open House'), null);
  assert.equal(parseLocation('null Open House'), null);
  assert.equal(parseLocation('ram'), null);
});

test('junk open-house titles never become place or account id seeds', () => {
  const albums = [
    { id: 'j1', title: 'Sample Home Open House', created_date: at(1) },
    { id: 'j2', title: 'null Open House', created_date: at(2) },
  ];
  const stats = buildFolderStats(albums, [], [], NOW, {
    locationByAlbumId: { j1: 'Sample Home Open House', j2: 'null Open House' },
  });
  assert.equal(stats.folders.find((f) => f.id === 'j1').location, null);
  assert.equal(stats.folders.find((f) => f.id === 'j2').location, null);
  assert.equal(stats.folders.find((f) => f.id === 'j1').accountId.startsWith('Unknown'), true);
  assert.equal(stats.folders.find((f) => f.id === 'j2').accountId.includes('null'), false);
});

test('folders list includes location and a 12-week calendar', () => {
  const albumsWithPlace = [
    { id: 'p1', title: '128 Palm Ave, San Diego', created_date: at(1) },
    { id: 'p2', title: '9 Oak St, San Diego', created_date: at(2) },
    { id: 'p3', title: 'My private album', created_date: at(3) },
  ];
  const stats = buildFolderStats(albumsWithPlace, [], [], NOW);
  assert.equal(stats.folders.length, 3);
  assert.equal(stats.folders.find((f) => f.id === 'p1').location, 'San Diego');
  assert.equal(stats.folders.find((f) => f.id === 'p3').location, null);
  assert.equal(stats.totals.withLocation, 2);
  const sd = stats.locations.find((l) => l.name === 'San Diego');
  assert.equal(sd.folders, 2);
  assert.equal(stats.calendar.length, 84);
});
