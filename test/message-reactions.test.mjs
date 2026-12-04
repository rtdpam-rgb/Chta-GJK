import test from 'node:test';
import assert from 'node:assert/strict';
import { MESSAGE_REACTIONS, toggleReaction } from '../reaction-utils.mjs';

test('reaction choices are a small supported emoji set', () => {
  assert.deepEqual(MESSAGE_REACTIONS, ['👍', '❤️', '😂', '😮', '🎉']);
});

test('selecting a reaction adds it and selecting it again removes it', () => {
  assert.equal(toggleReaction('', '👍'), '👍');
  assert.equal(toggleReaction('👍', '👍'), '');
});

test('choosing a different reaction replaces the previous reaction', () => {
  assert.equal(toggleReaction('👍', '❤️'), '❤️');
});

test('unsupported reaction values do not change the current reaction', () => {
  assert.equal(toggleReaction('👍', '🔥'), '👍');
  assert.equal(toggleReaction('', '🔥'), '');
});

import { normalizeReaction } from '../reaction-utils.mjs';

test('normalizing persisted reactions accepts supported emoji only', () => {
  assert.equal(normalizeReaction('❤️'), '❤️');
  assert.equal(normalizeReaction('🔥'), '');
  assert.equal(normalizeReaction(undefined), '');
});
