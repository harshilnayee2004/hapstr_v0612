import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  evaluateListingPhotoCandidate,
  extractListingImageUrlsFromText,
  isAgentPortraitUrl,
  isStockPlaceholderUrl,
  isZillowGalleryUrl,
  isZillowHeadshotUrl,
  rankListingPhotoUrls,
  selectListingGalleryPhotos,
} from './listingPhotoScore.js';

/** Fixture: listing gallery + "Listing agent matches" carousel headshots. */
const FIXTURE_PAGE = `
# 2667 46th Ave, San Francisco, CA 94116

![Exterior](https://photos.zillowstatic.com/fp/a01058e4e6f11cc8f8c8fc5ab7bf0a55-p_e.webp)
![Living](https://photos.zillowstatic.com/fp/d6dc3244237fd24e0981e490b2f45c3d-cc_ft_1536.jpg)
![Kitchen](https://photos.zillowstatic.com/fp/173b5766424587d836870ba6af3472c2-p_c.jpg)

## Listing agent matches for 94116
![Kevin Cruz](https://photos.zillowstatic.com/fp/761b768f92701a86d129793520acc6b9-h_l.jpg)
![Jerry Rice Jr](https://photos.zillowstatic.com/fp/7bfbcc33c6a1b1a8dd07d22718c13f8f-h_l.jpg)
Premier Agent · Kinetic Real Estate · Compass
`;

test('zillow -h_ is headshot; -p_ / -cc_ft_ are gallery', () => {
  assert.equal(
    isZillowHeadshotUrl('https://photos.zillowstatic.com/fp/aaa-h_l.jpg'),
    true,
  );
  assert.equal(
    isZillowGalleryUrl('https://photos.zillowstatic.com/fp/aaa-p_e.webp'),
    true,
  );
  assert.equal(
    isZillowGalleryUrl('https://photos.zillowstatic.com/fp/aaa-cc_ft_1536.jpg'),
    true,
  );
  assert.equal(
    isZillowGalleryUrl('https://photos.zillowstatic.com/fp/aaa-h_l.jpg'),
    false,
  );
});

test('fixture page: only gallery photos returned; cover is gallery', () => {
  const photos = extractListingImageUrlsFromText(FIXTURE_PAGE);
  assert.ok(photos.length >= 2, `expected gallery photos, got ${photos.length}`);
  assert.ok(photos.every((u) => isZillowGalleryUrl(u)), 'all must be gallery URLs');
  assert.ok(!photos.some((u) => isZillowHeadshotUrl(u)), 'no headshots');
  assert.ok(!photos.some((u) => /-h_/i.test(u)));
  const { cover, debug } = selectListingGalleryPhotos(
    [...photos, 'https://photos.zillowstatic.com/fp/agent-h_l.jpg'],
  );
  assert.ok(cover && isZillowGalleryUrl(cover));
  assert.ok(debug.some((d) => d.reason === 'zillow-h_-headshot'));
});

test('agent portrait URL / stock placeholders are rejected', () => {
  const portrait = 'https://www.compass.com/api/v3/user/58678467/photo/0.jpg';
  const stock = 'https://images.unsplash.com/photo-1600585154340-be6161a56a0c?w=1200';
  assert.equal(isAgentPortraitUrl(portrait), true);
  assert.equal(isStockPlaceholderUrl(stock), true);
  assert.equal(evaluateListingPhotoCandidate(portrait).accept, false);
  assert.equal(evaluateListingPhotoCandidate(stock).accept, false);
  assert.deepEqual(rankListingPhotoUrls([portrait, stock]), []);
});

test('shape guard drops narrow / portrait ratios when dimensions known', () => {
  const gallery = 'https://photos.zillowstatic.com/fp/aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa-p_e.webp';
  const small = evaluateListingPhotoCandidate(gallery, { width: 400, height: 300 });
  assert.equal(small.accept, false);
  assert.match(small.reason, /width-lt-600/);
  const portrait = evaluateListingPhotoCandidate(gallery, { width: 800, height: 1000 });
  assert.equal(portrait.accept, false);
  assert.match(portrait.reason, /portrait-ratio/);
  const ok = evaluateListingPhotoCandidate(gallery, { width: 1200, height: 800 });
  assert.equal(ok.accept, true);
});

test('selectListingGalleryPhotos prefers large landscape gallery over thumb', () => {
  const large = 'https://photos.zillowstatic.com/fp/aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa-cc_ft_1536.jpg';
  const thumb = 'https://photos.zillowstatic.com/fp/bbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbb-p_c.jpg';
  const headshot = 'https://photos.zillowstatic.com/fp/cccccccccccccccccccccccccccccccc-h_l.jpg';
  const { photos, cover } = selectListingGalleryPhotos([headshot, thumb, large]);
  assert.equal(cover, large);
  assert.deepEqual(photos, [large, thumb]);
});
