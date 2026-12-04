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
    duplicateFolders: 0,
    invalidFolders: 0,
    folderLimitSkipped: 0,
    chatsWithUnrestoredFolder: 0,
    chatsWithTrimmedMessages: 0,
    messageCharsWillBeTrimmed: 0,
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

test('reports duplicate and malformed folders in the restore preview', () => {
  const summary = summarizeChatImport({
    format: 'chta-gjk-local-backup',
    chats: [],
    folders: [
      { id: 'existing-id', name: 'Other name' },
      { id: 'new-id', name: 'Existing name' },
      { id: 'new-id', name: 'Repeated id' },
      { id: '', name: 'Invalid id' },
      { id: 'new-folder', name: 'New folder' }
    ]
  }, [], [{ id: 'existing-id', name: 'Stored folder' }, { id: 'stored-name', name: 'Existing name' }]);
  assert.equal(summary.newFolders, 1);
  assert.equal(summary.duplicateFolders, 3);
  assert.equal(summary.invalidFolders, 1);
  assert.equal(summary.folderLimitSkipped, 0);
});

test('reports folders omitted by the 100-folder safety limit', () => {
  const existing = Array.from({ length: 100 }, (_, index) => ({ id: 'f' + index, name: 'Folder ' + index }));
  const summary = summarizeChatImport({
    format: 'chta-gjk-local-backup',
    chats: [],
    folders: [{ id: 'extra', name: 'Extra folder' }]
  }, [], existing);
  assert.equal(summary.newFolders, 0);
  assert.equal(summary.folderLimitSkipped, 1);
});

test('warns when an importable chat refers to a folder that will not exist after restore', () => {
  const summary = summarizeChatImport({
    format: 'chta-gjk-local-backup',
    chats: [
      { id: 'will-be-unfiled', folderId: 'missing-folder', messages: [] },
      { id: 'already-exists', folderId: 'missing-folder', messages: [] }
    ],
    folders: []
  }, [{ id: 'already-exists' }], []);
  assert.equal(summary.importableChats, 1);
  assert.equal(summary.chatsWithUnrestoredFolder, 1);
});

test('recognizes folder references restored through a matching existing folder name', () => {
  const summary = summarizeChatImport({
    format: 'chta-gjk-local-backup',
    chats: [{ id: 'chat-1', folderId: 'backup-folder-id', messages: [] }],
    folders: [{ id: 'backup-folder-id', name: 'My folder' }]
  }, [], [{ id: 'local-folder-id', name: 'My folder' }]);
  assert.equal(summary.newFolders, 0);
  assert.equal(summary.chatsWithUnrestoredFolder, 0);
});

test('counts repeated imported folder names as a duplicate instead of creating two folders', () => {
  const summary = summarizeChatImport({
    format: 'chta-gjk-local-backup',
    chats: [],
    folders: [
      { id: 'folder-a', name: 'Shared name' },
      { id: 'folder-b', name: ' shared NAME ' }
    ]
  });
  assert.equal(summary.newFolders, 1);
  assert.equal(summary.duplicateFolders, 1);
});

test('previews per-chat message-count and global character safety limits', () => {
  const tooManyMessages = Array.from({ length: 151 }, (_, index) => ({
    role: 'user',
    text: 'x'
  }));
  const summary = summarizeChatImport({
    format: 'chta-gjk-local-backup',
    chats: [
      { id: 'many-messages', messages: tooManyMessages },
      { id: 'global-budget', messages: [{ role: 'assistant', text: 'y'.repeat(2_000_010) }] }
    ]
  });
  assert.equal(summary.chatsWithTrimmedMessages, 2);
  assert.equal(summary.messageCharsWillBeTrimmed, 1_980_011);
});

test('does not count duplicate chats when estimating message trimming', () => {
  const summary = summarizeChatImport({
    format: 'chta-gjk-local-backup',
    chats: [{ id: 'existing', messages: [{ role: 'user', text: 'z'.repeat(2_000_010) }] }]
  }, [{ id: 'existing' }], []);
  assert.equal(summary.chatsWithTrimmedMessages, 0);
  assert.equal(summary.messageCharsWillBeTrimmed, 0);
});
