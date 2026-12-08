import { test } from 'node:test';
import assert from 'node:assert/strict';
import { listingChecklist, listingFieldHints, parsePriceInput } from './listingFormHints.js';

test('price parsing accepts common formats', () => {
  assert.equal(parsePriceInput('$1,250,000'), 1250000);
  assert.equal(parsePriceInput('1.25M'), 1250000);
  assert.equal(parsePriceInput('850k'), 850000);
  assert.equal(parsePriceInput(''), null);
  assert.ok(Number.isNaN(parsePriceInput('call me')));
});

test('good values give no hints; blanks are fine', () => {
  assert.deepEqual(listingFieldHints({ price: '$1,250,000', beds: '3', baths: '2.5', sqft: '1,850', year_built: '1948', zip: '94116', realtor_email: 'jane@brokerage.com', realtor_phone: '(415) 555-0182' }, { currentYear: 2026 }), {});
  assert.deepEqual(listingFieldHints({}), {});
  assert.deepEqual(listingFieldHints({ beds: 'null', price: null }), {});
});

test('bad values are flagged with a plain hint', () => {
  const h = listingFieldHints({ price: 'cheap', beds: '2.5', baths: '2.3', sqft: '-4', year_built: '1200', zip: '9411', realtor_email: 'jane@', realtor_phone: '12' }, { currentYear: 2026 });
  assert.deepEqual(Object.keys(h).sort(), ['baths', 'beds', 'price', 'realtor_email', 'realtor_phone', 'sqft', 'year_built', 'zip']);
  assert.match(h.price, /digits/);
  assert.match(listingFieldHints({ price: '500' }).price, /low/);
  assert.match(listingFieldHints({ year_built: '2031' }, { currentYear: 2026 }).year_built, /1600/);
});

test('checklist reports what is left', () => {
  const none = listingChecklist({});
  assert.equal(none.done, 0);
  assert.equal(none.total, 5);
  const full = listingChecklist({ title: 'T', address: 'A', price: '$1', lat: '30.1', lng: '-97.2', share_token: 'tok', thumbnail_url: 'https://x/y.jpg' });
  assert.equal(full.done, 5);
  const partial = listingChecklist({ title: 'T', address: 'A', share_token: 'tok' }, { hasCover: false });
  assert.deepEqual(partial.items.filter((i) => !i.done).map((i) => i.key), ['price', 'cover', 'pin']);
  assert.equal(listingChecklist({ title: 'T', address: 'A' }, { hasCover: true }).items.find((i) => i.key === 'cover').done, true);
});
