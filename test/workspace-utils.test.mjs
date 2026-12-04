import test from 'node:test';
import assert from 'node:assert/strict';
import { filterProjectChats, unassignProjectChats } from '../workspace-utils.mjs';

test('unassigns every chat belonging to a deleted project', () => {
  const chats = [
    { id: 'a', projectId: 'project-1' },
    { id: 'b', projectId: 'project-2' },
    { id: 'c', projectId: 'project-1' },
    { id: 'd', projectId: '' }
  ];
  assert.equal(unassignProjectChats(chats, 'project-1'), 2);
  assert.deepEqual(chats.map(chat => chat.projectId), ['', 'project-2', '', '']);
});

test('leaves chats unchanged for invalid or unknown project ids', () => {
  const chats = [{ id: 'a', projectId: 'project-1' }];
  assert.equal(unassignProjectChats(chats, ''), 0);
  assert.equal(unassignProjectChats(chats, 'missing'), 0);
  assert.equal(unassignProjectChats(null, 'project-1'), 0);
  assert.equal(chats[0].projectId, 'project-1');
});

test('lists only active chats assigned to the requested project', () => {
  const chats = [
    { id: 'a', projectId: 'project-1', archived: false },
    { id: 'b', projectId: 'project-2', archived: false },
    { id: 'c', projectId: 'project-1', archived: true },
    { id: 'd', projectId: 'project-1' }
  ];
  assert.deepEqual(filterProjectChats(chats, 'project-1').map(chat => chat.id), ['a', 'd']);
});

test('returns an empty list for invalid or unknown project filters', () => {
  assert.deepEqual(filterProjectChats(null, 'project-1'), []);
  assert.deepEqual(filterProjectChats([{ id: 'a', projectId: 'project-1' }], ''), []);
  assert.deepEqual(filterProjectChats([{ id: 'a', projectId: 'project-1' }], 'missing'), []);
});
