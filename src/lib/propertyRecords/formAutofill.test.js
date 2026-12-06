import { test } from 'node:test';
import assert from 'node:assert/strict';
import { autofillValues, planAutofill, recordToFormPatch, summarizeRecord } from './formAutofill.js';
import { mapResoProperty } from '../../../base44/functions/mlsLookup/resoMapping.js';
import { MOCK_RESO_PROPERTIES } from '../../../base44/functions/mlsLookup/mockFixtures.js';

const condo = mapResoProperty(MOCK_RESO_PROPERTIES[1], { source: 'mock' });
const emptyForm = { title: '', address: '101 QA Test Lane #4B', city: '', state: '', zip: '', lat: '', lng: '', description: '', price: '', beds: '', baths: '', sqft: '', property_type: '', year_built: '', hoa_fee: '', estimated_monthly_payment: '' };

test('record → form patch uses HapSTR field names and formats', () => {
  const patch = recordToFormPatch(condo);
  assert.deepEqual(patch, {
    title: '101 QA Test Lane #4B',
    address: '101 QA Test Lane #4B',
    city: 'San Francisco',
    state: 'CA',
    zip: '94116',
    lat: '37.7443',
    lng: '-122.4949',
    description: 'QA Test - Hep sample record. Top-floor condo with city views. Not a real listing.',
    price: '$889,000',
    beds: '2',
    baths: '1.5',
    sqft: '1040',
    property_type: 'Condo',
    year_built: '2016',
    hoa_fee: '$889/mo',
  });
  assert.equal(recordToFormPatch(mapResoProperty(MOCK_RESO_PROPERTIES[2])).hoa_fee, '$1,200/yr');
  assert.deepEqual(recordToFormPatch(null), {});
});

test('empty fields fill directly; no conflicts on an empty form', () => {
  const plan = planAutofill(emptyForm, recordToFormPatch(condo));
  assert.equal(plan.conflicts.length, 0);
  assert.equal(plan.fill.price, '$889,000');
  assert.equal(plan.fill.address, undefined, 'address already typed is kept');
  assert.equal(plan.fill.estimated_monthly_payment, undefined, 'not a records field');
});

test('typed values are conflicts, equal values are not, location fields never overwrite', () => {
  const form = { ...emptyForm, price: '$899,000', beds: '2', baths: '1.5', sqft: '1,040', zip: '94117', city: 'SF' };
  const plan = planAutofill(form, recordToFormPatch(condo));
  assert.deepEqual(plan.conflicts.map((c) => c.field), ['price']);
  assert.equal(plan.conflicts[0].label, 'Asking Price');
  assert.equal(plan.fill.zip, undefined);
  assert.equal(plan.fill.city, undefined);
  assert.equal(autofillValues(plan).price, undefined, 'keep mine');
  assert.equal(autofillValues(plan, { overwrite: true }).price, '$889,000', 'replace');
});

test('summary line', () => {
  assert.equal(summarizeRecord(condo), '2 bd · 1.5 ba · 1,040 sq ft · $889,000');
  assert.equal(summarizeRecord(null), '');
});
