import { test } from 'node:test';
import assert from 'node:assert/strict';
import { can3DMapLoad } from './mapAvailability.js';

test('3D map needs a Google key or a Cesium ion token', () => {
  assert.equal(can3DMapLoad(), false);
  assert.equal(can3DMapLoad({}), false);
  assert.equal(can3DMapLoad({ googleKey: '', ionToken: '' }), false);
  assert.equal(can3DMapLoad({ googleKey: '   ', ionToken: undefined }), false);
  assert.equal(can3DMapLoad({ googleKey: 'k' }), true);
  assert.equal(can3DMapLoad({ ionToken: 't' }), true);
});
