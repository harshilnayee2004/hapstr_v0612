import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  getRouteMeta,
  getBackTarget,
  activeTabId,
  isNavItemActive,
  documentTitleFor,
  workspaceOf,
  REALTOR_TABS,
  BUYER_TABS,
  REALTOR_MORE,
  BUYER_MORE,
} from './workspaceRoutes.js';

test('tab roots have no parent and are marked as roots', () => {
  for (const tab of [...REALTOR_TABS, ...BUYER_TABS]) {
    const meta = getRouteMeta(tab.path);
    assert.ok(meta, `missing meta for ${tab.path}`);
    assert.equal(meta.isTabRoot, true, tab.path);
    assert.equal(meta.tab, tab.id, tab.path);
  }
});

test('every secondary page has a parent (no dead ends)', () => {
  for (const item of [...REALTOR_MORE, ...BUYER_MORE]) {
    const meta = getRouteMeta(item.path);
    assert.ok(meta, `missing meta for ${item.path}`);
    assert.ok(meta.parent, `no parent for ${item.path}`);
    assert.ok(getRouteMeta(meta.parent), `parent of ${item.path} is not a workspace page`);
  }
});

test('detail pages go back to their list', () => {
  assert.equal(getBackTarget('/app/open-houses/abc123'), '/app/open-houses');
  assert.equal(getBackTarget('/app/settings'), '/app');
  assert.equal(getBackTarget('/my-properties/offer'), '/my-properties/compare');
  assert.equal(getBackTarget('/app/unknown/page'), '/app');
  assert.equal(getBackTarget('/my-properties/nope'), '/my-properties/dashboard');
  assert.equal(getBackTarget('/login'), '/');
});

test('trailing slashes and query strings are ignored', () => {
  assert.equal(getRouteMeta('/app/listings/')?.title, 'Listings');
  assert.equal(getRouteMeta('/app/listings?upload=1')?.title, 'Listings');
});

test('active tab follows detail pages', () => {
  assert.equal(activeTabId('/app/open-houses/xyz'), 'open-houses');
  assert.equal(activeTabId('/app/analytics'), 'more');
  assert.equal(activeTabId('/my-properties/map'), 'more');
  assert.equal(isNavItemActive('/app/listings', REALTOR_TABS[0]), false, 'Home tab is exact');
  assert.equal(isNavItemActive('/app', REALTOR_TABS[0]), true);
  assert.equal(isNavItemActive('/app/listings-old', REALTOR_TABS[1]), false, 'prefix needs a slash');
});

test('document titles name the page', () => {
  assert.equal(documentTitleFor('/app/listings'), 'Listings · HapSTR');
  assert.equal(documentTitleFor('/my-properties/collect'), 'Browse · HapSTR');
  assert.equal(documentTitleFor('/somewhere'), 'HapSTR');
});

test('workspace detection', () => {
  assert.equal(workspaceOf('/app'), 'realtor');
  assert.equal(workspaceOf('/app/messages'), 'realtor');
  assert.equal(workspaceOf('/apple'), null);
  assert.equal(workspaceOf('/my-properties/dashboard'), 'buyer');
  assert.equal(workspaceOf('/admin'), null);
});

test('chat screens hide the phone top bar', () => {
  assert.equal(getRouteMeta('/app/messages')?.hideTopBar, true);
  assert.equal(getRouteMeta('/my-properties/messages')?.hideTopBar, true);
});
