const ENCRYPTED_FORMAT = 'chta-gjk-encrypted-backup';
const ENCRYPTED_VERSION = 1;
const PBKDF2_ITERATIONS = 310000;
const encoder = new TextEncoder();
const decoder = new TextDecoder();

function cryptoApi(provider) {
  const api = provider || globalThis.crypto;
  if (!api?.subtle || typeof api.getRandomValues !== 'function') {
    throw new Error('Secure encryption is not available in this browser context.');
  }
  return api;
}

function toBase64(bytes) {
  let binary = '';
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return btoa(binary);
}

function fromBase64(value) {
  if (typeof value !== 'string' || value.length > 12_000_000 || !/^[A-Za-z0-9+/]*={0,2}$/.test(value)) {
    throw new Error('Encrypted backup data is malformed.');
  }
  const binary = atob(value);
  return Uint8Array.from(binary, char => char.charCodeAt(0));
}

async function deriveKey(passphrase, salt, provider) {
  const api = cryptoApi(provider);
  const material = await api.subtle.importKey('raw', encoder.encode(passphrase), 'PBKDF2', false, ['deriveKey']);
  return api.subtle.deriveKey(
    {name:'PBKDF2', salt, iterations:PBKDF2_ITERATIONS, hash:'SHA-256'},
    material,
    {name:'AES-GCM', length:256},
    false,
    ['encrypt','decrypt']
  );
}

export async function encryptBackup(backup, passphrase, provider) {
  if (!backup || typeof backup !== 'object' || Array.isArray(backup) ||
      backup.format !== 'chta-gjk-local-backup' || !Array.isArray(backup.chats)) {
    throw new TypeError('A valid full Chta GJK backup is required.');
  }
  if (typeof passphrase !== 'string' || passphrase.length < 8 || passphrase.length > 1024) {
    throw new TypeError('Use a passphrase between 8 and 1024 characters.');
  }
  const api = cryptoApi(provider);
  const salt = api.getRandomValues(new Uint8Array(16));
  const iv = api.getRandomValues(new Uint8Array(12));
  const key = await deriveKey(passphrase, salt, api);
  const plaintext = encoder.encode(JSON.stringify(backup));
  const ciphertext = await api.subtle.encrypt({name:'AES-GCM',iv}, key, plaintext);
  return {
    format: ENCRYPTED_FORMAT,
    version: ENCRYPTED_VERSION,
    cipher: 'AES-256-GCM',
    kdf: 'PBKDF2-SHA-256',
    iterations: PBKDF2_ITERATIONS,
    createdAt: new Date().toISOString(),
    salt: toBase64(salt),
    iv: toBase64(iv),
    ciphertext: toBase64(new Uint8Array(ciphertext))
  };
}

export async function decryptBackup(envelope, passphrase, provider) {
  if (!envelope || typeof envelope !== 'object' || Array.isArray(envelope) ||
      envelope.format !== ENCRYPTED_FORMAT || envelope.version !== ENCRYPTED_VERSION ||
      envelope.cipher !== 'AES-256-GCM' || envelope.kdf !== 'PBKDF2-SHA-256' ||
      envelope.iterations !== PBKDF2_ITERATIONS) {
    throw new Error('This encrypted backup format or version is not supported.');
  }
  if (typeof passphrase !== 'string' || passphrase.length < 8 || passphrase.length > 1024) {
    throw new Error('Enter the passphrase used to encrypt this backup.');
  }
  const salt = fromBase64(envelope.salt);
  const iv = fromBase64(envelope.iv);
  const ciphertext = fromBase64(envelope.ciphertext);
  if (salt.length !== 16 || iv.length !== 12 || ciphertext.length < 17) {
    throw new Error('Encrypted backup data is malformed.');
  }
  const api = cryptoApi(provider);
  try {
    const key = await deriveKey(passphrase, salt, api);
    const plaintext = await api.subtle.decrypt({name:'AES-GCM',iv}, key, ciphertext);
    const backup = JSON.parse(decoder.decode(plaintext));
    if (!backup || backup.format !== 'chta-gjk-local-backup' || !Array.isArray(backup.chats)) {
      throw new Error('Decrypted content is not a supported Chta GJK backup.');
    }
    return backup;
  } catch (_) {
    throw new Error('Could not decrypt this backup. Check the passphrase and file integrity.');
  }
}
