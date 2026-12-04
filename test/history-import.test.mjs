import test from 'node:test';
import assert from 'node:assert/strict';
import {
  normalizeStoredChats,
  normalizeStoredFolders,
  summarizeChatImport,
  claimImportedChatId
} from '../workspace-utils.mjs';

test('bulk history restore drops duplicate ids and preserves the first valid record', () => {
  const chats = normalizeStoredChats([
    { id: 'same', title: 'First', messages: [{ role: 'user', text: 'original' }] },
    { id: 'same', title: 'Second', messages: [{ role: 'user', text: 'duplicate' }] },
    { id: 'other', title: 'Other', messages: [] },
    { id: '', title: 'Invalid', messages: [] }
  ]);
  assert.deepEqual(chats.map(chat => chat.id), ['same', 'other']);
  assert.equal(chats[0].title, 'First');
  assert.equal(chats[0].messages[0].text, 'original');
});

test('bulk history restore enforces chat-count and aggregate text budgets', () => {
  const records = Array.from({ length: 8 }, (_, index) => ({
    id: 'chat-' + index,
    title: 'Chat ' + index,
    messages: [{ role: 'user', text: 'x'.repeat(8) }]
  }));
  const chats = normalizeStoredChats(records, 3, 18);
  assert.equal(chats.length, 3);
  assert.equal(chats.reduce((sum, chat) => sum + chat.messages.reduce((n, m) => n + m.text.length, 0), 0), 18);
  assert.deepEqual(chats.map(chat => chat.id), ['chat-0', 'chat-1', 'chat-2']);
});

test('bulk history restore handles invalid input and safe limits', () => {
  assert.deepEqual(normalizeStoredChats(null), []);
  assert.deepEqual(normalizeStoredChats({ chats: [] }), []);
  assert.equal(normalizeStoredChats([{ id: 'one', title: 'One', messages: [] }], -1).length, 0);
  assert.equal(normalizeStoredChats([{ id: 'one', title: 'One', messages: [] }], 999).length, 1);
  assert.equal(normalizeStoredFolders('not-an-array').length, 0);
});

test('full backup import preview counts duplicates and invalid chats without mutating existing data', () => {
  const existing = [{ id: 'already', title: 'Existing', messages: [] }];
  const payload = {
    format: 'chta-gjk-local-backup',
    version: 2,
    folders: [{ id: 'folder-new', name: 'Work' }],
    chats: [
      { id: 'already', title: 'Duplicate', messages: [] },
      { id: 'new-one', title: 'New', messages: [{ role: 'user', text: 'hello' }] },
      { id: 'bad', title: 'Bad', messages: 'not-an-array' }
    ]
  };
  const preview = summarizeChatImport(payload, existing, []);
  assert.deepEqual(preview, {
    importableChats: 1,
    duplicateChats: 1,
    invalidChats: 1,
    newFolders: 1,
    limited: false
  });
  assert.equal(existing.length, 1);
  assert.equal(existing[0].id, 'already');
});

test('selected-chat export preview rejects unsupported payloads and caps oversized imports', () => {
  assert.equal(summarizeChatImport({ format: 'unknown', conversations: [] }), null);
  const preview = summarizeChatImport({
    format: 'chta-gjk-chat-export',
    conversations: Array.from({ length: 501 }, (_, index) => ({
      id: 'export-' + index, title: 'Export ' + index, messages: []
    }))
  });
  assert.equal(preview.importableChats, 500);
  assert.equal(preview.limited, true);
});

test('import id claims reject empty, invalid and already-used ids', () => {
  const known = new Set(['taken']);
  assert.equal(claimImportedChatId(' ', known), '');
  assert.equal(claimImportedChatId('taken', known), '');
  assert.equal(claimImportedChatId(' fresh ', known), 'fresh');
  assert.equal(known.has('fresh'), true);
  assert.equal(claimImportedChatId(42, known), '');
});
