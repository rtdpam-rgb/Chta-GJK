import test from 'node:test';
import assert from 'node:assert/strict';
import { removeItemAfterSuccessfulWrite } from '../storage-utils.mjs';

test('keeps the original items when storage rejects an update', () => {
  const items = [{ id: 'a' }, { id: 'b' }];
  const result = removeItemAfterSuccessfulWrite(items, 0, () => false);
  assert.equal(result, null);
  assert.deepEqual(items, [{ id: 'a' }, { id: 'b' }]);
});

test('returns the removed item only after storage accepts the update', () => {
  const items = [{ id: 'a' }, { id: 'b' }];
  let saved;
  const result = removeItemAfterSuccessfulWrite(items, 1, next => {
    saved = next;
    return true;
  });
  assert.deepEqual(result, { item: { id: 'b' }, items: [{ id: 'a' }] });
  assert.deepEqual(saved, [{ id: 'a' }]);
  assert.deepEqual(items, [{ id: 'a' }, { id: 'b' }]);
});

test('rejects invalid item indexes without writing', () => {
  let called = false;
  assert.equal(removeItemAfterSuccessfulWrite([], 0, () => { called = true; return true; }), null);
  assert.equal(called, false);
});

import { isRelevantStorageEvent } from '../storage-utils.mjs';

test('matches changes to the requested storage key', () => {
  assert.equal(isRelevantStorageEvent({ key: 'trash-key' }, 'trash-key'), true);
  assert.equal(isRelevantStorageEvent({ key: 'other-key' }, 'trash-key'), false);
});

test('matches a storage clear event and ignores missing events', () => {
  assert.equal(isRelevantStorageEvent({ key: null }, 'trash-key'), true);
  assert.equal(isRelevantStorageEvent(null, 'trash-key'), false);
});
