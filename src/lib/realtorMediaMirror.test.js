import assert from 'node:assert/strict';
import test from 'node:test';
import {
  REALTOR_MIRROR_MARK,
  dedupeRealtorMirrors,
  isRealtorMirror,
  matchesBuyerTourMedia,
  mirrorCaption,
  presentRealtorPhotos,
  stripMirrorCaption,
} from './realtorMediaMirror.js';

test('caption mark round-trips and stays invisible to name matching', () => {
  const marked = mirrorCaption('Kitchen');
  assert.equal(marked.startsWith(REALTOR_MIRROR_MARK), true);
  assert.equal(stripMirrorCaption(marked), 'Kitchen');
  assert.equal(isRealtorMirror({ caption: marked }), true);
  assert.equal(isRealtorMirror({ caption: 'Kitchen' }), false);
});

test('hides the public mirror when the private original can be shown', () => {
  const photos = presentRealtorPhotos([
    { id: 'private', image_url: 'https://signed.example/a.jpg', caption: 'Kitchen', album_id: 'alb' },
    { id: 'mirror', image_url: 'https://cdn.example/a.jpg', caption: mirrorCaption('Kitchen'), parent_photo_id: 'private', album_id: 'alb' },
  ]);
  assert.deepEqual(photos.map((p) => p.id), ['private']);
});

test('keeps the public mirror when the private file has no display url', () => {
  const photos = presentRealtorPhotos([
    { id: 'private', file_uri: 'private://a', caption: 'Clip', album_id: 'alb' },
    { id: 'mirror', image_url: 'https://cdn.example/a.mp4', caption: mirrorCaption('Clip'), parent_photo_id: 'private', buyer_name: 'Kai Yin Lin' },
  ]);
  assert.deepEqual(photos.map((p) => p.id), ['mirror']);
  assert.equal(photos[0].caption, 'Clip');
});

test('keeps one mirror when the original is not in the realtor result', () => {
  const photos = dedupeRealtorMirrors([
    { id: 'm1', caption: mirrorCaption(''), parent_photo_id: 'gone', image_url: 'https://cdn.example/1.jpg' },
    { id: 'm2', caption: mirrorCaption(''), parent_photo_id: 'gone', image_url: 'https://cdn.example/1b.jpg' },
  ]);
  assert.deepEqual(photos.map((p) => p.id), ['m1']);
});

test('matches Kai Yin Lin by album, account, name, or email', () => {
  const lead = {
    lead_name: 'Kai Yin Lin',
    email: 'mondayisnotblue@gmail.com',
    last_qr_album_id: 'album-1',
    created_by_id: 'user-1',
  };
  assert.equal(matchesBuyerTourMedia({ album_id: 'album-1', source: 'visitor' }, lead), true);
  assert.equal(matchesBuyerTourMedia({ owner_user_id: 'user-1', source: 'visitor' }, lead), true);
  assert.equal(matchesBuyerTourMedia({ buyer_name: 'kai yin lin' }, lead), true);
  assert.equal(matchesBuyerTourMedia({ buyer_name: 'MondayIsNotBlue@gmail.com' }, lead), true);
  assert.equal(matchesBuyerTourMedia({ buyer_name: 'Someone Else' }, lead), false);
  assert.equal(matchesBuyerTourMedia({ album_id: 'album-1', source: 'listing' }, lead), false);
});
