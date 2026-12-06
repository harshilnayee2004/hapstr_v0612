import { test } from 'node:test';
import assert from 'node:assert/strict';
import { cleanListingText, formatMonthlyPayment, listingDisplayTitle } from './listingDetails.js';

test('cleanListingText strips literal null', () => {
  assert.equal(cleanListingText('null'), '');
  assert.equal(cleanListingText('NULL'), '');
  assert.equal(cleanListingText('  QA Test – Bidu  '), 'QA Test – Bidu');
});

test('listingDisplayTitle prefers custom title over address', () => {
  assert.equal(
    listingDisplayTitle({
      title: 'QA Test – Bidu',
      address: '2667 46th Ave, San Francisco, CA 94116',
    }),
    'QA Test – Bidu',
  );
});

test('listingDisplayTitle falls back to address when title matches address', () => {
  const address = '2667 46th Ave, San Francisco, CA 94116';
  assert.equal(listingDisplayTitle({ title: address, address }), address);
});

test('formatMonthlyPayment avoids duplicated Est. and /mo', () => {
  assert.equal(formatMonthlyPayment(8540), 'Est. $8,540/mo');
  assert.equal(formatMonthlyPayment('Est. $8,540/mo'), 'Est. $8,540/mo');
});

test('listingDisplayTitle falls back to address when title empty', () => {
  assert.equal(
    listingDisplayTitle({ title: 'null', address: '123 Main St' }),
    '123 Main St',
  );
});
