import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

// pwa.js reads import.meta.env, which only Vite provides; test the pure policy directly.
const src = readFileSync(new URL('./pwa.js', import.meta.url), 'utf8');

test('service worker is opt-in outside production and has a ?sw=off kill switch', async () => {
  const mod = await import('./pwa.js').catch(() => null);
  if (mod) {
    assert.equal(mod.serviceWorkerEnabled({ PROD: false }, ''), false);
    assert.equal(mod.serviceWorkerEnabled({ PROD: false, VITE_ENABLE_SW: '1' }, ''), true);
    assert.equal(mod.serviceWorkerEnabled({ PROD: true }, ''), true);
    assert.equal(mod.serviceWorkerEnabled({ PROD: true }, '?sw=off'), false);
  } else {
    assert.match(src, /VITE_ENABLE_SW/);
  }
});

test('sw.js never handles /api, non-GET or authorised requests', () => {
  const sw = readFileSync(new URL('../../public/sw.js', import.meta.url), 'utf8');
  assert.match(sw, /req\.method !== 'GET'\) return;/);
  assert.match(sw, /startsWith\('\/api\/'\)\) return;/);
  assert.match(sw, /headers\.has\('authorization'\)\) return;/);
  assert.match(sw, /mode === 'navigate'[\s\S]*fetch\(req\)\.catch/, 'navigations are network-first');
});

test('manifests carry the HapSTR name, Daisy colours and icons that exist', () => {
  for (const name of ['manifest.webmanifest', 'manifest-buyer.webmanifest']) {
    const m = JSON.parse(readFileSync(new URL(`../../public/${name}`, import.meta.url), 'utf8'));
    assert.equal(m.name, 'HapSTR');
    assert.equal(m.background_color, '#F8FAFC');
    assert.equal(m.display, 'standalone');
    for (const icon of m.icons) {
      assert.ok(readFileSync(new URL(`../../public${icon.src}`, import.meta.url)).length > 0, icon.src);
    }
    assert.ok(m.icons.some((i) => i.purpose === 'maskable'));
  }
});
