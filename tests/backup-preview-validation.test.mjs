import test from 'node:test';
import assert from 'node:assert/strict';
import { summarizeChatImport } from '../workspace-utils.mjs';

test('accepts a version 2 full backup without profile data', () => {
  const summary = summarizeChatImport({
    format: 'chta-gjk-local-backup',
    version: 2,
    chats: [{ id: 'chat-old', messages: [] }],
    folders: []
  });
  assert.deepEqual(summary, {
    importableChats: 1,
    duplicateChats: 0,
    invalidChats: 0,
    newFolders: 0,
    limited: false
  });
});

test('returns null for malformed or unsupported backup formats', () => {
  assert.equal(summarizeChatImport(null), null);
  assert.equal(summarizeChatImport({ format: 'unknown', chats: [] }), null);
  assert.equal(summarizeChatImport({ format: 'chta-gjk-local-backup', chats: {} }), null);
  assert.equal(summarizeChatImport({ format: 'chta-gjk-chat-export', conversations: null }), null);
});

test('counts duplicate and invalid chats without treating them as importable', () => {
  const summary = summarizeChatImport({
    format: 'chta-gjk-local-backup',
    chats: [
      { id: 'already-here', messages: [] },
      { id: 'new-chat', messages: [] },
      { id: 'new-chat', messages: [] },
      { id: '', messages: [] },
      { id: 'not-a-chat', messages: 'invalid' }
    ]
  }, [{ id: 'already-here' }], []);
  assert.equal(summary.importableChats, 1);
  assert.equal(summary.duplicateChats, 2);
  assert.equal(summary.invalidChats, 2);
});
