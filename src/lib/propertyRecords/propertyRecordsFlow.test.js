import { test, mock } from 'node:test';
import assert from 'node:assert/strict';
import { createPropertyRecordsClient } from './propertyRecordsClient.js';
import { createPropertyRecordsController } from './propertyRecordsController.js';
import { autofillValues, planAutofill, recordToFormPatch } from './formAutofill.js';
import { createMockProvider, handleLookupRequest } from '../../../base44/functions/mlsLookup/providers.js';

const flush = () => new Promise((r) => setImmediate(r));

test('end to end on mock data: type address → match → fill empty fields only', async () => {
  mock.timers.enable({ apis: ['setTimeout'] });
  const client = createPropertyRecordsClient({ mode: 'mock', loadMock: async () => createMockProvider() });
  const controller = createPropertyRecordsController({ search: (req) => client.search(req), debounceMs: 600 });
  const form = { title: '', address: '2200 N Sample Ct', city: 'San Francisco', state: 'CA', zip: '94122', lat: '37.76', lng: '-122.47', description: '', price: '$1,700,000', beds: '', baths: '', sqft: '', property_type: '', year_built: '', hoa_fee: '' };

  controller.setQuery(`${form.address}, ${form.zip}`);
  mock.timers.tick(600);
  await flush(); await flush();
  const state = controller.getState();
  assert.equal(state.status, 'results');
  assert.equal(state.sample, true);
  const record = state.matches[0];
  assert.equal(record.id, 'qa-hep-0003');

  const plan = planAutofill(form, recordToFormPatch(record));
  assert.deepEqual(plan.conflicts.map((c) => c.field), ['price'], 'asks before replacing the typed price');
  const values = autofillValues(plan);
  assert.equal(values.beds, '4');
  assert.equal(values.sqft, '2260');
  assert.equal(values.property_type, 'Townhouse');
  assert.equal(values.hoa_fee, '$1,200/yr');
  assert.equal(values.lat, undefined, 'existing pin kept');
  mock.timers.reset();
});

test('same mock through the server handler (what the deployed function returns locally)', async () => {
  const { payload } = await handleLookupRequest({
    body: { action: 'search', address: '101 QA Test Lane' },
    config: { kind: 'mock' },
    provider: createMockProvider(),
  });
  assert.equal(payload.status, 'ok');
  assert.equal(payload.provider, 'mock');
  assert.equal(payload.matches.length, 2);
  assert.ok(payload.matches.every((m) => /QA Test - Hep/.test(m.description)));
});
