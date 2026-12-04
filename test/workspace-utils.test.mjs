import test from 'node:test';
import assert from 'node:assert/strict';
import { createChatUndoSnapshot, restoreChatUndoSnapshot, appendAutoBackupSnapshot, removeAutoBackupSnapshot, createChatExportBundle, createChatMarkdownExport, restoreArchivedChats, filterChatFolders, deleteChatFolder, filterLibraryItems, getFolderSortMode, filterProjectChats, renameChatFolder, sortConversationChats, unassignProjectChats, updateFolderSortPreference, updateLibraryItem, claimImportedChatId, normalizeImportedChat, normalizeImportedFolder, sanitizeImportedMessages, summarizeChatImport, inspectChatBackup, setChatTag, duplicateSelectedChats, isBulkChatAction, setLibraryCategory } from '../workspace-utils.mjs';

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


test('renames a chat folder after trimming and enforces unique case-insensitive names', () => {
  const folders = [{ id: 'f1', name: 'Old name' }, { id: 'f2', name: 'Study' }];
  assert.equal(renameChatFolder(folders, 'f1', '  Work notes  '), true);
  assert.equal(folders[0].name, 'Work notes');
  assert.equal(renameChatFolder(folders, 'f1', 'study'), false);
  assert.equal(renameChatFolder(folders, 'missing', 'New'), false);
  assert.equal(renameChatFolder(folders, 'f1', '   '), false);
});

test('deletes a chat folder and safely returns its chats to All chats', () => {
  const folders = [{ id: 'f1', name: 'Work' }, { id: 'f2', name: 'Study' }];
  const chats = [{ id: 'a', folderId: 'f1' }, { id: 'b', folderId: 'f2' }, { id: 'c', folderId: '' }];
  assert.equal(deleteChatFolder(folders, chats, 'f1'), true);
  assert.deepEqual(folders.map(folder => folder.id), ['f2']);
  assert.deepEqual(chats.map(chat => chat.folderId), ['', 'f2', '']);
  assert.equal(deleteChatFolder(folders, chats, 'missing'), false);
});


test('sorts conversation history newest, oldest, and title-first without mutating input', () => {
  const chats = [
    { id: 'b', title: 'beta', updated: 20 },
    { id: 'c', title: 'Alpha', updated: 10 },
    { id: 'a', title: 'Gamma', updated: 30 }
  ];
  assert.deepEqual(sortConversationChats(chats, 'newest').map(chat => chat.id), ['a', 'b', 'c']);
  assert.deepEqual(sortConversationChats(chats, 'oldest').map(chat => chat.id), ['c', 'b', 'a']);
  assert.deepEqual(sortConversationChats(chats, 'title').map(chat => chat.id), ['c', 'b', 'a']);
  assert.deepEqual(chats.map(chat => chat.id), ['b', 'c', 'a']);
  assert.deepEqual(sortConversationChats(null), []);
});


test('keeps independent conversation sort preferences for All chats and each folder', () => {
  let preferences = {};
  assert.equal(getFolderSortMode(preferences, '', 'oldest'), 'oldest');
  preferences = updateFolderSortPreference(preferences, '', 'title');
  preferences = updateFolderSortPreference(preferences, 'folder-work', 'oldest');
  preferences = updateFolderSortPreference(preferences, 'folder-study', 'title');
  assert.equal(getFolderSortMode(preferences, ''), 'title');
  assert.equal(getFolderSortMode(preferences, 'folder-work'), 'oldest');
  assert.equal(getFolderSortMode(preferences, 'folder-study'), 'title');
  assert.equal(getFolderSortMode(preferences, 'missing'), 'newest');
  assert.equal(updateFolderSortPreference(preferences, 'folder-work', 'random'), null);
});

test('ignores invalid stored folder sort preferences and safely handles malformed input', () => {
  assert.equal(getFolderSortMode({ all: 'random' }, ''), 'newest');
  assert.equal(getFolderSortMode(null, 'folder-1', 'title'), 'title');
  assert.deepEqual(updateFolderSortPreference(null, 'folder-1', 'oldest'), { 'folder-1': 'oldest' });
});


test('bulk undo snapshots restore chats and nested messages without sharing mutable objects', () => {
  const chats = [{ id: 'a', title: 'Alpha', archived: false, messages: [{ role: 'user', text: 'Keep me' }] }];
  const snapshot = createChatUndoSnapshot(chats, 'a');
  chats[0].archived = true;
  chats[0].messages[0].text = 'Changed';
  const restored = restoreChatUndoSnapshot(snapshot);
  assert.equal(restored.activeId, 'a');
  assert.equal(restored.chats[0].archived, false);
  assert.equal(restored.chats[0].messages[0].text, 'Keep me');
  restored.chats[0].messages[0].text = 'Restored edit';
  assert.equal(snapshot.chats[0].messages[0].text, 'Keep me');
  assert.equal(restoreChatUndoSnapshot(null), null);
});


test('folder picker filters names case-insensitively and handles invalid input', () => {
  const folders = [{ id: '1', name: 'Work' }, { id: '2', name: 'Personal' }, { id: '3', name: 'Workshop' }, null];
  assert.deepEqual(filterChatFolders(folders, 'work').map(folder => folder.id), ['1', '3']);
  assert.deepEqual(filterChatFolders(folders, '   ').map(folder => folder.id), ['1', '2', '3']);
  assert.deepEqual(filterChatFolders(null, 'work'), []);
});


test('exports only selected conversations with detached message data and a versioned format', () => {
  const chats = [
    { id: 'a', title: 'Alpha', messages: [{ role: 'user', text: 'Hello' }], folderId: 'work' },
    { id: 'b', title: 'Beta', messages: [{ role: 'assistant', text: 'World' }] }
  ];
  const bundle = createChatExportBundle(chats, ['b', 'missing', 'a'], [{ id: 'work', name: 'Work' }, { id: 'other', name: 'Other' }]);
  assert.equal(bundle.format, 'chta-gjk-chat-export');
  assert.equal(bundle.version, 1);
  assert.deepEqual(bundle.folders, [{ id: 'work', name: 'Work' }]);
  assert.deepEqual(bundle.conversations.map(chat => chat.id), ['a', 'b']);
  bundle.conversations[0].messages[0].text = 'Changed';
  assert.equal(chats[0].messages[0].text, 'Hello');
  assert.equal(createChatExportBundle(chats, []), null);
  assert.equal(createChatExportBundle(null, ['a']), null);
});


test('restores only selected archived chats and leaves active chats unchanged', () => {
  const chats = [
    { id: 'a', archived: true, updated: 1 },
    { id: 'b', archived: false, updated: 2 },
    { id: 'c', archived: true, updated: 3 }
  ];
  assert.equal(restoreArchivedChats(chats, ['a', 'missing', 'c']), 2);
  assert.equal(chats[0].archived, false);
  assert.equal(chats[2].archived, false);
  assert.equal(chats[1].updated, 2);
  assert.equal(restoreArchivedChats(chats, ['a', 'b']), 0);
  assert.equal(restoreArchivedChats(null, ['a']), 0);
});


test('claims normalized imported chat ids and rejects collisions after truncation', () => {
  const known = new Set(['existing']);
  assert.equal(claimImportedChatId('  new-chat  ', known), 'new-chat');
  assert.equal(claimImportedChatId('new-chat', known), '');
  const longId = 'x'.repeat(100) + '-first';
  assert.equal(claimImportedChatId(longId, known), 'x'.repeat(100));
  assert.equal(claimImportedChatId('x'.repeat(100) + '-second', known), '');
  assert.equal(claimImportedChatId('   ', known), '');
  assert.equal(claimImportedChatId(42, known), '');
  assert.equal(claimImportedChatId('valid', null), '');
});

test('summarizes selected export imports, duplicates, invalid chats and new folders', () => {
  const payload = {
    format: 'chta-gjk-chat-export',
    conversations: [
      { id: 'existing', messages: [] },
      { id: 'fresh', messages: [{ role: 'user', text: 'Hi' }] },
      { id: '', messages: [] },
      null
    ],
    folders: [{ id: 'new', name: 'Projects' }, { id: 'old', name: 'Work' }]
  };
  assert.deepEqual(summarizeChatImport(payload, [{ id: 'existing' }], [{ id: 'w', name: 'Work' }]), {
    importableChats: 1, duplicateChats: 1, invalidChats: 2, newFolders: 1, limited: false
  });
  assert.equal(summarizeChatImport({ format: 'unknown' }), null);
});


test('bounds total imported message text while prioritizing the newest valid messages', () => {
  const input = [
    { role: 'user', text: 'older' },
    { role: 'system', text: 'ignore' },
    { role: 'assistant', text: 'newest message' }
  ];
  const result = sanitizeImportedMessages(input, 10);
  assert.deepEqual(result.messages, [{ role: 'assistant', text: 'newest mes' }]);
  assert.equal(result.consumedChars, 10);
  const capped = sanitizeImportedMessages([{ role: 'user', text: 'x'.repeat(30_000) }], 50_000);
  assert.equal(capped.messages[0].text.length, 20_000);
  assert.equal(sanitizeImportedMessages(input, 0).messages.length, 0);
  assert.deepEqual(sanitizeImportedMessages(null), { messages: [], consumedChars: 0 });
});

test('sets or clears tags only on selected chats with a 24 character limit', () => {
  const chats = [{ id: 'a', tag: 'old' }, { id: 'b', tag: 'keep' }];
  assert.equal(setChatTag(chats, ['a'], '  Project Alpha  '), 1);
  assert.equal(chats[0].tag, 'Project Alpha');
  assert.equal(chats[1].tag, 'keep');
  assert.equal(setChatTag(chats, ['a'], 'x'.repeat(30)), 1);
  assert.equal(chats[0].tag.length, 24);
  assert.equal(setChatTag(chats, ['a'], '   '), 1);
  assert.equal(chats[0].tag, '');
  assert.equal(setChatTag(null, ['a'], 'tag'), 0);
});


test('accepts only supported bulk chat actions', () => {
  for (const action of ['delete', 'archive', 'pin', 'unpin', 'move']) assert.equal(isBulkChatAction(action), true);
  for (const action of ['', 'restore', 'export', null, {}, 'DELETE']) assert.equal(isBulkChatAction(action), false);
});

test('duplicates selected chats with unique ids and independent messages', () => {
  const chats = [
    { id: 'a', title: 'Alpha', pinned: true, archived: true, messages: [{ role: 'user', text: 'Hello' }] },
    { id: 'b', title: 'Beta', messages: [] }
  ];
  const copies = duplicateSelectedChats(chats, ['a', 'missing'], 123);
  assert.equal(copies.length, 1);
  assert.equal(copies[0].title, 'Copy of Alpha');
  assert.equal(copies[0].pinned, false);
  assert.equal(copies[0].archived, false);
  assert.equal(copies[0].updated, 123);
  assert.notEqual(copies[0].id, 'a');
  copies[0].messages[0].text = 'Changed';
  assert.equal(chats[0].messages[0].text, 'Hello');
  const again = duplicateSelectedChats([...chats, ...copies], ['a'], 123);
  assert.notEqual(again[0].id, copies[0].id);
  assert.deepEqual(duplicateSelectedChats(null, ['a']), []);
});


test('Library search normalizes Unicode compatibility forms and repeated whitespace', () => {
  const items = [
    { id: 'full-width', title: 'Ｆｕｌｌｗｉｄｔｈ   Notes', body: 'ＡＢＣ   reference', category: 'Ｓｔｕｄｙ' },
    { id: 'legacy', title: 'Old reference', body: 'plain text' }
  ];
  assert.deepEqual(filterLibraryItems(items, 'fullwidth notes', 'study').map(item => item.id), ['full-width']);
  assert.deepEqual(filterLibraryItems(items, 'abc reference').map(item => item.id), ['full-width']);
  assert.deepEqual(filterLibraryItems(items, '', 'GENERAL').map(item => item.id), ['legacy']);
});


test('Library search ignores accents and combining marks', () => {
  const items = [
    { id: 'accented', title: 'Café résumé', body: 'naïve coöperate' },
    { id: 'plain', title: 'Cafe resume', body: 'naive cooperate' }
  ];
  assert.deepEqual(filterLibraryItems(items, 'cafe resume').map(item => item.id), ['accented', 'plain']);
  assert.deepEqual(filterLibraryItems(items, 'naive cooperate').map(item => item.id), ['accented', 'plain']);
  assert.deepEqual(filterLibraryItems([{ id: 'decomposed', title: 'Cafe\u0301 notes', body: 'text' }], 'cafe notes').map(item => item.id), ['decomposed']);
});


test('chat import preview tolerates malformed existing folder metadata', () => {
  const payload = { format: 'chta-gjk-local-backup', chats: [], folders: [{ id: 'new', name: 'Projects' }] };
  assert.deepEqual(
    summarizeChatImport(payload, [], [null, {}, { name: 42 }, { name: '  Work  ' }]),
    { importableChats: 0, duplicateChats: 0, invalidChats: 0, newFolders: 1, limited: false }
  );
});


test('chat import preview respects the folder cap and existing folder ids', () => {
  const existing = Array.from({ length: 99 }, (_, index) => ({ id: 'existing-' + index, name: 'Folder ' + index }));
  const payload = {
    format: 'chta-gjk-local-backup',
    chats: [],
    folders: [
      { id: 'existing-0', name: 'Renamed in backup' },
      { id: 'new-one', name: 'New One' },
      { id: 'new-two', name: 'New Two' }
    ]
  };
  assert.deepEqual(summarizeChatImport(payload, [], existing), {
    importableChats: 0, duplicateChats: 0, invalidChats: 0, newFolders: 1, limited: false
  });
  assert.equal(summarizeChatImport(payload, [], [...existing, { id: 'last', name: 'Last' }]).newFolders, 0);
});


test('chat import preview counts a repeated source folder id only once', () => {
  const payload = {
    format: 'chta-gjk-local-backup',
    chats: [],
    folders: [
      { id: 'same-source-id', name: 'First Name' },
      { id: 'same-source-id', name: 'Second Name' },
      { id: 'another-id', name: 'Third Name' }
    ]
  };
  assert.equal(summarizeChatImport(payload).newFolders, 2);
});


test('chat import preview ignores an invalid folder before a valid repeated id', () => {
  const payload = {
    format: 'chta-gjk-local-backup',
    chats: [],
    folders: [
      { id: 'shared-id', name: '   ' },
      { id: 'shared-id', name: 'Valid Folder' }
    ]
  };
  assert.equal(summarizeChatImport(payload).newFolders, 1);
});


test('normalizes imported folders consistently and rejects blank or malformed entries', () => {
  assert.deepEqual(normalizeImportedFolder({ id: '  folder-1  ', name: '  Work  ', created: 123 }), {
    id: 'folder-1', name: 'Work', created: 123
  });
  assert.equal(normalizeImportedFolder({ id: '   ', name: 'Work' }), null);
  assert.equal(normalizeImportedFolder({ id: 'folder-1', name: '   ' }), null);
  assert.equal(normalizeImportedFolder({ id: 42, name: 'Work' }), null);
  assert.equal(normalizeImportedFolder(['folder-1', 'Work']), null);
});

test('chat import preview ignores blank folder ids and deduplicates normalized ids', () => {
  const payload = {
    format: 'chta-gjk-local-backup',
    chats: [],
    folders: [
      { id: '   ', name: 'Invalid' },
      { id: ' folder-1 ', name: 'First' },
      { id: 'folder-1', name: 'Second' },
      { id: 'folder-2', name: 'Valid' }
    ]
  };
  assert.equal(summarizeChatImport(payload).newFolders, 2);
});


test('normalizes imported chat metadata and rejects malformed chat records', () => {
  assert.deepEqual(normalizeImportedChat({
    id: '  chat-1  ', title: '  Project notes  ', messages: [],
    pinned: 1, archived: true, tag: '  work  ', projectId: ' project-2 ',
    folderId: ' folder-1 ', updated: 123
  }), {
    id: 'chat-1', title: 'Project notes', pinned: false, archived: true,
    tag: 'work', projectId: 'project-2', folderId: 'folder-1', updated: 123
  });
  assert.equal(normalizeImportedChat({ id: ' ', messages: [] }), null);
  assert.equal(normalizeImportedChat({ id: 'chat-1', messages: {} }), null);
  assert.equal(normalizeImportedChat(['chat-1']), null);
  assert.equal(normalizeImportedChat({ id: 'chat-1', messages: [], title: ' '.repeat(2) }).title, 'Imported chat');
});

test('chat import preview counts malformed chat shapes as invalid', () => {
  const preview = summarizeChatImport({
    format: 'chta-gjk-chat-export',
    conversations: [
      { id: ' chat-1 ', messages: [] },
      { id: '   ', messages: [] },
      { id: 'chat-2', messages: {} },
      { id: 'chat-3', messages: [] }
    ]
  });
  assert.equal(preview.importableChats, 2);
  assert.equal(preview.invalidChats, 2);
});


test('sanitizes malformed message records and removes only adjacent exact duplicates', () => {
  const result = sanitizeImportedMessages([
    { role: 'user', text: 'Hello' },
    { role: 'user', text: 'Hello' },
    { role: 'assistant', text: 'Hi' },
    { role: 'assistant', text: 'Hi' },
    { role: 'user', text: 'Hello' },
    null,
    [],
    { role: 'system', text: 'ignore' },
    { role: 'assistant', text: 42 }
  ]);
  assert.deepEqual(result.messages, [
    { role: 'user', text: 'Hello' },
    { role: 'assistant', text: 'Hi' },
    { role: 'user', text: 'Hello' }
  ]);
  assert.equal(result.consumedChars, 12);
});

test('sanitizes only the newest 150 messages and handles invalid character budgets', () => {
  const messages = Array.from({ length: 151 }, (_, index) => ({ role: 'user', text: String(index) }));
  const result = sanitizeImportedMessages(messages, Number.POSITIVE_INFINITY);
  assert.equal(result.messages.length, 150);
  assert.equal(result.messages[0].text, '1');
  assert.equal(result.messages.at(-1).text, '150');
  assert.deepEqual(sanitizeImportedMessages(messages, Number.NaN), { messages: [], consumedChars: 0 });
});


test('bulk updates Library categories only for selected notes and defaults blank categories',()=>{
 const items=[{id:'a',category:'Work'},{id:'b',category:'Study'},{id:'c'}];
 const count=setLibraryCategory(items,['a','c','missing'],' Reference ');
 assert.equal(count,2);assert.equal(items[0].category,'Reference');assert.equal(items[1].category,'Study');assert.equal(items[2].category,'Reference');
 assert.ok(items[0].updatedAt);assert.equal(setLibraryCategory(items,['b'],'   '),1);assert.equal(items[1].category,'General');
 assert.equal(setLibraryCategory(null,['a'],'Work'),0);assert.equal(setLibraryCategory(items,[],'Work'),0);
});


test('exports selected conversations as readable Markdown with metadata and reactions', () => {
  const chats = [
    { id: 'a', title: 'Project notes', updated: 0, tag: 'work', folderId: 'f1', messages: [
      { role: 'user', text: 'Plan the release', reaction: '❤️' },
      { role: 'assistant', text: 'Start with tests' },
      { role: 'system', text: 'Do not export' },
      { role: 'user', text: 42 }
    ] },
    { id: 'b', title: 'Empty', messages: [] }
  ];
  const markdown = createChatMarkdownExport(chats, ['a'], [{ id: 'f1', name: 'Work' }]);
  assert.match(markdown, /^# Chta GJK — Chat Export/m);
  assert.match(markdown, /# Project notes/);
  assert.match(markdown, /Tag: work · Folder: Work/);
  assert.match(markdown, /### You ❤️/);
  assert.match(markdown, /Plan the release/);
  assert.match(markdown, /### Assistant/);
  assert.doesNotMatch(markdown, /Do not export/);
  assert.doesNotMatch(markdown, /42/);
});

test('Markdown export handles empty conversations and invalid selections safely', () => {
  const markdown = createChatMarkdownExport([{ id: 'empty', title: 'Empty', messages: [] }], ['empty']);
  assert.match(markdown, /_No messages in this conversation\._/);
  assert.equal(createChatMarkdownExport([], ['missing']), null);
  assert.equal(createChatMarkdownExport([{ id: 'a' }], []), null);
  assert.equal(createChatMarkdownExport(null, ['a']), null);
});


test('inspects supported backup metadata and rejects unsupported future versions', () => {
  assert.deepEqual(inspectChatBackup({
    format: 'chta-gjk-local-backup', version: 2,
    exportedAt: '2026-10-01T12:00:00.000Z',
    chats: [{ id: 'a' }, { id: 'b' }], folders: [{ id: 'f' }]
  }), {
    kind: 'Full local backup',
    format: 'chta-gjk-local-backup',
    version: 2,
    exportedAt: '2026-10-01T12:00:00.000Z',
    chatCount: 2,
    folderCount: 1
  });
  assert.deepEqual(inspectChatBackup({
    format: 'chta-gjk-chat-export', conversations: [{ id: 'a' }]
  }), {
    kind: 'Selected chat export',
    format: 'chta-gjk-chat-export',
    version: null,
    exportedAt: null,
    chatCount: 1,
    folderCount: 0
  });
  assert.equal(inspectChatBackup({ format: 'chta-gjk-local-backup', version: 3, chats: [] }), null);
  assert.equal(inspectChatBackup({ format: 'chta-gjk-local-backup', version: 0, chats: [] }), null);
  assert.equal(inspectChatBackup({ format: 'other', chats: [] }), null);
});

test('backup inspection treats malformed export timestamps as unavailable', () => {
  const result = inspectChatBackup({
    format: 'chta-gjk-local-backup', version: 2, exportedAt: 'not-a-date', chats: []
  });
  assert.equal(result.exportedAt, null);
});


test('automatic backup snapshots are deduplicated, throttled, and retained within the limit', () => {
  const first = { id: 'a', createdAt: 1000, backup: { chats: [{ id: 'one' }] } };
  const same = { id: 'b', createdAt: 2000, backup: { chats: [{ id: 'one' }] } };
  const tooSoon = { id: 'c', createdAt: 3000, backup: { chats: [{ id: 'two' }] } };
  const later = { id: 'd', createdAt: 62000, backup: { chats: [{ id: 'two' }] } };
  assert.deepEqual(appendAutoBackupSnapshot([], first), [first]);
  assert.deepEqual(appendAutoBackupSnapshot([first], same), [first]);
  assert.deepEqual(appendAutoBackupSnapshot([first], tooSoon), [first]);
  assert.deepEqual(appendAutoBackupSnapshot([first], later), [first, later]);
  const third = { id: 'e', createdAt: 123000, backup: { chats: [{ id: 'three' }] } };
  const fourth = { id: 'f', createdAt: 184000, backup: { chats: [{ id: 'four' }] } };
  assert.deepEqual(appendAutoBackupSnapshot([first, later, third], fourth, 3), [later, third, fourth]);
  assert.deepEqual(appendAutoBackupSnapshot([first], null), [first]);
});

test('automatic backup history removes only the selected snapshot', () => {
  const snapshots = [{id:'one'}, {id:'two'}, {id:'three'}];
  assert.deepEqual(removeAutoBackupSnapshot(snapshots, 'two'), [{id:'one'}, {id:'three'}]);
  assert.deepEqual(removeAutoBackupSnapshot(snapshots, 'missing'), snapshots);
  assert.deepEqual(removeAutoBackupSnapshot(null, 'one'), []);
});
