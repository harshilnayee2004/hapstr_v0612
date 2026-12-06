import { test } from 'node:test';
import assert from 'node:assert/strict';

function isBase44HostedUrl(url) {
  return typeof url === 'string' && /base44\.(app|com)/i.test(url);
}

function pickHostedCover(map, preferredUrls = []) {
  for (const url of preferredUrls) {
    const hosted = map[url];
    if (hosted && isBase44HostedUrl(hosted)) return hosted;
  }
  return Object.values(map).find((u) => isBase44HostedUrl(u)) || '';
}

test('pickHostedCover prefers first preferred URL that rehosted', () => {
  const map = {
    'https://photos.zillowstatic.com/a.jpg': 'https://files.base44.com/a.jpg',
    'https://photos.zillowstatic.com/b.jpg': 'https://files.base44.com/b.jpg',
  };
  assert.equal(
    pickHostedCover(map, ['https://photos.zillowstatic.com/a.jpg', 'https://photos.zillowstatic.com/b.jpg']),
    'https://files.base44.com/a.jpg',
  );
});

test('pickHostedCover ignores CDN-only map values', () => {
  const map = { 'https://zillow.com/x.jpg': 'https://zillow.com/x.jpg' };
  assert.equal(pickHostedCover(map, ['https://zillow.com/x.jpg']), '');
});

test('isBase44HostedUrl accepts platform file URLs', () => {
  assert.equal(
    isBase44HostedUrl('https://base44.app/api/apps/abc/files/mp/public/x.jpg'),
    true,
  );
  assert.equal(isBase44HostedUrl('https://files.base44.com/x.jpg'), true);
  assert.equal(isBase44HostedUrl('https://photos.zillowstatic.com/x.jpg'), false);
});
