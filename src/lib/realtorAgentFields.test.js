import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  agentFieldsFromUser,
  isScrapedMlsAgentLicense,
  isScrapedMlsAgentPhone,
  mergeAgentFieldsWithProfile,
  mergeAgentFieldsFromShowcase,
} from './realtorAgentFields.js';

test('agentFieldsFromUser maps phone realtor_license_info avatar_url', () => {
  const fields = agentFieldsFromUser({
    full_name: 'Bidu Realtor',
    email: 'bidu@broker.com',
    phone: '555-0100',
    realtor_license_info: 'DRE #1',
    avatar_url: 'https://files.base44.com/me.jpg',
  });
  assert.equal(fields.realtor_name, 'Bidu Realtor');
  assert.equal(fields.realtor_email, 'bidu@broker.com');
  assert.equal(fields.realtor_phone, '555-0100');
  assert.equal(fields.realtor_license_info, 'DRE #1');
  assert.equal(fields.realtor_photo_url, 'https://files.base44.com/me.jpg');
});

test('mergeAgentFieldsWithProfile ignores prior showcase / MLS agent fields', () => {
  const merged = mergeAgentFieldsWithProfile(
    { realtor_name: '', realtor_email: '', realtor_phone: '', realtor_license_info: '', realtor_photo_url: '' },
    { full_name: 'Me', email: 'me@hapstr.com', avatar_url: 'https://files.base44.com/a.jpg' },
    { realtor_phone: '(415) 205-6312', realtor_license_info: 'DRE #01382609 — Compass', realtor_photo_url: 'https://ssl.cdn-redfin.com/x.jpg' },
  );
  assert.equal(merged.realtor_name, 'Me');
  assert.equal(merged.realtor_phone, '');
  assert.equal(merged.realtor_license_info, '');
  assert.equal(merged.realtor_photo_url, 'https://files.base44.com/a.jpg');
});

test('mergeAgentFieldsFromShowcase is a no-op (never copies MLS agent)', () => {
  const base = agentFieldsFromUser({ phone: '111', realtor_license_info: 'A', avatar_url: 'https://x/a.jpg' });
  const merged = mergeAgentFieldsFromShowcase(base, { realtor_phone: '999', realtor_license_info: 'B' });
  assert.equal(merged.realtor_phone, '111');
  assert.equal(merged.realtor_license_info, 'A');
});

test('agentFieldsFromUser scrubs known scraped MLS phone and license off User', () => {
  const fields = agentFieldsFromUser({
    full_name: 'Me',
    email: 'me@x.com',
    phone: '(415) 205-6312',
    realtor_license_info: 'DRE #01382609 — Compass',
    avatar_url: 'https://ssl.cdn-redfin.com/photo/1/bigphoto/187/41151187_0.jpg',
  });
  assert.equal(fields.realtor_phone, '');
  assert.equal(fields.realtor_license_info, '');
  assert.equal(fields.realtor_photo_url, '');
  assert.equal(isScrapedMlsAgentPhone('(415) 205-6312'), true);
  assert.equal(isScrapedMlsAgentLicense('DRE #01382609 — Compass'), true);
});
