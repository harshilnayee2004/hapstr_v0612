import { test } from 'node:test';
import assert from 'node:assert/strict';
import { csvCell, csvFilename, toCsv } from './adminCsv.js';

test('csvCell quotes commas, quotes and newlines; doubles inner quotes', () => {
  assert.equal(csvCell('plain'), 'plain');
  assert.equal(csvCell('a,b'), '"a,b"');
  assert.equal(csvCell('say "hi"'), '"say ""hi"""');
  assert.equal(csvCell('line1\nline2'), '"line1\nline2"');
});

test('csvCell neutralises spreadsheet formulas but leaves real numbers alone', () => {
  assert.equal(csvCell('=SUM(A1:A2)'), "'=SUM(A1:A2)");
  assert.equal(csvCell('+1555'), "'+1555");
  assert.equal(csvCell('-2'), "'-2");
  assert.equal(csvCell('@cmd'), "'@cmd");
  assert.equal(csvCell(-5), '-5');
  assert.equal(csvCell(0), '0');
});

test('csvCell handles null, undefined, NaN, booleans and dates', () => {
  assert.equal(csvCell(null), '');
  assert.equal(csvCell(undefined), '');
  assert.equal(csvCell(NaN), '');
  assert.equal(csvCell(true), 'true');
  assert.equal(csvCell(new Date('2026-12-08T00:00:00Z')), '2026-12-08T00:00:00.000Z');
  assert.equal(csvCell(new Date('nope')), '');
});

test('toCsv writes a header, uses get() over key, and keeps row order', () => {
  const csv = toCsv(
    [{ key: 'name', label: 'Name' }, { label: 'Views', get: (r) => r.stats?.views }, { key: 'note', label: 'Note' }],
    [{ name: 'A, Inc', stats: { views: 3 }, note: null }, { name: '=x', stats: {}, note: 'ok' }],
  );
  assert.equal(csv, 'Name,Views,Note\r\n"A, Inc",3,\r\n\'=x,,ok');
});

test('toCsv with no rows still returns the header only', () => {
  assert.equal(toCsv([{ key: 'a', label: 'A' }], []), 'A');
});

test('csvFilename is a safe slug with a local date', () => {
  assert.equal(csvFilename('Users / Realtors!', new Date(2026, 11, 8)), 'hapstr-users-realtors-2026-12-08.csv');
  assert.equal(csvFilename('', new Date(2026, 0, 2)), 'hapstr-export-2026-01-02.csv');
});
