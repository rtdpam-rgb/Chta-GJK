import test from 'node:test';
import assert from 'node:assert/strict';
import { filterLibraryItems, filterProjectChats, unassignProjectChats, updateLibraryItem } from '../workspace-utils.mjs';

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

test('updates a Library note while preserving its id and creation date', () => {
  const items = [{ id: 'note-1', title: 'Old title', body: 'Old body', createdAt: '2026-01-01T00:00:00.000Z' }];
  assert.equal(updateLibraryItem(items, 'note-1', { title: ' New title ', body: ' New body ' }), true);
  assert.equal(items[0].title, 'New title');
  assert.equal(items[0].body, 'New body');
  assert.equal(items[0].id, 'note-1');
  assert.equal(items[0].createdAt, '2026-01-01T00:00:00.000Z');
  assert.ok(items[0].updatedAt);
});

test('rejects missing Library notes and empty replacement content', () => {
  const items = [{ id: 'note-1', title: 'Keep', body: 'Keep body' }];
  assert.equal(updateLibraryItem(items, 'missing', { title: 'New', body: 'Text' }), false);
  assert.equal(updateLibraryItem(items, 'note-1', { title: '', body: 'Text' }), false);
  assert.equal(items[0].title, 'Keep');
});

test('updates a Library note category and defaults blank categories to General', () => {
  const items = [{ id: 'note-1', title: 'Title', body: 'Body', createdAt: '2026-01-01T00:00:00.000Z' }];
  assert.equal(updateLibraryItem(items, 'note-1', { category: ' Study ' }), true);
  assert.equal(items[0].category, 'Study');
  assert.equal(updateLibraryItem(items, 'note-1', { category: '  ' }), true);
  assert.equal(items[0].category, 'General');
});

test('filters Library notes by text and category together, with legacy notes in General', () => {
  const items = [
    { id: 'a', title: 'Math notes', body: 'Algebra basics', category: 'Study' },
    { id: 'b', title: 'Math project', body: 'Budget plan', category: 'Work' },
    { id: 'c', title: 'Old reference', body: 'Math formulas' }
  ];
  assert.deepEqual(filterLibraryItems(items, 'math', 'Study').map(item => item.id), ['a']);
  assert.deepEqual(filterLibraryItems(items, 'math', 'General').map(item => item.id), ['c']);
  assert.deepEqual(filterLibraryItems(items, '', 'Work').map(item => item.id), ['b']);
  assert.deepEqual(filterLibraryItems(null, 'math'), []);
});
