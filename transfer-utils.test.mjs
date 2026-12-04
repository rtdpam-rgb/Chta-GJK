import test from 'node:test';
import assert from 'node:assert/strict';
import { webcrypto } from 'node:crypto';
import { createTransferPack, inspectTransferPack } from './transfer-utils.mjs';

const backup = {
  format: 'chta-gjk-local-backup',
  version: 2,
  exportedAt: '2026-12-04T00:00:00.000Z',
  folders: [{ id: 'folder-1', name: 'Research' }],
  chats: [{ id: 'chat-1', title: 'A chat', messages: [{ role: 'user', text: 'Hello' }] }]
};

test('creates a portable transfer pack with a verifiable SHA-256 checksum', async () => {
  const pack = await createTransferPack(backup, webcrypto);
  assert.equal(pack.format, 'chta-gjk-device-transfer');
  assert.equal(pack.version, 1);
  assert.match(pack.checksum, /^[a-f0-9]{64}$/);
  assert.equal(await inspectTransferPack(pack, webcrypto), true);
});

test('rejects modified transfer data', async () => {
  const pack = await createTransferPack(backup, webcrypto);
  pack.backup.chats[0].messages[0].text = 'Tampered';
  assert.equal(await inspectTransferPack(pack, webcrypto), false);
});

test('rejects unsupported envelopes and malformed backup payloads', async () => {
  const pack = await createTransferPack(backup, webcrypto);
  assert.equal(await inspectTransferPack({ ...pack, version: 99 }, webcrypto), false);
  await assert.rejects(() => createTransferPack({ format: 'wrong', chats: [] }, webcrypto), /valid full/);
});
