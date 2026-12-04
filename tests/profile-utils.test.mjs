import test from 'node:test';
import assert from 'node:assert/strict';
import { normalizeImportedProfile } from '../profile-utils.mjs';

test('accepts a valid local profile and trims its display name', () => {
  assert.deepEqual(normalizeImportedProfile({name:'  Jay Shree Ram  ',language:'हिन्दी',style:'Detailed'}), {
    name:'Jay Shree Ram',language:'हिन्दी',style:'Detailed'
  });
});

test('limits imported display names to forty characters', () => {
  const result = normalizeImportedProfile({name:'A'.repeat(60),language:'Auto',style:'Balanced'});
  assert.equal(result.name.length, 40);
});

test('rejects missing, malformed, or unsupported profile values', () => {
  assert.equal(normalizeImportedProfile(null), null);
  assert.equal(normalizeImportedProfile([]), null);
  assert.equal(normalizeImportedProfile({name:' ',language:'Auto',style:'Balanced'}), null);
  assert.equal(normalizeImportedProfile({name:'Name',language:'Klingon',style:'Balanced'}), null);
  assert.equal(normalizeImportedProfile({name:'Name',language:'Auto',style:'Extreme'}), null);
});
