import test from 'node:test';
import assert from 'node:assert/strict';
import { checksumRecoveryData, createRecoveryEnvelope, inspectRecoveryEnvelope } from '../storage-recovery.mjs';

const backup = {
  format: 'chta-gjk-local-backup',
  version: 2,
  exportedAt: '2026-12-04T00:00:00.000Z',
  folders: [{ id: 'f1', name: 'Work' }],
  chats: [{ id: 'c1', title: 'Notes', messages: [{ role: 'user', text: 'Keep this' }] }]
};

test('creates a verifiable recovery envelope with detached backup data', () => {
  const envelope = createRecoveryEnvelope(backup, 1234);
  assert.equal(envelope.id, 'recovery-ya');
  assert.deepEqual(inspectRecoveryEnvelope(envelope), { id: 'recovery-ya', createdAt: 1234, chatCount: 1 });
  envelope.data.chats[0].title = 'Changed';
  assert.equal(backup.chats[0].title, 'Notes');
});

test('rejects malformed and tampered recovery envelopes', () => {
  const envelope = createRecoveryEnvelope(backup, 1234);
  assert.equal(inspectRecoveryEnvelope(null), null);
  assert.equal(inspectRecoveryEnvelope({ ...envelope, checksum: 'bad' }), null);
  const tampered = structuredClone(envelope);
  tampered.data.chats[0].messages[0].text = 'Corrupted';
  assert.equal(inspectRecoveryEnvelope(tampered), null);
  assert.equal(createRecoveryEnvelope({ format: 'other', chats: [] }, 1234), null);
  assert.equal(createRecoveryEnvelope({ format: 'chta-gjk-local-backup', chats: [] }, NaN), null);
});

test('checksum is stable across object key order and changes when content changes', () => {
  assert.equal(checksumRecoveryData({ a: 1, b: { c: 2 } }), checksumRecoveryData({ b: { c: 2 }, a: 1 }));
  assert.notEqual(checksumRecoveryData({ a: 1 }), checksumRecoveryData({ a: 2 }));
});
