import { test } from 'node:test';
import assert from 'node:assert/strict';
import { clearDraft, draftStorageKey, DRAFT_TTL_MS, loadDraft, pickDraftFields, saveDraft } from './addHomeDraft.js';

function memStorage() {
  const m = new Map();
  return { getItem: (k) => (m.has(k) ? m.get(k) : null), setItem: (k, v) => m.set(k, String(v)), removeItem: (k) => m.delete(k), _m: m };
}

test('saves only property fields, never agent contact details', () => {
  const st = memStorage();
  const key = draftStorageKey('u1');
  assert.equal(saveDraft(key, { title: 'QA Test - Hep', address: '1 Lane', price: '$500,000', realtor_email: 'a@b.co', realtor_phone: '555', beds: null, zip: 'null' }, { storage: st }), true);
  const stored = JSON.parse(st.getItem(key));
  assert.deepEqual(Object.keys(stored.fields).sort(), ['address', 'price', 'title']);
  assert.ok(!JSON.stringify(stored).includes('a@b.co'));
});

test('round trip, listing url and key per user', () => {
  const st = memStorage();
  saveDraft(draftStorageKey('u1'), { address: '9 Road' }, { storage: st, listingUrl: 'https://example.test/x' });
  assert.equal(loadDraft(draftStorageKey('u2'), { storage: st }), null);
  const d = loadDraft(draftStorageKey('u1'), { storage: st });
  assert.equal(d.fields.address, '9 Road');
  assert.equal(d.listingUrl, 'https://example.test/x');
  assert.equal(draftStorageKey(null), 'hapstr-addhome-draft:guest');
});

test('empty form removes the draft; expired and corrupt drafts are dropped', () => {
  const st = memStorage();
  const key = draftStorageKey('u1');
  saveDraft(key, { title: 'Home' }, { storage: st, now: 1000 });
  assert.equal(saveDraft(key, { beds: '3' }, { storage: st }), false);
  assert.equal(st.getItem(key), null);
  saveDraft(key, { title: 'Home' }, { storage: st, now: 1000 });
  assert.equal(loadDraft(key, { storage: st, now: 1000 + DRAFT_TTL_MS + 1 }), null);
  assert.equal(st.getItem(key), null);
  st.setItem(key, '{not json');
  assert.equal(loadDraft(key, { storage: st }), null);
  assert.equal(st.getItem(key), null);
});

test('clearDraft and a missing storage never throw', () => {
  const st = memStorage();
  saveDraft('k', { title: 'x' }, { storage: st });
  clearDraft('k', { storage: st });
  assert.equal(st.getItem('k'), null);
  assert.deepEqual(pickDraftFields(null), {});
  assert.equal(loadDraft('k', { storage: { getItem() { throw new Error('denied'); }, removeItem() { throw new Error('denied'); } } }), null);
});
