import { test } from 'node:test';
import assert from 'node:assert/strict';
import { cardStepBlocked, describeCardUploadError } from './cardUpload.js';

test('Continue is blocked when there is no card, mid-upload, or after a failed upload', () => {
  assert.equal(cardStepBlocked({ preview: null, state: 'idle' }), true);
  assert.equal(cardStepBlocked({ preview: 'blob:x', state: 'uploading' }), true);
  assert.equal(cardStepBlocked({ preview: 'blob:x', state: 'upload_failed' }), true);
  assert.equal(cardStepBlocked({ preview: 'blob:x', state: 'ready' }), false);
  // The card was saved but its text could not be read: the realtor can carry on by hand.
  assert.equal(cardStepBlocked({ preview: 'blob:x', state: 'read_failed' }), false);
  assert.equal(cardStepBlocked({ preview: 'https://x/card.png', state: 'idle' }), false);
});

test('error messages are plain and specific', () => {
  assert.match(describeCardUploadError({ status: 413 }), /too large/);
  assert.match(describeCardUploadError({ status: 401 }), /session/);
  assert.match(describeCardUploadError(new Error('Network Error')), /connection/);
  assert.match(describeCardUploadError(new Error('boom')), /could not upload/);
  assert.match(describeCardUploadError(null), /could not upload/);
});
