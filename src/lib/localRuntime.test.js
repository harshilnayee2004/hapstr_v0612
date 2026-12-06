import { test } from 'node:test';
import assert from 'node:assert/strict';
import { isLocalHostname, isTelemetryAllowed } from './localRuntime.js';
import { isAdminLocalPreviewEnabled } from './adminLocalPreview.js';

test('local hosts are detected', () => {
  for (const h of ['localhost', '127.0.0.1', '0.0.0.0', '[::1]', 'app.localhost', 'LOCALHOST']) {
    assert.equal(isLocalHostname(h), true, h);
  }
});

test('production hosts keep telemetry on', () => {
  for (const h of ['hapstr-intent-atlas.base44.app', 'hapstr.xyz', 'www.hapstr.xyz', 'localhost.example.com']) {
    assert.equal(isTelemetryAllowed({ hostname: h }), true, h);
  }
  assert.equal(isTelemetryAllowed({ hostname: '127.0.0.1' }), false);
  assert.equal(isTelemetryAllowed({ hostname: 'localhost' }), false);
});

test('admin local preview needs DEV + explicit flag + localhost', () => {
  assert.equal(isAdminLocalPreviewEnabled({ isDev: true, flag: undefined, hostname: 'localhost' }), false);
  assert.equal(isAdminLocalPreviewEnabled({ isDev: true, flag: 'true', hostname: 'localhost' }), true);
  assert.equal(isAdminLocalPreviewEnabled({ isDev: false, flag: 'true', hostname: 'localhost' }), false);
  assert.equal(isAdminLocalPreviewEnabled({ isDev: true, flag: 'true', hostname: 'hapstr.xyz' }), false);
});
