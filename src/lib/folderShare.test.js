import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  buildFolderNotesText, folderDisplayTitle, sharedFolderPath, sharedFolderUrl, summarizeFolderRows,
} from './folderShare.js';

const rows = [
  { id: 'p1', image_url: 'https://x.test/1.jpg', media_type: 'image', created_date: '2026-12-06T10:00:00Z' },
  { id: 'p2', image_url: 'https://x.test/2.jpg', created_date: '2026-12-06T10:01:00Z' },
  { id: 'v1', image_url: 'https://x.test/v.mp4', media_type: 'video', created_date: '2026-12-06T10:02:00Z' },
  { id: 'n2', caption: 'Kitchen is small', created_date: '2026-12-06T10:05:00Z' },
  { id: 'n1', caption: 'Great light\nin the living room', created_date: '2026-12-06T10:03:00Z' },
  { id: 'e1', caption: '   ', created_date: '2026-12-06T10:06:00Z' },
];

test('shared folder link points to the read-only page and escapes the token', () => {
  assert.equal(sharedFolderPath('abc123'), '/shared-folder/abc123');
  assert.equal(sharedFolderPath('a/b'), '/shared-folder/a%2Fb');
  assert.equal(sharedFolderUrl('https://app.test/', 'abc123'), 'https://app.test/shared-folder/abc123');
  assert.equal(sharedFolderPath(''), null);
  assert.equal(sharedFolderUrl('https://app.test', null), null);
});

test('default placeholder title is hidden', () => {
  assert.equal(folderDisplayTitle('My private album'), '');
  assert.equal(folderDisplayTitle('  101 Oak St  '), '101 Oak St');
  assert.equal(folderDisplayTitle(undefined), '');
});

test('summary counts photos, videos and notes (oldest note first, blanks ignored)', () => {
  assert.deepEqual(summarizeFolderRows(rows), {
    photoCount: 2, videoCount: 1, notes: ['Great light\nin the living room', 'Kitchen is small'],
  });
  assert.deepEqual(summarizeFolderRows(null), { photoCount: 0, videoCount: 0, notes: [] });
});

test('notes text lists address, counts, notes and the link', () => {
  const text = buildFolderNotesText({ title: '101 Oak St', rows, url: 'https://app.test/shared-folder/abc' });
  assert.equal(text, [
    'Open house folder: 101 Oak St',
    '2 photos · 1 video · 2 notes',
    '',
    'Notes',
    '1. Great light in the living room',
    '2. Kitchen is small',
    '',
    'View the folder: https://app.test/shared-folder/abc',
  ].join('\n'));
});

test('notes text handles an empty folder and a placeholder title', () => {
  const text = buildFolderNotesText({ title: 'My private album', rows: [], url: 'https://app.test/shared-folder/abc' });
  assert.equal(text, [
    'Open house folder',
    '0 photos · 0 notes',
    '',
    'No written notes yet.',
    '',
    'View the folder: https://app.test/shared-folder/abc',
  ].join('\n'));
});

test('notes text caps very long note lists', () => {
  const many = Array.from({ length: 23 }, (_, i) => ({ id: `n${i}`, caption: `Note ${i + 1}`, created_date: `2026-12-06T10:${String(i).padStart(2, '0')}:00Z` }));
  const text = buildFolderNotesText({ title: 'X', rows: many });
  assert.match(text, /20\. Note 20/);
  assert.doesNotMatch(text, /21\. Note 21/);
  assert.match(text, /\+ 3 more in the folder/);
  assert.doesNotMatch(text, /View the folder/);
});
