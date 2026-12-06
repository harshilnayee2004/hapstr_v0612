import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  RESO_SELECT_FIELDS,
  buildAddressFilter,
  friendlyPropertyType,
  mapResoCollection,
  mapResoProperty,
  odataString,
  parseAddressQuery,
} from './resoMapping.js';
import { MOCK_RESO_PROPERTIES } from './mockFixtures.js';

test('maps RESO Data Dictionary fields to the normalized record', () => {
  const r = mapResoProperty(MOCK_RESO_PROPERTIES[0], { source: 'mock' });
  assert.equal(r.id, 'qa-hep-0001');
  assert.equal(r.listingId, 'QAHEP0001');
  assert.equal(r.address, '101 QA Test Lane');
  assert.equal(r.city, 'San Francisco');
  assert.equal(r.state, 'CA');
  assert.equal(r.zip, '94116');
  assert.equal(r.price, 1250000);
  assert.equal(r.beds, 3);
  assert.equal(r.baths, 2);
  assert.equal(r.sqft, 1850);
  assert.equal(r.lotSizeAcres, 0.07);
  assert.equal(r.yearBuilt, 1948);
  assert.equal(r.propertyType, 'Single Family');
  assert.match(r.description, /QA Test - Hep/);
  assert.equal(r.hoaFee, null, 'zero HOA is treated as none');
  assert.deepEqual(r.photos.map((p) => p.order), [1, 2], 'photos sorted, non-photo media dropped');
  assert.equal(r.source, 'mock');
});

test('unit numbers, half baths, HOA frequency', () => {
  const r = mapResoProperty(MOCK_RESO_PROPERTIES[1]);
  assert.equal(r.address, '101 QA Test Lane #4B');
  assert.equal(r.baths, 1.5);
  assert.equal(r.propertyType, 'Condo');
  assert.deepEqual(r.hoaFee, { amount: 889, frequency: 'Monthly' });
});

test('square metres convert to square feet; lot square feet convert to acres; directionals kept', () => {
  const r = mapResoProperty(MOCK_RESO_PROPERTIES[2]);
  assert.equal(r.sqft, 2260);
  assert.equal(r.lotSizeAcres, 0.069);
  assert.equal(r.address, '2200 N Sample Court');
});

test('falls back to UnparsedAddress first segment and drops unusable rows', () => {
  const r = mapResoProperty({ ListingKey: 'k1', UnparsedAddress: '9 Fake Rd, Nowhere, CA 90000', ListPrice: '450,000' });
  assert.equal(r.address, '9 Fake Rd');
  assert.equal(r.price, 450000);
  assert.equal(mapResoProperty({ ListingKey: 'k2' }), null);
  assert.equal(mapResoProperty(null), null);
  assert.equal(mapResoProperty({ ListingKey: 'k3', UnparsedAddress: '1 A St', Latitude: 999 }).lat, null);
});

test('mapResoCollection de-duplicates by ListingKey', () => {
  const rows = [MOCK_RESO_PROPERTIES[0], MOCK_RESO_PROPERTIES[0], { nope: true }];
  assert.equal(mapResoCollection({ value: rows }).length, 1);
  assert.equal(mapResoCollection(undefined).length, 0);
});

test('property type labels prefer sub type', () => {
  assert.equal(friendlyPropertyType('Residential', 'Single Family Residence'), 'Single Family');
  assert.equal(friendlyPropertyType('ResidentialIncome', ''), 'Multi-Family');
  assert.equal(friendlyPropertyType('', 'BoatSlip'), 'Boat Slip');
});

test('parseAddressQuery needs a street number and a street name', () => {
  assert.equal(parseAddressQuery('101'), null);
  assert.equal(parseAddressQuery('Main Street'), null);
  assert.equal(parseAddressQuery('101 N'), null);
  assert.deepEqual(parseAddressQuery('101 N QA Test Ln, San Francisco, CA 94116-1234'), {
    raw: '101 N QA Test Ln, San Francisco, CA 94116-1234',
    streetNumber: '101',
    streetNameToken: 'QA',
    postalCode: '94116',
  });
});

test('address filter is portable OData and escapes quotes', () => {
  const parsed = parseAddressQuery("12 O'Brien Way, 94110");
  assert.equal(parsed.streetNameToken, 'OBRIEN');
  assert.equal(
    buildAddressFilter(parseAddressQuery('101 QA Test Lane, 94116')),
    "StreetNumber eq '101' and startswith(toupper(StreetName),'QA') and PostalCode eq '94116'",
  );
  assert.equal(
    buildAddressFilter(parseAddressQuery('101 QA Test Lane'), { strategy: 'unparsed' }),
    "contains(toupper(UnparsedAddress),'101 QA')",
  );
  assert.equal(odataString("O'Brien"), "'O''Brien'");
});

test('$select never asks for listing-agent contact fields', () => {
  assert.ok(!RESO_SELECT_FIELDS.some((f) => /^ListAgent|^CoListAgent|Email|Phone/.test(f)));
});
