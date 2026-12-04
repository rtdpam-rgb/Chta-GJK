import test from 'node:test';
import assert from 'node:assert/strict';
import { createProjectChatRecord } from '../workspace-utils.mjs';

test('creates an empty project chat with the supplied project association', () => {
  const chat = createProjectChatRecord('project-7', 'Planning', 'chat-9', 1234);
  assert.deepEqual(chat, {
    id: 'chat-9', title: 'Planning', messages: [], pinned: false,
    archived: false, projectId: 'project-7', updated: 1234
  });
});

test('uses a safe default title and limits title and identifier lengths', () => {
  const chat = createProjectChatRecord('p'.repeat(140), '  ', 'c'.repeat(140), 42);
  assert.equal(chat.title, 'New project chat');
  assert.equal(chat.id.length, 100);
  assert.equal(chat.projectId.length, 100);
});

test('rejects missing project or chat identifiers', () => {
  assert.equal(createProjectChatRecord('', 'Title', 'chat-1'), null);
  assert.equal(createProjectChatRecord('project-1', 'Title', ''), null);
  assert.equal(createProjectChatRecord(null, 'Title', 'chat-1'), null);
});
