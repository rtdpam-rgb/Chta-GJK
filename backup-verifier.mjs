const ENCRYPTED_FORMAT = 'chta-gjk-encrypted-backup';
const TRANSFER_FORMAT = 'chta-gjk-device-transfer';

export async function verifyBackupPayload(payload, {
  inspectImportData,
  inspectTransferPack,
  decryptBackup,
  passphrase
} = {}) {
  if (!payload || typeof payload !== 'object' || Array.isArray(payload)) {
    return {valid:false, type:'unknown', reason:'not-a-backup'};
  }

  let backup = payload;
  let type = 'standard';
  if (payload.format === ENCRYPTED_FORMAT) {
    type = 'encrypted';
    if (typeof passphrase !== 'string' || !passphrase) {
      return {valid:false, type, requiresPassphrase:true, reason:'passphrase-required'};
    }
    if (typeof decryptBackup !== 'function') {
      return {valid:false, type, reason:'verifier-unavailable'};
    }
    try {
      backup = await decryptBackup(payload, passphrase);
    } catch (_) {
      return {valid:false, type, reason:'decrypt-failed'};
    }
  } else if (payload.format === TRANSFER_FORMAT) {
    type = 'transfer';
    if (typeof inspectTransferPack !== 'function' || !await inspectTransferPack(payload)) {
      return {valid:false, type, reason:'integrity-check-failed'};
    }
    backup = payload.backup;
  }

  if (typeof inspectImportData !== 'function') {
    return {valid:false, type, reason:'verifier-unavailable'};
  }
  let metadata = null;
  try {
    metadata = inspectImportData(backup);
  } catch (_) {
    metadata = null;
  }
  if (!metadata) return {valid:false, type, reason:'unsupported-or-invalid-backup'};
  return {
    valid:true,
    type,
    metadata:{
      kind:metadata.kind || 'Chta GJK backup',
      version:metadata.version ?? null,
      chatCount:Number.isFinite(metadata.chatCount) ? metadata.chatCount : 0,
      folderCount:Number.isFinite(metadata.folderCount) ? metadata.folderCount : 0,
      exportedAt:metadata.exportedAt || null
    }
  };
}
