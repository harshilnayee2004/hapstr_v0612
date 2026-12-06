import { test } from 'node:test';
import assert from 'node:assert/strict';
import { countVisitorsToday, followUpRows, todaysOpenHouse } from './realtorHomeToday.js';

const NOW = new Date(2026, 11, 5, 15, 0, 0); // local 3:00 PM
const at = (h, m = 0, dayOffset = 0) => new Date(2026, 11, 5 + dayOffset, h, m).toISOString();
const showcases = [{ id: 's1', address: '101 QA Test Lane, Austin, TX' }, { id: 's2', title: 'Second home' }];

test('live open house wins and counts today\'s visitors once each', () => {
  const buyers = [
    { id: 'a', email: 'a@x.com', showcase_id: 's1', last_activity: at(14) },
    { id: 'a2', email: 'A@x.com', showcase_id: 's1', first_visit_at: at(13) }, // same buyer
    { id: 'b', email: 'b@x.com', showcase_id: 's1', created_date: at(10, 0, -1) }, // yesterday
    { id: 'c', email: 'c@x.com', showcase_id: 's2', last_activity: at(14) }, // other listing
    { id: 'd', email: 'd@x.com', showcase_id: 's1', last_activity: at(14), _trafficOnly: true },
  ];
  const res = todaysOpenHouse({
    openHouses: [{ id: 'oh1', showcase_id: 's1', status: 'active', starts_at: at(12) }],
    showcases, buyers, now: NOW,
  });
  assert.equal(res.state, 'live');
  assert.equal(res.openHouse.address, '101 QA Test Lane');
  assert.equal(res.openHouse.visitors, 1);
});

test('visitors before the open house started are not counted', () => {
  const buyers = [{ id: 'a', email: 'a@x.com', showcase_id: 's1', last_activity: at(11) }];
  assert.equal(countVisitorsToday(buyers, 's1', { now: NOW, since: at(12) }), 0);
  assert.equal(countVisitorsToday(buyers, 's1', { now: NOW }), 1);
});

test('ended, future-active and other realtors\' open houses are not live', () => {
  const res = todaysOpenHouse({
    openHouses: [
      { id: 'x', showcase_id: 's1', status: 'active', ends_at: at(14) },
      { id: 'y', showcase_id: 'someone-else', status: 'active' },
      { id: 'z', showcase_id: 's2', status: 'ended' },
    ],
    showcases, now: NOW,
  });
  assert.deepEqual(res, { state: 'none', openHouse: null });
});

test('scheduled later today picks the earliest; tomorrow does not count', () => {
  const res = todaysOpenHouse({
    openHouses: [
      { id: 'late', showcase_id: 's1', status: 'ready', starts_at: at(18) },
      { id: 'soon', showcase_id: 's2', status: 'draft', starts_at: at(16, 30) },
      { id: 'tmrw', showcase_id: 's1', status: 'ready', starts_at: at(10, 0, 1) },
    ],
    showcases, now: NOW,
  });
  assert.equal(res.state, 'scheduled');
  assert.equal(res.openHouse.id, 'soon');
  assert.equal(res.openHouse.address, 'Second home');
  assert.match(res.openHouse.timeLabel, /4:30/);
});

test('followUpRows maps queue items to Needs-you rows with the right links', () => {
  const rows = followUpRows([
    { type: 'unread_message', key: 's1::a@x.com', showcaseId: 's1', buyerEmail: 'a@x.com', buyerName: 'ann lee', count: 2, since: NOW.getTime() - 3 * 3600_000, waitingHours: 3 },
    { type: 'hot_no_reply', key: 's1::b@x.com', showcaseId: 's1', buyerEmail: 'b@x.com', buyerName: '', leadId: 'L2' },
    { type: 'new_no_reply', key: 's2::c@x.com', showcaseId: 's2', buyerEmail: 'c@x.com', buyerName: 'Cy', leadId: 'L3' },
  ], { now: NOW, ago: () => 'just now', placeFor: (id) => (id === 's1' ? '101 QA Test Lane' : 'Second home') });
  assert.equal(rows[0].text, 'Ann sent 2 messages · 101 QA Test Lane');
  assert.equal(rows[0].when, 'Waiting 3h');
  assert.equal(rows[0].to, '/app/messages?showcase=s1&buyer=a%40x.com');
  assert.equal(rows[1].text, 'Hot buyer, no reply yet · 101 QA Test Lane');
  assert.equal(rows[1].to, '/app/buyer-intelligence?lead=L2');
  assert.equal(rows[2].text, 'Cy is new on Second home · say hello');
});
