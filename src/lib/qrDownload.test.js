import { test } from 'node:test';
import assert from 'node:assert/strict';
import { isImageDataUrl, qrFileName } from './qrDownload.js';

test('file name is lower-case, safe and stable', () => {
  assert.equal(qrFileName({ address: '101 QA Test Lane, Austin, TX', token: 'AbC123' }), 'hapstr-qr-101-qa-test-lane-austin-tx-abc123.png');
  assert.equal(qrFileName({ label: 'Open house' }), 'hapstr-qr-open-house.png');
  assert.equal(qrFileName({}), 'hapstr-qr.png');
  assert.ok(!/[\\/:*?"<>| ]/.test(qrFileName({ address: 'a/b\\c:d*e?f' })));
});

test('only real image data urls are accepted', () => {
  assert.equal(isImageDataUrl('data:image/png;base64,iVBORw0KGgo='), true);
  assert.equal(isImageDataUrl('data:text/html;base64,PGh0bWw+'), false);
  assert.equal(isImageDataUrl('javascript:alert(1)'), false);
  assert.equal(isImageDataUrl(null), false);
});
