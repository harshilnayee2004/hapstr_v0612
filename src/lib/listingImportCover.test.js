import { test } from 'node:test';
import assert from 'node:assert/strict';

/** Mirrors resolveListingCoverUrl / displayablePhotoUrl cover contract (pure). */
function usableUrl(value) {
  const url = String(value || '').trim();
  if (!url || /^null$/i.test(url) || /^undefined$/i.test(url)) return '';
  return url;
}

function resolveListingCoverUrl(showcase) {
  for (const candidate of [
    showcase?.thumbnail_url,
    showcase?.cover_image_url,
    showcase?.cover_image,
    showcase?.image_url,
  ]) {
    const url = usableUrl(candidate);
    if (url) return url;
  }
  return '';
}

function displayablePhotoUrl(url) {
  const raw = usableUrl(url);
  if (!raw) return '';
  if (/base44\.(app|com)/i.test(raw) || /weserv\.nl/i.test(raw)) return raw;
  if (!/zillowstatic\.com|rdcpix\.com|cdn-redfin\.com/i.test(raw)) return raw;
  return `https://images.weserv.nl/?url=${encodeURIComponent(raw.replace(/^https?:\/\//i, ''))}&w=640&h=480&fit=cover`;
}

test('resolveListingCoverUrl prefers a single cover field family', () => {
  const sc = {
    thumbnail_url: 'https://files.base44.com/cover.jpg',
    cover_image_url: 'https://photos.zillowstatic.com/other.jpg',
    image_url: 'https://example.com/skip.jpg',
  };
  assert.equal(resolveListingCoverUrl(sc), 'https://files.base44.com/cover.jpg');
});

test('displayablePhotoUrl proxies hotlinked Zillow covers', () => {
  const src = 'https://photos.zillowstatic.com/fp/abc-cc_ft_1536.jpg';
  const out = displayablePhotoUrl(src);
  assert.ok(out.includes('images.weserv.nl'));
  assert.ok(out.includes(encodeURIComponent('photos.zillowstatic.com/fp/abc-cc_ft_1536.jpg')));
});

test('card and detail share the same cover when thumbnail_url is set', () => {
  const sc = {
    thumbnail_url: 'https://files.base44.com/a.webp',
    cover_image_url: 'https://files.base44.com/a.webp',
  };
  assert.equal(resolveListingCoverUrl(sc), sc.thumbnail_url);
  assert.equal(displayablePhotoUrl(resolveListingCoverUrl(sc)), sc.thumbnail_url);
});
