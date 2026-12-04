import test from 'node:test';
import assert from 'node:assert/strict';
import { analyzeRecoveryRecords, createRecoveryEnvelope } from '../storage-recovery.mjs';

const backup = { format: 'chta-gjk-local-backup', version: 2, chats: [{ id: 'chat-1', messages: [] }] };

test('reports verified, corrupted and duplicate recovery snapshots', () => {
  const first = createRecoveryEnvelope(backup, 100);
  const duplicate = createRecoveryEnvelope(backup, 200);
  const corrupted = { ...createRecoveryEnvelope(backup, 300), checksum: 'invalid' };
  const health = analyzeRecoveryRecords([first, duplicate, corrupted]);
  assert.deepEqual(health, {
    totalSnapshots: 3,
    verifiedSnapshots: 2,
    corruptedSnapshots: 1,
    duplicateGroups: 1,
    duplicateSnapshots: 1,
    latestSnapshotAt: 200
  });
});

test('handles empty and malformed record collections safely', () => {
  assert.deepEqual(analyzeRecoveryRecords(null), {
    totalSnapshots: 0,
    verifiedSnapshots: 0,
    corruptedSnapshots: 0,
    duplicateGroups: 0,
    duplicateSnapshots: 0,
    latestSnapshotAt: null
  });
});
