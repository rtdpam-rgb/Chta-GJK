import test from 'node:test';
import assert from 'node:assert/strict';
import { webcrypto } from 'node:crypto';
import { encryptBackup, decryptBackup } from './encrypted-backup-utils.mjs';

const backup = {
  format:'chta-gjk-local-backup', version:2, exportedAt:'2026-12-04T00:00:00.000Z',
  folders:[{id:'f1',name:'Personal'}],
  chats:[{id:'c1',title:'Private chat',messages:[{role:'user',text:'secret words'}]}]
};

test('encrypts a backup and decrypts it with the correct passphrase', async () => {
  const envelope = await encryptBackup(backup, 'correct horse battery staple', webcrypto);
  assert.equal(envelope.format, 'chta-gjk-encrypted-backup');
  assert.equal(envelope.cipher, 'AES-256-GCM');
  assert.notEqual(envelope.ciphertext.includes('secret words'), true);
  assert.deepEqual(await decryptBackup(envelope, 'correct horse battery staple', webcrypto), backup);
});

test('rejects a wrong passphrase and modified ciphertext', async () => {
  const envelope = await encryptBackup(backup, 'correct horse battery staple', webcrypto);
  await assert.rejects(() => decryptBackup(envelope, 'wrong passphrase', webcrypto), /Could not decrypt/);
  const changed = {...envelope, ciphertext: envelope.ciphertext.slice(0,-4)+'AAAA'};
  await assert.rejects(() => decryptBackup(changed, 'correct horse battery staple', webcrypto));
});

test('rejects weak passphrases and unsupported envelope versions', async () => {
  await assert.rejects(() => encryptBackup(backup, 'short', webcrypto), /8 and 1024/);
  const envelope = await encryptBackup(backup, 'correct horse battery staple', webcrypto);
  await assert.rejects(() => decryptBackup({...envelope,version:99}, 'correct horse battery staple', webcrypto), /not supported/);
});
