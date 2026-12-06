import assert from 'node:assert/strict';
import { test } from 'node:test';
import { placeResourceToResolved } from './addressLookup.js';

test('placeResourceToResolved splits street, city, state, zip', () => {
  const resolved = placeResourceToResolved({
    id: 'test-place',
    formattedAddress: '2667 46th Ave, San Francisco, CA 94116, USA',
    location: { latitude: 37.744, longitude: -122.504 },
    addressComponents: [
      { types: ['street_number'], longText: '2667' },
      { types: ['route'], longText: '46th Ave' },
      { types: ['locality'], longText: 'San Francisco' },
      { types: ['administrative_area_level_1'], shortText: 'CA', longText: 'California' },
      { types: ['postal_code'], longText: '94116' },
    ],
  }, 'test-place');

  assert.ok(resolved);
  assert.equal(resolved.address, '2667 46th Ave');
  assert.equal(resolved.city, 'San Francisco');
  assert.equal(resolved.state, 'CA');
  assert.equal(resolved.zip, '94116');
  assert.equal(resolved.lat, 37.744);
  assert.equal(resolved.lng, -122.504);
});