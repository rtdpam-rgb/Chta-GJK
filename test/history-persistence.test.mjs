import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { normalizeStoredChat, normalizeStoredFolders, normalizeStoredChats } from '../workspace-utils.mjs';

const persistence = await readFile(new URL('../persistence.js', import.meta.url), 'utf8');

test('history restore rejects malformed records without crashing the whole restore', () => {
  assert.equal(normalizeStoredChat(null), null);
  assert.equal(normalizeStoredChat([]), null);
  assert.equal(normalizeStoredChat({ id: 'missing-messages', title: 'Broken' }), null);
  assert.equal(normalizeStoredChat({ id: ' ', title: 'Broken', messages: [] }), null);
});

test('history restore preserves valid messages, drafts and conversation metadata', () => {
  const chat = normalizeStoredChat({
    id: '  chat-1  ', title: '  Project notes  ',
    messages: [
      { role: 'user', text: 'Keep this question' },
      { role: 'assistant', text: 'Keep this answer' },
      { role: 'system', text: 'Do not restore unsupported roles' }
    ],
    draft: 'unfinished thought', pinned: true, archived: false,
    projectId: 'project-7', folderId: 'folder-2', updated: 1234
  });
  assert.equal(chat.id, 'chat-1');
  assert.equal(chat.title, 'Project notes');
  assert.deepEqual(chat.messages, [
    { role: 'user', text: 'Keep this question' },
    { role: 'assistant', text: 'Keep this answer' }
  ]);
  assert.equal(chat.draft, 'unfinished thought');
  assert.equal(chat.pinned, true);
  assert.equal(chat.projectId, 'project-7');
  assert.equal(chat.folderId, 'folder-2');
  assert.equal(chat.updated, 1234);
});

test('restored conversation data is bounded and normalized', () => {
  const messages = Array.from({ length: 180 }, (_, index) => ({
    role: index % 2 ? 'assistant' : 'user', text: 'message-' + index
  }));
  const chat = normalizeStoredChat({ id: 'bounded', title: 'x'.repeat(120), messages, draft: 'd'.repeat(25000) });
  assert.equal(chat.messages.length, 150);
  assert.equal(chat.messages[0].text, 'message-30');
  assert.equal(chat.title.length, 80);
  assert.equal(chat.draft.length, 20000);
});

test('folder restore skips malformed, duplicate-id and duplicate-name entries', () => {
  const folders = normalizeStoredFolders([
    { id: 'one', name: 'Work' },
    { id: 'one', name: 'Personal' },
    { id: 'two', name: 'work' },
    null,
    { id: 'three', name: 'Home' }
  ]);
  assert.deepEqual(folders.map(folder => folder.name), ['Work', 'Home']);
});

test('autosave flushes the active conversation on blur and app lifecycle changes', () => {
  assert.match(persistence, /input\.addEventListener\('blur',[\s\S]*?flushPersist\(\)/);
  assert.match(persistence, /window\.addEventListener\('pagehide',\s*saveBeforeLeaving\)/);
  assert.match(persistence, /document\.addEventListener\('visibilitychange',[\s\S]*?saveBeforeLeaving\(\)/);
  assert.match(persistence, /window\.addEventListener\('beforeunload',\s*saveBeforeLeaving\)/);
});

test('history restore validates the active conversation and avoids duplicate normalized ids', () => {
  assert.match(persistence, /chats = normalizeStoredChats\(stored\)/);
  assert.match(persistence, /if \(!chats\.some\(c => c\.id === activeId && !c\.archived\)\)/);
  const restored = normalizeStoredChats([
    { id: 'same', title: 'First', messages: [] },
    { id: ' same ', title: 'Duplicate', messages: [] },
    { id: 'next', title: 'Next', messages: [] }
  ], 2);
  assert.deepEqual(restored.map(chat => chat.title), ['First', 'Next']);
  assert.equal(normalizeStoredChat({ id: 'draft', title: 'Draft', messages: [], draft: 'unsent' }).draft, 'unsent');
});
