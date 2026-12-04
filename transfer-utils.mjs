const TRANSFER_FORMAT = 'chta-gjk-device-transfer';
const TRANSFER_VERSION = 1;

function getCrypto(provider) {
  const candidate = provider || globalThis.crypto;
  if (!candidate?.subtle || typeof candidate.subtle.digest !== 'function') {
    throw new Error('Secure SHA-256 support is unavailable in this browser.');
  }
  return candidate;
}

async function sha256(value, provider) {
  const cryptoApi = getCrypto(provider);
  const bytes = new TextEncoder().encode(JSON.stringify(value));
  const digest = await cryptoApi.subtle.digest('SHA-256', bytes);
  return [...new Uint8Array(digest)].map(byte => byte.toString(16).padStart(2, '0')).join('');
}

export async function createTransferPack(backup, cryptoProvider) {
  if (!backup || typeof backup !== 'object' || Array.isArray(backup) ||
      backup.format !== 'chta-gjk-local-backup' || !Array.isArray(backup.chats)) {
    throw new TypeError('A valid full Chta GJK backup is required.');
  }
  return {
    format: TRANSFER_FORMAT,
    version: TRANSFER_VERSION,
    createdAt: new Date().toISOString(),
    checksum: await sha256(backup, cryptoProvider),
    backup
  };
}

export async function inspectTransferPack(pack, cryptoProvider) {
  if (!pack || typeof pack !== 'object' || Array.isArray(pack) ||
      pack.format !== TRANSFER_FORMAT || pack.version !== TRANSFER_VERSION ||
      typeof pack.checksum !== 'string' || !/^[a-f0-9]{64}$/.test(pack.checksum) ||
      !pack.backup || typeof pack.backup !== 'object' || Array.isArray(pack.backup) ||
      pack.backup.format !== 'chta-gjk-local-backup' || !Array.isArray(pack.backup.chats)) return false;
  try {
    return await sha256(pack.backup, cryptoProvider) === pack.checksum;
  } catch (_) {
    return false;
  }
}
