import { test } from 'node:test';
import assert from 'node:assert/strict';
import { filterThreads } from './realtorThreadFilters.js';

const t = (key, o = {}) => ({ key, lead: { lead_name: key, email: `${key}@x.test` }, showcase: { address: '1 Main St' }, messages: [], hasBuyerMessage: false, unreadCount: 0, ...o });
const threads = [
  t('Ana', { unreadCount: 2, hasBuyerMessage: true, messages: [{}], lastMessage: 'Is the roof new?' }),
  t('Ben', { messages: [{}], hasBuyerMessage: false, lastMessage: 'Thanks for visiting' }),
  t('Cara', { showcase: { address: '22 Sample Road' } }),
];

test('search matches name, email, address and last message', () => {
  assert.deepEqual(filterThreads(threads, { query: 'ana' }).map((x) => x.key), ['Ana']);
  assert.deepEqual(filterThreads(threads, { query: 'ben@x' }).map((x) => x.key), ['Ben']);
  assert.deepEqual(filterThreads(threads, { query: 'sample road' }).map((x) => x.key), ['Cara']);
  assert.deepEqual(filterThreads(threads, { query: 'roof' }).map((x) => x.key), ['Ana']);
  assert.deepEqual(filterThreads(threads, { query: '' }).length, 3);
});

test('unread and waiting filters', () => {
  assert.deepEqual(filterThreads(threads, { filter: 'unread' }).map((x) => x.key), ['Ana']);
  assert.deepEqual(filterThreads(threads, { filter: 'waiting' }).map((x) => x.key), ['Ben']);
  assert.deepEqual(filterThreads(threads, { filter: 'unread', query: 'ben' }), []);
});

test('bad input gives an empty list', () => {
  assert.deepEqual(filterThreads(undefined), []);
});
