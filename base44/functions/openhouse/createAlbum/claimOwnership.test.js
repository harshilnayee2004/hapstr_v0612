import { test } from 'node:test';
import assert from 'node:assert/strict';
import { albumClaimPatch, photoClaimPatch, planClaim, uniqueById } from './claimOwnership.js';

const CLAIM = 'a'.repeat(64);
const OTHER = 'b'.repeat(64);

test('album: links a guest album that has no account owner', () => {
  assert.deepEqual(albumClaimPatch({ id: 'a1', owner_claim: CLAIM }, CLAIM, 'u1'), { owner_user_id: 'u1' });
  assert.deepEqual(albumClaimPatch({ id: 'a1', owner_claim: CLAIM, owner_user_id: '' }, CLAIM, 'u1'), { owner_user_id: 'u1' });
});

test('album: never overwrites an existing owner, even the same user', () => {
  assert.equal(albumClaimPatch({ owner_claim: CLAIM, owner_user_id: 'u2' }, CLAIM, 'u1'), null);
  assert.equal(albumClaimPatch({ owner_claim: CLAIM, owner_user_id: 'u1' }, CLAIM, 'u1'), null);
});

test('album: ignores albums of other claims and missing inputs', () => {
  assert.equal(albumClaimPatch({ owner_claim: OTHER }, CLAIM, 'u1'), null);
  assert.equal(albumClaimPatch({ owner_claim: CLAIM }, null, 'u1'), null);
  assert.equal(albumClaimPatch({ owner_claim: CLAIM }, CLAIM, ''), null);
  assert.equal(albumClaimPatch(null, CLAIM, 'u1'), null);
});

test('photo: matches owner_claim or contributor_claim', () => {
  assert.deepEqual(photoClaimPatch({ owner_claim: CLAIM }, CLAIM, 'u1'), { owner_user_id: 'u1' });
  assert.deepEqual(photoClaimPatch({ contributor_claim: CLAIM }, CLAIM, 'u1'), { owner_user_id: 'u1' });
  assert.deepEqual(photoClaimPatch({ owner_claim: CLAIM, contributor_claim: CLAIM }, CLAIM, 'u1'), { owner_user_id: 'u1' });
});

test('photo: a contribution to another guest\'s folder stays theirs', () => {
  assert.equal(photoClaimPatch({ owner_claim: OTHER, contributor_claim: CLAIM }, CLAIM, 'u1'), null);
});

test('photo: never overwrites an existing owner', () => {
  assert.equal(photoClaimPatch({ owner_claim: CLAIM, owner_user_id: 'u2' }, CLAIM, 'u1'), null);
  assert.equal(photoClaimPatch({ contributor_claim: CLAIM, owner_user_id: 'u1' }, CLAIM, 'u1'), null);
});

test('photo: unrelated rows are skipped', () => {
  assert.equal(photoClaimPatch({ owner_claim: OTHER }, CLAIM, 'u1'), null);
  assert.equal(photoClaimPatch({}, CLAIM, 'u1'), null);
});

test('uniqueById keeps the first row and drops id-less rows', () => {
  assert.deepEqual(uniqueById([{ id: 'x', n: 1 }, { id: 'x', n: 2 }, { n: 3 }, null, { id: 'y' }]), [{ id: 'x', n: 1 }, { id: 'y' }]);
});

test('planClaim builds updates only for unlinked rows', () => {
  const albums = [
    { id: 'a1', owner_claim: CLAIM },
    { id: 'a2', owner_claim: CLAIM, owner_user_id: 'u9' },
    { id: 'a3', owner_claim: OTHER },
  ];
  const photos = [
    { id: 'p1', owner_claim: CLAIM },
    { id: 'p1', owner_claim: CLAIM },
    { id: 'p2', contributor_claim: CLAIM },
    { id: 'p3', owner_claim: CLAIM, owner_user_id: 'u9' },
    { id: 'p4', owner_claim: OTHER },
  ];
  const plan = planClaim({ albums, photos, ownerClaim: CLAIM, userId: 'u1' });
  assert.deepEqual(plan.albumUpdates, [{ id: 'a1', patch: { owner_user_id: 'u1' } }]);
  assert.deepEqual(plan.photoUpdates.map((u) => u.id), ['p1', 'p2']);
});

test('planClaim is idempotent: a second run over the updated rows does nothing', () => {
  const albums = [{ id: 'a1', owner_claim: CLAIM }];
  const photos = [{ id: 'p1', owner_claim: CLAIM }];
  const first = planClaim({ albums, photos, ownerClaim: CLAIM, userId: 'u1' });
  const applied = {
    albums: albums.map((a) => ({ ...a, ...first.albumUpdates.find((u) => u.id === a.id)?.patch })),
    photos: photos.map((p) => ({ ...p, ...first.photoUpdates.find((u) => u.id === p.id)?.patch })),
  };
  const second = planClaim({ ...applied, ownerClaim: CLAIM, userId: 'u1' });
  assert.equal(second.albumUpdates.length, 0);
  assert.equal(second.photoUpdates.length, 0);
});

test('planClaim with no signed-in user changes nothing', () => {
  const plan = planClaim({ albums: [{ id: 'a1', owner_claim: CLAIM }], photos: [], ownerClaim: CLAIM, userId: null });
  assert.equal(plan.albumUpdates.length, 0);
});
