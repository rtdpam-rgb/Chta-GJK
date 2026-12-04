const DB_NAME = 'chta-gjk-recovery';
const DB_VERSION = 1;
const STORE_NAME = 'snapshots';
const MAX_SNAPSHOTS = 5;

function stableStringify(value) {
  if (Array.isArray(value)) return '[' + value.map(stableStringify).join(',') + ']';
  if (value && typeof value === 'object') {
    return '{' + Object.keys(value).sort().map(key => JSON.stringify(key) + ':' + stableStringify(value[key])).join(',') + '}';
  }
  return JSON.stringify(value);
}

export function decideRecoverySnapshotSchedule({ lastSnapshotAt = null, now = Date.now(), contentChanged = true, minIntervalMs = 60_000 } = {}) {
  if (!contentChanged || !Number.isFinite(now) || !Number.isFinite(minIntervalMs) || minIntervalMs < 0) {
    return { shouldSave: false, delayMs: 0 };
  }
  if (!Number.isFinite(lastSnapshotAt)) return { shouldSave: true, delayMs: 0 };
  const delayMs = Math.max(0, minIntervalMs - Math.max(0, now - lastSnapshotAt));
  return { shouldSave: delayMs === 0, delayMs };
}

export function assessRecoverySnapshotQuality({ backup, createdAt, integrityVerified = true } = {}, now = Date.now()) {
  const validDate = Number.isFinite(createdAt) && Number.isFinite(now);
  const validBackup = backup && typeof backup === 'object' &&
    backup.format === 'chta-gjk-local-backup' && Array.isArray(backup.chats);
  if (!integrityVerified || !validDate || !validBackup) {
    return { score: 0, grade: 'invalid', label: 'Not verified', chatCount: 0, messageCount: 0, reasons: ['Integrity or backup structure could not be verified.'] };
  }
  const chats = backup.chats;
  const chatCount = chats.filter(chat => chat && typeof chat === 'object' && typeof chat.id === 'string').length;
  const messageCount = chats.reduce((total, chat) => total + (Array.isArray(chat?.messages) ? chat.messages.length : 0), 0);
  const ageMs = Math.max(0, now - createdAt);
  const integrityPoints = 40;
  const structurePoints = 20;
  const chatPoints = Math.round(Math.min(chatCount, 5) / 5 * 15);
  const messagePoints = Math.round(Math.min(messageCount, 50) / 50 * 15);
  const freshnessPoints = ageMs <= 86_400_000 ? 10 : ageMs <= 604_800_000 ? 8 : ageMs <= 2_592_000_000 ? 5 : 2;
  const score = integrityPoints + structurePoints + chatPoints + messagePoints + freshnessPoints;
  const grade = score >= 90 ? 'excellent' : score >= 80 ? 'good' : score >= 60 ? 'fair' : 'low';
  const reasons = [
    'Checksum verified.',
    chatCount ? chatCount + ' valid chat record(s).' : 'No valid chat records found.',
    messageCount ? messageCount + ' saved message(s).' : 'No saved messages in this snapshot.',
    freshnessPoints === 10 ? 'Snapshot is recent (within 24 hours).' : freshnessPoints >= 5 ? 'Snapshot is older; a newer recovery point may be preferable.' : 'Snapshot is more than 30 days old.'
  ];
  return { score, grade, label: grade[0].toUpperCase() + grade.slice(1), chatCount, messageCount, createdAt, reasons };
}

export function recommendRecoverySnapshot(snapshots, currentBackup, now = Date.now()) {
  const items = Array.isArray(snapshots) ? snapshots : [];
  if (!Number.isFinite(now)) return { recommended: null, alternatives: [], candidates: [] };
  const candidates = items.flatMap(item => {
    if (!item || typeof item.id !== 'string' || !item.id || !Number.isFinite(item.createdAt) ||
        item.integrityVerified === false || !item.backup) return [];
    const quality = item.quality || assessRecoverySnapshotQuality({ backup: item.backup, createdAt: item.createdAt, integrityVerified: true }, now);
    if (!quality || quality.grade === 'invalid' || !Number.isFinite(quality.score)) return [];
    const comparison = compareRecoveryBackups(currentBackup, item.backup);
    const ageMs = Math.max(0, now - item.createdAt);
    const freshnessScore = ageMs <= 86400000 ? 100 : ageMs <= 604800000 ? 85 : ageMs <= 2592000000 ? 65 : 35;
    const overlapScore = comparison.currentChats > 0 ? Math.round(comparison.sharedChats / comparison.currentChats * 100) : 50;
    const score = Math.round(quality.score * 0.6 + freshnessScore * 0.15 + overlapScore * 0.25);
    const reasons = [
      'Snapshot quality: ' + quality.score + '/100 (' + quality.label + ').',
      freshnessScore >= 85 ? 'Recovery point is recent.' : 'Recovery point is older; check its contents before restoring.',
      comparison.currentChats > 0 ? comparison.sharedChats + ' of ' + comparison.currentChats + ' current chat(s) are represented.' : 'No current chats are available for an overlap comparison.'
    ];
    if (comparison.onlyInCurrent > 0) reasons.push(comparison.onlyInCurrent + ' current chat(s) are absent from this snapshot.');
    if (comparison.onlyInRecovery > 0) reasons.push(comparison.onlyInRecovery + ' chat(s) exist only in this snapshot.');
    return [{ id:item.id, createdAt:item.createdAt, score, qualityScore:quality.score, grade:quality.grade,
      chatCount:quality.chatCount, messageCount:quality.messageCount, comparison, reasons }];
  }).sort((a,b) => b.score-a.score || b.createdAt-a.createdAt);
  return { recommended:candidates[0] || null, alternatives:candidates.slice(1,3), candidates };
}

export function buildRecoverySnapshotTimeline(snapshots) {
  const items = (Array.isArray(snapshots) ? snapshots : [])
    .filter(item => item && typeof item.id === 'string' && item.id &&
      Number.isFinite(item.createdAt) && item.integrityVerified !== false && item.backup &&
      Array.isArray(item.backup.chats))
    .sort((a, b) => a.createdAt - b.createdAt || a.id.localeCompare(b.id));
  const seen = new Set();
  const timeline = [];
  for (const item of items) {
    if (seen.has(item.id)) continue;
    seen.add(item.id);
    const previous = timeline[timeline.length - 1];
    if (!previous) {
      timeline.push({ id:item.id, createdAt:item.createdAt, chatCount:item.backup.chats.length,
        messageCount:item.backup.chats.reduce((n, chat) => n + (Array.isArray(chat?.messages) ? chat.messages.length : 0), 0),
        folderCount:Array.isArray(item.backup.folders) ? item.backup.folders.length : 0,
        baseline:true, changes:null, backup:item.backup });
      continue;
    }
    const comparison = compareRecoveryBackups(previous.backup, item.backup);
    const previousIds = new Set(previous.backup.chats.map(chat => chat?.id).filter(id => typeof id === 'string' && id));
    const currentIds = new Set(item.backup.chats.map(chat => chat?.id).filter(id => typeof id === 'string' && id));
    const addedChatIds = [...currentIds].filter(id => !previousIds.has(id));
    const removedChatIds = [...previousIds].filter(id => !currentIds.has(id));
    const entry = {
      id:item.id, createdAt:item.createdAt, chatCount:item.backup.chats.length,
      messageCount:comparison.recoveryMessages,
      folderCount:Array.isArray(item.backup.folders) ? item.backup.folders.length : 0,
      baseline:false,
      changes:{ addedChatIds, removedChatIds,
        messageDelta:comparison.recoveryMessages - comparison.currentMessages,
        folderDelta:comparison.recoveryFolders - comparison.currentFolders,
        addedChats:addedChatIds.length, removedChats:removedChatIds.length }
    };
    timeline.push({ ...entry, backup:item.backup });
  }
  return timeline.map(({backup, ...entry}) => entry).reverse();
}

export function checksumRecoveryData(data) {
  const input = stableStringify(data);
  let hash = 2166136261;
  for (let index = 0; index < input.length; index++) {
    hash ^= input.charCodeAt(index);
    hash = Math.imul(hash, 16777619);
  }
  return (hash >>> 0).toString(16).padStart(8, '0');
}

function recoveryContentChecksum(data) {
  const { exportedAt, ...content } = data || {};
  return checksumRecoveryData(content);
}

export function createRecoveryEnvelope(backup, createdAt = Date.now()) {
  if (!backup || typeof backup !== 'object' || Array.isArray(backup) ||
      backup.format !== 'chta-gjk-local-backup' || !Array.isArray(backup.chats) ||
      !Number.isFinite(createdAt)) return null;
  const data = JSON.parse(JSON.stringify(backup));
  return { id: 'recovery-' + createdAt.toString(36), createdAt, checksum: checksumRecoveryData(data), data };
}

export function inspectRecoveryEnvelope(envelope) {
  if (!envelope || typeof envelope !== 'object' || Array.isArray(envelope) ||
      typeof envelope.id !== 'string' || !Number.isFinite(envelope.createdAt) ||
      typeof envelope.checksum !== 'string' || !envelope.data ||
      envelope.data.format !== 'chta-gjk-local-backup' || !Array.isArray(envelope.data.chats)) return null;
  if (checksumRecoveryData(envelope.data) !== envelope.checksum) return null;
  return { id: envelope.id, createdAt: envelope.createdAt, chatCount: envelope.data.chats.length };
}

function openRecoveryDatabase(indexedDB = globalThis.indexedDB) {
  if (!indexedDB || typeof indexedDB.open !== 'function') return Promise.reject(new Error('IndexedDB unavailable'));
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, DB_VERSION);
    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains(STORE_NAME)) db.createObjectStore(STORE_NAME, { keyPath: 'id' });
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error || new Error('Could not open recovery storage'));
    request.onblocked = () => reject(new Error('Recovery storage upgrade is blocked'));
  });
}

export async function saveRecoverySnapshot(backup, options = {}) {
  const envelope = createRecoveryEnvelope(backup, options.createdAt ?? Date.now());
  if (!envelope) return false;
  let db;
  try {
    db = await openRecoveryDatabase(options.indexedDB);
    const saved = await new Promise((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      const store = tx.objectStore(STORE_NAME);
      let saved = false;
      const all = store.getAll();
      all.onsuccess = () => {
        const records = all.result;
        const duplicate = records.some(item => inspectRecoveryEnvelope(item) && recoveryContentChecksum(item.data) === recoveryContentChecksum(envelope.data));
        if (!duplicate) {
          store.put(envelope);
          saved = true;
        }
        const valid = (duplicate ? records : [...records, envelope])
          .filter(item => inspectRecoveryEnvelope(item))
          .sort((a, b) => b.createdAt - a.createdAt);
        valid.slice(MAX_SNAPSHOTS).forEach(item => store.delete(item.id));
      };
      tx.oncomplete = () => resolve(saved);
      tx.onerror = () => reject(tx.error || new Error('Could not save recovery snapshot'));
      tx.onabort = () => reject(tx.error || new Error('Recovery snapshot save aborted'));
    });
    return saved;
  } catch (_) {
    return false;
  } finally {
    db?.close();
  }
}

export async function listRecoverySnapshots(options = {}) {
  let db;
  try {
    db = await openRecoveryDatabase(options.indexedDB);
    const records = await new Promise((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readonly');
      const request = tx.objectStore(STORE_NAME).getAll();
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error || new Error('Could not read recovery snapshots'));
    });
    return records.filter(item => inspectRecoveryEnvelope(item))
      .sort((a, b) => b.createdAt - a.createdAt)
      .map(item => inspectRecoveryEnvelope(item));
  } catch (_) {
    return [];
  } finally {
    db?.close();
  }
}

export async function readLatestRecoverySnapshot(options = {}) {
  let db;
  try {
    db = await openRecoveryDatabase(options.indexedDB);
    const records = await new Promise((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readonly');
      const request = tx.objectStore(STORE_NAME).getAll();
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error || new Error('Could not read recovery snapshots'));
    });
    return records.filter(item => inspectRecoveryEnvelope(item))
      .sort((a, b) => b.createdAt - a.createdAt)[0]?.data || null;
  } catch (_) {
    return null;
  } finally {
    db?.close();
  }
}

export async function readRecoverySnapshotById(snapshotId, options = {}) {
  if (typeof snapshotId !== 'string' || !snapshotId) return null;
  let db;
  try {
    db = await openRecoveryDatabase(options.indexedDB);
    const record = await new Promise((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readonly');
      const request = tx.objectStore(STORE_NAME).get(snapshotId);
      request.onsuccess = () => resolve(request.result || null);
      request.onerror = () => reject(request.error || new Error('Could not read recovery snapshot'));
    });
    return inspectRecoveryEnvelope(record) ? record.data : null;
  } catch (_) { return null; }
  finally { db?.close(); }
}
export function compareRecoveryBackups(currentBackup, recoveryBackup) {
  const currentChats = Array.isArray(currentBackup?.chats) ? currentBackup.chats : [];
  const recoveryChats = Array.isArray(recoveryBackup?.chats) ? recoveryBackup.chats : [];
  const currentIds = new Set(currentChats.map(chat => chat?.id).filter(id => typeof id === 'string' && id));
  const recoveryIds = new Set(recoveryChats.map(chat => chat?.id).filter(id => typeof id === 'string' && id));
  let sharedChats = 0;
  for (const id of currentIds) if (recoveryIds.has(id)) sharedChats++;
  const countMessages = chats => chats.reduce((total, chat) => total + (Array.isArray(chat?.messages) ? chat.messages.length : 0), 0);
  return {
    currentChats: currentChats.length,
    recoveryChats: recoveryChats.length,
    sharedChats,
    onlyInCurrent: Math.max(0, currentIds.size - sharedChats),
    onlyInRecovery: Math.max(0, recoveryIds.size - sharedChats),
    currentFolders: Array.isArray(currentBackup?.folders) ? currentBackup.folders.length : 0,
    recoveryFolders: Array.isArray(recoveryBackup?.folders) ? recoveryBackup.folders.length : 0,
    currentMessages: countMessages(currentChats),
    recoveryMessages: countMessages(recoveryChats)
  };
}
export function assessRecoveryRestoreProtection(selectedSnapshot, snapshots) {
  const items = Array.isArray(snapshots) ? snapshots.filter(item =>
    item && typeof item.id === 'string' && Number.isFinite(item.createdAt)
  ) : [];
  const latest = items.reduce((best, item) => !best || item.createdAt > best.createdAt ? item : best, null);
  const selected = selectedSnapshot && Number.isFinite(selectedSnapshot.createdAt) ? selectedSnapshot : null;
  const isOlderThanLatest = Boolean(selected && latest && selected.createdAt < latest.createdAt);
  return {
    selectedSnapshotAt: selected?.createdAt ?? null,
    latestSnapshotAt: latest?.createdAt ?? null,
    isLatest: Boolean(selected && latest && selected.id === latest.id),
    isOlderThanLatest,
    requiresTypedConfirmation: isOlderThanLatest,
    confirmationPhrase: isOlderThanLatest ? 'RESTORE' : null
  };
}

export function assessRecoveryMonitorStatus(health) {
  if (!health || health.available !== true) {
    return { level: 'critical', title: 'Storage unavailable', message: 'Recovery storage could not be checked.', recommendation: 'Check browser storage permissions and available space.' };
  }
  const verified = Number.isFinite(health.verifiedSnapshots) ? health.verifiedSnapshots : 0;
  const corrupted = Number.isFinite(health.corruptedSnapshots) ? health.corruptedSnapshots : 0;
  const duplicates = Number.isFinite(health.duplicateSnapshots) ? health.duplicateSnapshots : 0;
  if (corrupted > 0) {
    return { level: 'critical', title: 'Corruption detected', message: corrupted + ' recovery snapshot(s) failed integrity checks.', recommendation: 'Review Storage Health, then use Storage Repair to remove damaged recovery records.' };
  }
  if (duplicates > 0) {
    return { level: 'warning', title: 'Duplicates detected', message: duplicates + ' duplicate recovery snapshot(s) found.', recommendation: 'Run Storage Repair to keep verified unique snapshots.' };
  }
  if (verified === 0) {
    return { level: 'warning', title: 'No recovery snapshots', message: 'No verified recovery snapshot is available.', recommendation: 'Keep the app open after making changes so automatic recovery can create a snapshot.' };
  }
  if (verified === 1) {
    return { level: 'warning', title: 'Low recovery coverage', message: 'Only one verified recovery snapshot is available.', recommendation: 'Continue using the app to build a recovery history.' };
  }
  return { level: 'healthy', title: 'Recovery storage healthy', message: verified + ' verified recovery snapshot(s); no integrity issues found.', recommendation: 'No action needed.' };
}

export function analyzeRecoveryRecords(records) {
  const items = Array.isArray(records) ? records : [];
  const verified = items.filter(item => inspectRecoveryEnvelope(item));
  const groups = new Map();
  verified.forEach(item => groups.set(item.checksum, (groups.get(item.checksum) || 0) + 1));
  const duplicateGroups = [...groups.values()].filter(count => count > 1).length;
  const duplicateSnapshots = [...groups.values()].reduce((sum, count) => sum + Math.max(0, count - 1), 0);
  return {
    totalSnapshots: items.length,
    verifiedSnapshots: verified.length,
    corruptedSnapshots: items.length - verified.length,
    duplicateGroups,
    duplicateSnapshots,
    latestSnapshotAt: verified.reduce((latest, item) => Math.max(latest, item.createdAt), 0) || null
  };
}

export async function getRecoveryStorageHealth(options = {}) {
  let db;
  try {
    db = await openRecoveryDatabase(options.indexedDB);
    const records = await new Promise((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readonly');
      const request = tx.objectStore(STORE_NAME).getAll();
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error || new Error('Could not inspect recovery storage'));
    });
    return { available: true, ...analyzeRecoveryRecords(records) };
  } catch (_) {
    return { available: false, totalSnapshots: 0, verifiedSnapshots: 0, corruptedSnapshots: 0, duplicateGroups: 0, duplicateSnapshots: 0, latestSnapshotAt: null };
  } finally {
    db?.close();
  }
}

export function planRecoveryRepair(records, limit = MAX_SNAPSHOTS) {
  const items = Array.isArray(records) ? records : [];
  const sorted = items.slice().sort((a, b) => (b?.createdAt || 0) - (a?.createdAt || 0));
  const seenChecksums = new Set();
  const keep = [];
  const removeIds = [];
  let corruptedRemoved = 0;
  let duplicatesRemoved = 0;
  let excessRemoved = 0;
  for (const item of sorted) {
    const valid = inspectRecoveryEnvelope(item);
    if (!valid) {
      if (typeof item?.id === 'string') removeIds.push(item.id);
      corruptedRemoved++;
      continue;
    }
    if (seenChecksums.has(item.checksum)) {
      removeIds.push(item.id);
      duplicatesRemoved++;
      continue;
    }
    seenChecksums.add(item.checksum);
    if (keep.length < limit) keep.push(item);
    else {
      removeIds.push(item.id);
      excessRemoved++;
    }
  }
  return { keepIds: keep.map(item => item.id), removeIds, corruptedRemoved, duplicatesRemoved, excessRemoved };
}

export async function repairRecoveryStorage(options = {}) {
  let db;
  try {
    db = await openRecoveryDatabase(options.indexedDB);
    const report = await new Promise((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      const store = tx.objectStore(STORE_NAME);
      const request = store.getAll();
      let result;
      request.onsuccess = () => {
        const plan = planRecoveryRepair(request.result);
        plan.removeIds.forEach(id => store.delete(id));
        result = { available: true, removed: plan.removeIds.length, ...plan };
      };
      request.onerror = () => reject(request.error || new Error('Could not inspect recovery records'));
      tx.oncomplete = () => resolve(result || { available: true, removed: 0, keepIds: [], removeIds: [], corruptedRemoved: 0, duplicatesRemoved: 0, excessRemoved: 0 });
      tx.onerror = () => reject(tx.error || new Error('Recovery repair failed'));
      tx.onabort = () => reject(tx.error || new Error('Recovery repair aborted'));
    });
    return report;
  } catch (_) {
    return { available: false, removed: 0, keepIds: [], removeIds: [], corruptedRemoved: 0, duplicatesRemoved: 0, excessRemoved: 0 };
  } finally {
    db?.close();
  }
}
