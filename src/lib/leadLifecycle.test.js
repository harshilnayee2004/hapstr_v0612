import { test } from 'node:test';
import assert from 'node:assert/strict';
import { bumpIntentScore, nextLeadStatus, nextPurchaseReadiness } from './leadLifecycle.js';

test('Converted is terminal — engagement never re-opens it', () => {
  assert.equal(nextLeadStatus('Converted', 95), 'Converted');
});

test('status only moves forward with score', () => {
  assert.equal(nextLeadStatus('New', 72), 'Hot');
  assert.equal(nextLeadStatus('New', 55), 'Engaged');
  assert.equal(nextLeadStatus('New', 20), 'New');
  assert.equal(nextLeadStatus(undefined, 10), 'New');
  assert.equal(nextLeadStatus('Hot', 55), 'Hot');
  assert.equal(nextLeadStatus('Lost', 30), 'Lost');
  assert.equal(nextLeadStatus('Lost', 60), 'Engaged');
});

test('readiness never goes backwards', () => {
  assert.equal(nextPurchaseReadiness('Ready to Buy', 'Serious'), 'Ready to Buy');
  assert.equal(nextPurchaseReadiness('Browsing', 'Serious'), 'Serious');
  assert.equal(nextPurchaseReadiness('Serious', null), 'Serious');
  assert.equal(nextPurchaseReadiness(undefined, 'Evaluating'), 'Evaluating');
  assert.equal(nextPurchaseReadiness('Serious', 'Bogus'), 'Serious');
});

test('bumpIntentScore caps at 100 and starts from base', () => {
  assert.equal(bumpIntentScore(98, 4), 100);
  assert.equal(bumpIntentScore(undefined, 4, 40), 44);
  assert.equal(bumpIntentScore(0, 2), 2);
});
