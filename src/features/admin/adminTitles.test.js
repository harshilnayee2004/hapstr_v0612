import { test } from 'node:test';
import assert from 'node:assert/strict';
import { adminDocumentTitle, adminTitleLabel } from './adminTitles.js';

test('known admin pages keep their tab titles', () => {
  assert.equal(adminDocumentTitle('/admin'), 'Admin · HapSTR');
  assert.equal(adminDocumentTitle('/admin/users'), 'Users · Admin · HapSTR');
  assert.equal(adminDocumentTitle('/admin/users/abc123'), 'User profile · Admin · HapSTR');
  assert.equal(adminDocumentTitle('/admin/settings/internal/'), 'Internal accounts · Admin · HapSTR');
});

test('an unknown /admin/... path is titled "Page not found", not the dashboard', () => {
  assert.equal(adminTitleLabel('/admin/does-not-exist'), 'Page not found');
  assert.equal(adminDocumentTitle('/admin/nope/deeper'), 'Page not found · Admin · HapSTR');
});
