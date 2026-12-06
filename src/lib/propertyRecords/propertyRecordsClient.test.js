import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createPropertyRecordsClient, resolveClientMode } from './propertyRecordsClient.js';

const mockProvider = { search: async () => ({ status: 'ok', matches: [{ id: 'm1' }] }) };
const loadMock = async () => mockProvider;
const err = (status) => Object.assign(new Error(`HTTP ${status}`), { status });

test('mode: dev defaults to auto, production forces remote and never mock', () => {
  assert.equal(resolveClientMode({ DEV: true }), 'auto');
  assert.equal(resolveClientMode({ DEV: true, VITE_PROPERTY_RECORDS_MODE: 'mock' }), 'mock');
  assert.equal(resolveClientMode({ DEV: false }), 'remote');
  assert.equal(resolveClientMode({ DEV: false, VITE_PROPERTY_RECORDS_MODE: 'mock' }), 'remote');
  assert.equal(resolveClientMode({ DEV: false, VITE_PROPERTY_RECORDS_MODE: 'off' }), 'off');
  assert.equal(resolveClientMode(undefined), 'remote');
});

test('remote: passes the function answer through (SDK axios-style { data })', async () => {
  const calls = [];
  const client = createPropertyRecordsClient({
    mode: 'remote',
    invoke: async (name, data) => { calls.push([name, data]); return { data: { status: 'ok', provider: 'trestle', sample: false, matches: [{ id: 'r1' }] } }; },
  });
  const res = await client.search({ address: '101 QA Test Lane' });
  assert.deepEqual(calls, [['mlsLookup', { action: 'search', address: '101 QA Test Lane' }]]);
  assert.equal(res.status, 'ok');
  assert.equal(res.provider, 'trestle');
  assert.equal(res.matches[0].id, 'r1');
});

test('remote: failures are silent unavailable / timeout / rate_limited, never mock', async () => {
  const base = { mode: 'remote', loadMock };
  assert.equal((await createPropertyRecordsClient({ ...base, invoke: async () => { throw err(404); } }).search({})).status, 'unavailable');
  assert.equal((await createPropertyRecordsClient({ ...base, invoke: async () => { throw err(429); } }).search({})).status, 'rate_limited');
  const hang = createPropertyRecordsClient({ ...base, timeoutMs: 20, invoke: () => new Promise(() => {}) });
  assert.equal((await hang.search({})).status, 'timeout');
});

test('auto (dev): undeployed function (404/network) or not_configured switches to the mock for the session', async () => {
  let invokes = 0;
  const client = createPropertyRecordsClient({ mode: 'auto', loadMock, invoke: async () => { invokes += 1; throw err(404); } });
  const first = await client.search({ address: '101 QA Test Lane' });
  assert.equal(first.provider, 'mock');
  assert.equal(first.sample, true);
  assert.equal(client.mode, 'mock');
  await client.search({ address: '101 QA Test Lane' });
  assert.equal(invokes, 1, 'stops calling the function once it is known to be missing');

  const net = createPropertyRecordsClient({ mode: 'auto', loadMock, invoke: async () => { throw new TypeError('Network Error'); } });
  assert.equal((await net.search({})).provider, 'mock');
  const nc = createPropertyRecordsClient({ mode: 'auto', loadMock, invoke: async () => ({ data: { status: 'not_configured' } }) });
  assert.equal((await nc.search({})).provider, 'mock');
});

test('auto: a real 500 is not treated as "not deployed"', async () => {
  const client = createPropertyRecordsClient({ mode: 'auto', loadMock, invoke: async () => { throw err(500); } });
  assert.equal((await client.search({})).status, 'unavailable');
  assert.equal(client.mode, 'auto');
});

test('mock and off modes never call the network', async () => {
  const invoke = async () => { throw new Error('should not be called'); };
  assert.equal((await createPropertyRecordsClient({ mode: 'mock', loadMock, invoke }).search({})).matches[0].id, 'm1');
  assert.equal((await createPropertyRecordsClient({ mode: 'off', loadMock, invoke }).search({})).status, 'not_configured');
  assert.equal((await createPropertyRecordsClient({ mode: 'mock', loadMock: null, invoke }).search({})).status, 'unavailable', 'production has no mock loader');
});
