import test from 'node:test';
import assert from 'node:assert/strict';
import { getBackAction } from '../back-navigation-utils.mjs';

test('back closes the top-level modal before other UI layers', () => {
  assert.equal(getBackAction({ modalOpen: true, sidebarOpen: true }), 'close-modal');
});

test('back closes search before the sidebar', () => {
  assert.equal(getBackAction({ searchOpen: true, sidebarOpen: true }), 'close-search');
});

test('back closes the sidebar when it is the only open layer', () => {
  assert.equal(getBackAction({ sidebarOpen: true }), 'close-sidebar');
});

test('back closes an open context menu', () => {
  assert.equal(getBackAction({ contextMenuOpen: true }), 'close-context-menu');
});

test('back is left to Android/browser when no transient UI is open', () => {
  assert.equal(getBackAction({}), 'exit');
});
