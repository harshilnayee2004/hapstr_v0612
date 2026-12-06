import assert from 'node:assert/strict';
import test from 'node:test';
import {
  describeEvent,
  formatEventTime,
  formatFileSize,
  formatPages,
  groupActivity,
  guessCategory,
  initials,
  validateFiles,
} from './disclosureFormat.js';

test('validateFiles accepts documents and explains each rejection', () => {
  const mb = 1024 * 1024;
  const { accepted, rejected } = validateFiles([
    { name: 'Seller disclosure.PDF', size: 2 * mb },
    { name: 'photo.jpeg', size: 10 },
    { name: 'bad.exe', size: 10 },
    { name: 'empty.pdf', size: 0 },
    { name: 'huge.pdf', size: 60 * mb },
    { name: 'noextension', size: 10 },
  ]);
  assert.deepEqual(accepted.map((f) => f.name), ['Seller disclosure.PDF', 'photo.jpeg']);
  assert.deepEqual(rejected.map((f) => f.name), ['bad.exe', 'empty.pdf', 'huge.pdf', 'noextension']);
  assert.match(rejected[2].reason, /50 MB/);
});

test('guessCategory reads common file names', () => {
  assert.equal(guessCategory('Lead paint form.pdf'), 'lead_paint');
  assert.equal(guessCategory('Home inspection 2026.pdf'), 'inspection');
  assert.equal(guessCategory('HOA rules.pdf'), 'hoa');
  assert.equal(guessCategory('Boundary survey.pdf'), 'survey_title');
  assert.equal(guessCategory('Seller property disclosure.pdf'), 'seller_disclosure');
  assert.equal(guessCategory('Utility bills.pdf'), 'other');
});

const at = (minutes) => new Date(Date.UTC(2026, 10, 23, 12, 0) + minutes * 60_000).toISOString();
const view = (viewerKey, documentId, minutes) => ({
  viewerKey,
  viewerName: viewerKey.toUpperCase(),
  action: 'viewed_document',
  documentId,
  at: at(minutes),
});

test('groupActivity merges one person\'s document views within 30 minutes', () => {
  const docs = { d1: { title: 'One' }, d2: { title: 'Two' }, d3: { title: 'Three' } };
  const rows = groupActivity([view('a', 'd1', 0), view('a', 'd2', 5), view('a', 'd3', 10)], docs);
  assert.equal(rows.length, 1);
  assert.equal(rows[0].text, 'A viewed 3 documents');
  assert.equal(rows[0].detail, 'Three, Two, One');
  assert.equal(rows[0].at, at(10));
});

test('groupActivity keeps single views, other people, and long gaps separate', () => {
  const docs = { d1: { title: 'One' }, d2: { title: 'Two' } };
  const single = groupActivity([view('a', 'd1', 0)], docs);
  assert.equal(single[0].text, 'A viewed One');

  const people = groupActivity([view('a', 'd1', 0), view('b', 'd2', 1)], docs);
  assert.equal(people.length, 2);

  const gap = groupActivity([view('a', 'd1', 0), view('a', 'd2', 120)], docs);
  assert.equal(gap.length, 2);
});

test('groupActivity never merges downloads or opens', () => {
  const rows = groupActivity(
    [
      { viewerKey: 'a', viewerName: 'A', action: 'downloaded_document', documentId: 'd1', at: at(2) },
      { viewerKey: 'a', viewerName: 'A', action: 'downloaded_document', documentId: 'd2', at: at(1) },
      { viewerKey: 'a', viewerName: 'A', action: 'opened_package', at: at(0) },
    ],
    {},
  );
  assert.equal(rows.length, 3);
  assert.equal(groupActivity([], {}).length, 0);
  assert.equal(groupActivity(undefined, {}).length, 0);
});

test('formatFileSize picks KB or MB', () => {
  assert.equal(formatFileSize(412), '412 KB');
  assert.equal(formatFileSize(1580), '1.5 MB');
  assert.equal(formatFileSize(20480), '20 MB');
  assert.equal(formatFileSize(0), '');
  assert.equal(formatFileSize(undefined), '');
});

test('formatPages handles singular, plural and missing', () => {
  assert.equal(formatPages(1), '1 page');
  assert.equal(formatPages(8), '8 pages');
  assert.equal(formatPages(0), '');
});

test('initials handles one name, many names and empty', () => {
  assert.equal(initials('Pat Morgan'), 'PM');
  assert.equal(initials('Dana Marie Whitfield'), 'DW');
  assert.equal(initials('Guest'), 'GU');
  assert.equal(initials(''), '?');
  assert.equal(initials(null), '?');
});

test('formatEventTime labels today and yesterday', () => {
  const now = new Date(2026, 10, 23, 15, 0).getTime();
  assert.match(formatEventTime(new Date(2026, 10, 23, 9, 5).toISOString(), now), /^Today, /);
  assert.match(formatEventTime(new Date(2026, 10, 22, 21, 0).toISOString(), now), /^Yesterday, /);
  assert.match(formatEventTime(new Date(2026, 10, 18, 9, 5).toISOString(), now), /^Nov 18, /);
  assert.equal(formatEventTime('not a date', now), '');
});

test('describeEvent writes plain sentences', () => {
  const docs = { d1: { title: "Seller's disclosure" } };
  assert.deepEqual(describeEvent({ viewerName: 'Pat', action: 'opened_package' }, docs), {
    kind: 'views',
    text: 'Pat opened the package',
  });
  assert.equal(
    describeEvent({ viewerName: 'Pat', action: 'viewed_document', documentId: 'd1' }, docs).text,
    "Pat viewed Seller's disclosure",
  );
  assert.equal(
    describeEvent({ viewerName: 'Pat', action: 'downloaded_document', documentId: 'gone' }, docs).text,
    'Pat downloaded a document',
  );
  assert.equal(
    describeEvent({ viewerName: 'Kim', action: 'shared_inspection_report' }, docs).kind,
    'inspections',
  );
  assert.equal(describeEvent({}, docs).text, 'Someone was active');
});
