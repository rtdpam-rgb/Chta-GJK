import test from 'node:test';
import assert from 'node:assert/strict';
import { analyzeRecoveryRecords, assessRecoverySnapshotQuality, decideRecoverySnapshotSchedule, assessRecoveryMonitorStatus, assessRecoveryRestoreProtection, compareRecoveryBackups, createRecoveryEnvelope, inspectRecoveryEnvelope, planRecoveryRepair } from '../storage-recovery.mjs';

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

test('repair plan removes corruption and duplicate content but keeps newest valid snapshot', () => {
  const older = createRecoveryEnvelope(backup, 100);
  const newerDuplicate = createRecoveryEnvelope(backup, 200);
  const distinct = createRecoveryEnvelope({ ...backup, chats: [{ id: 'chat-2', messages: [] }] }, 150);
  const corrupted = { ...createRecoveryEnvelope(backup, 300), checksum: 'broken' };
  const plan = planRecoveryRepair([older, newerDuplicate, distinct, corrupted]);
  assert.deepEqual(plan.keepIds, [newerDuplicate.id, distinct.id]);
  assert.deepEqual(plan.removeIds, [corrupted.id, older.id]);
  assert.equal(plan.corruptedRemoved, 1);
  assert.equal(plan.duplicatesRemoved, 1);
  assert.equal(plan.excessRemoved, 0);
});

test('repair plan enforces snapshot retention limit', () => {
  const records = Array.from({ length: 7 }, (_, index) =>
    createRecoveryEnvelope({ ...backup, chats: [{ id: 'chat-' + index, messages: [] }] }, index + 1));
  const plan = planRecoveryRepair(records, 5);
  assert.equal(plan.keepIds.length, 5);
  assert.equal(plan.excessRemoved, 2);
});

test('verified recovery history exposes only integrity-checked snapshot metadata', () => {
  const snapshot = createRecoveryEnvelope({ ...backup, chats: [{ id: 'chat-a', messages: [] }, { id: 'chat-b', messages: [] }] }, 1234);
  assert.deepEqual(inspectRecoveryEnvelope(snapshot), { id: snapshot.id, createdAt: 1234, chatCount: 2 });
  assert.equal(inspectRecoveryEnvelope({ ...snapshot, checksum: 'tampered' }), null);
});

test('recovery preview compares chat identity, folders and message totals without changing data', () => {
  const current = {
    folders: [{ id: 'f1' }],
    chats: [
      { id: 'same', messages: [{}, {}] },
      { id: 'current-only', messages: [{}] }
    ]
  };
  const recovery = {
    folders: [{ id: 'f1' }, { id: 'f2' }],
    chats: [
      { id: 'same', messages: [{}] },
      { id: 'recovery-only', messages: [{}, {}, {}] }
    ]
  };
  assert.deepEqual(compareRecoveryBackups(current, recovery), {
    currentChats: 2, recoveryChats: 2, sharedChats: 1,
    onlyInCurrent: 1, onlyInRecovery: 1,
    currentFolders: 1, recoveryFolders: 2,
    currentMessages: 3, recoveryMessages: 4
  });
  assert.equal(current.chats.length, 2);
});


test('older recovery snapshots require an explicit typed confirmation', () => {
  const snapshots = [
    { id: 'newest', createdAt: 300, chatCount: 2 },
    { id: 'older', createdAt: 100, chatCount: 1 }
  ];
  assert.deepEqual(assessRecoveryRestoreProtection(snapshots[1], snapshots), {
    selectedSnapshotAt: 100,
    latestSnapshotAt: 300,
    isLatest: false,
    isOlderThanLatest: true,
    requiresTypedConfirmation: true,
    confirmationPhrase: 'RESTORE'
  });
  assert.equal(assessRecoveryRestoreProtection(snapshots[0], snapshots).requiresTypedConfirmation, false);
  assert.equal(assessRecoveryRestoreProtection(null, snapshots).isLatest, false);
});

test('recovery monitor classifies unavailable, damaged, low and healthy storage', () => {
  assert.equal(assessRecoveryMonitorStatus({available:false}).level, 'critical');
  assert.equal(assessRecoveryMonitorStatus({available:true,verifiedSnapshots:2,corruptedSnapshots:1,duplicateSnapshots:0}).level, 'critical');
  assert.equal(assessRecoveryMonitorStatus({available:true,verifiedSnapshots:2,corruptedSnapshots:0,duplicateSnapshots:1}).level, 'warning');
  assert.equal(assessRecoveryMonitorStatus({available:true,verifiedSnapshots:0,corruptedSnapshots:0,duplicateSnapshots:0}).level, 'warning');
  assert.equal(assessRecoveryMonitorStatus({available:true,verifiedSnapshots:1,corruptedSnapshots:0,duplicateSnapshots:0}).level, 'warning');
  const healthy = assessRecoveryMonitorStatus({available:true,verifiedSnapshots:4,corruptedSnapshots:0,duplicateSnapshots:0});
  assert.equal(healthy.level, 'healthy');
  assert.match(healthy.message, /4 verified/);
});

test('recovery scheduler debounces unchanged data and respects the minimum interval', () => {
  assert.deepEqual(decideRecoverySnapshotSchedule({lastSnapshotAt:null,now:1000,contentChanged:true,minIntervalMs:60000}), {shouldSave:true,delayMs:0});
  assert.deepEqual(decideRecoverySnapshotSchedule({lastSnapshotAt:1000,now:2000,contentChanged:true,minIntervalMs:60000}), {shouldSave:false,delayMs:59000});
  assert.deepEqual(decideRecoverySnapshotSchedule({lastSnapshotAt:1000,now:61000,contentChanged:true,minIntervalMs:60000}), {shouldSave:true,delayMs:0});
  assert.deepEqual(decideRecoverySnapshotSchedule({lastSnapshotAt:1000,now:61000,contentChanged:false,minIntervalMs:60000}), {shouldSave:false,delayMs:0});
});

test('scores verified recovery snapshots by integrity, content and freshness', () => {
  const richBackup = {
    format: 'chta-gjk-local-backup',
    chats: Array.from({length:5}, (_, index) => ({
      id: 'chat-' + index,
      messages: Array.from({length:10}, () => ({text:'saved'}))
    }))
  };
  const recent = assessRecoverySnapshotQuality({backup:richBackup,createdAt:900,integrityVerified:true},1000);
  assert.equal(recent.score,100);
  assert.equal(recent.grade,'excellent');
  assert.equal(recent.messageCount,50);
  const old = assessRecoverySnapshotQuality({backup:richBackup,createdAt:1,integrityVerified:true},3_000_000_000);
  assert.equal(old.score,92);
  assert.equal(old.grade,'excellent');
  const invalid = assessRecoverySnapshotQuality({backup:richBackup,createdAt:900,integrityVerified:false},1000);
  assert.equal(invalid.score,0);
  assert.equal(invalid.grade,'invalid');
});

test('quality scoring handles empty but structurally valid recovery backups', () => {
  const result = assessRecoverySnapshotQuality({
    backup:{format:'chta-gjk-local-backup',chats:[]},
    createdAt:100,
    integrityVerified:true
  },200);
  assert.equal(result.grade,'fair');
  assert.equal(result.chatCount,0);
  assert.equal(result.messageCount,0);
});
