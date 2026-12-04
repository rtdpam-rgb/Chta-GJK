export function updateLibraryItem(items, id, updates) {
  if (!Array.isArray(items) || typeof id !== 'string' || !id || !updates || typeof updates !== 'object') return false;
  const item = items.find(entry => entry && entry.id === id);
  if (!item) return false;
  const title = typeof updates.title === 'string' ? updates.title.trim().slice(0, 80) : item.title;
  const body = typeof updates.body === 'string' ? updates.body.trim().slice(0, 6000) : item.body;
  const category = typeof updates.category === 'string' ? updates.category.trim().slice(0, 40) || 'General' : (item.category || 'General');
  if (!title || !body) return false;
  item.title = title;
  item.body = body;
  item.category = category;
  item.updatedAt = new Date().toISOString();
  return true;
}

function normalizeLibrarySearchText(value) {
  return String(value ?? '')
    .normalize('NFKC')
    .normalize('NFKD')
    .replace(/\p{M}/gu, '')
    .toLocaleLowerCase()
    .replace(/\s+/g, ' ')
    .trim();
}

export function filterLibraryItems(items, query = '', category = '') {
  if (!Array.isArray(items)) return [];
  const term = typeof query === 'string' ? normalizeLibrarySearchText(query) : '';
  const selectedCategory = typeof category === 'string' ? normalizeLibrarySearchText(category) : '';
  return items.filter(item => {
    if (!item || typeof item !== 'object') return false;
    const itemCategory = normalizeLibrarySearchText(item.category || 'General');
    const matchesCategory = !selectedCategory || itemCategory === selectedCategory;
    const haystack = normalizeLibrarySearchText(`${item.title || ''} ${item.body || ''}`);
    return matchesCategory && (!term || haystack.includes(term));
  });
}

export function filterProjectChats(chats, projectId) {
  if (!Array.isArray(chats) || typeof projectId !== 'string' || !projectId) return [];
  return chats.filter(chat => chat && chat.projectId === projectId && chat.archived !== true);
}

export function unassignProjectChats(chats, projectId) {
  if (!Array.isArray(chats) || typeof projectId !== 'string' || !projectId) return 0;
  let changed = 0;
  for (const chat of chats) {
    if (chat && chat.projectId === projectId) {
      chat.projectId = '';
      changed++;
    }
  }
  return changed;
}

export function createProjectChatRecord(projectId, title, id, updatedAt = Date.now()) {
  if (typeof projectId !== 'string' || !projectId.trim() || typeof id !== 'string' || !id.trim()) return null;
  const safeTitle = typeof title === 'string' ? title.trim().slice(0, 80) : '';
  return {
    id: id.slice(0, 100),
    title: safeTitle || 'New project chat',
    messages: [],
    pinned: false,
    archived: false,
    projectId: projectId.trim().slice(0, 100),
    updated: Number.isFinite(updatedAt) ? updatedAt : Date.now()
  };
}

export function renameChatFolder(folders, id, name) {
  if (!Array.isArray(folders) || typeof id !== 'string' || !id.trim() || typeof name !== 'string') return false;
  const folder = folders.find(entry => entry && entry.id === id);
  const clean = name.trim().slice(0, 40);
  if (!folder || !clean || folders.some(entry => entry && entry.id !== id && String(entry.name || '').toLowerCase() === clean.toLowerCase())) return false;
  folder.name = clean;
  return true;
}

export function deleteChatFolder(folders, chats, id) {
  if (!Array.isArray(folders) || !Array.isArray(chats) || typeof id !== 'string' || !id.trim()) return false;
  const index = folders.findIndex(folder => folder && folder.id === id);
  if (index < 0) return false;
  folders.splice(index, 1);
  for (const chat of chats) if (chat && chat.folderId === id) chat.folderId = '';
  return true;
}

export function sortConversationChats(chats, mode = 'newest') {
  if (!Array.isArray(chats)) return [];
  const items = chats.filter(Boolean);
  const time = chat => Number.isFinite(Number(chat.updated)) ? Number(chat.updated) : 0;
  if (mode === 'oldest') return items.sort((a, b) => time(a) - time(b));
  if (mode === 'title') return items.sort((a, b) => String(a.title || '').localeCompare(String(b.title || ''), undefined, { sensitivity: 'base', numeric: true }) || time(b) - time(a));
  return items.sort((a, b) => time(b) - time(a));
}


const CHAT_SORT_MODES = new Set(['newest', 'oldest', 'title']);

export function getFolderSortMode(preferences, folderId = '', fallback = 'newest') {
  const safeFallback = CHAT_SORT_MODES.has(fallback) ? fallback : 'newest';
  if (!preferences || typeof preferences !== 'object' || Array.isArray(preferences)) return safeFallback;
  const key = typeof folderId === 'string' && folderId ? folderId : 'all';
  return CHAT_SORT_MODES.has(preferences[key]) ? preferences[key] : safeFallback;
}

export function updateFolderSortPreference(preferences, folderId, mode) {
  if (!CHAT_SORT_MODES.has(mode)) return null;
  const key = typeof folderId === 'string' && folderId ? folderId : 'all';
  const next = preferences && typeof preferences === 'object' && !Array.isArray(preferences) ? { ...preferences } : {};
  next[key] = mode;
  return next;
}


function cloneSnapshotValue(value, seen = new WeakMap()) {
  if (value === null || typeof value !== 'object') return value;
  if (seen.has(value)) return seen.get(value);
  if (Array.isArray(value)) {
    const copy = [];
    seen.set(value, copy);
    value.forEach(item => copy.push(cloneSnapshotValue(item, seen)));
    return copy;
  }
  const prototype = Object.getPrototypeOf(value);
  if (prototype !== Object.prototype && prototype !== null) return value;
  const copy = Object.create(prototype);
  seen.set(value, copy);
  Object.keys(value).forEach(key => { copy[key] = cloneSnapshotValue(value[key], seen); });
  return copy;
}

export function createChatUndoSnapshot(chats, activeId = null) {
  if (!Array.isArray(chats)) return null;
  return {
    chats: chats.filter(Boolean).map(chat => cloneSnapshotValue(chat)),
    activeId: typeof activeId === 'string' ? activeId : null
  };
}

export function restoreChatUndoSnapshot(snapshot) {
  if (!snapshot || !Array.isArray(snapshot.chats)) return null;
  return {
    chats: snapshot.chats.filter(Boolean).map(chat => cloneSnapshotValue(chat)),
    activeId: typeof snapshot.activeId === 'string' ? snapshot.activeId : null
  };
}


export function filterChatFolders(folders, query = '') {
  if (!Array.isArray(folders)) return [];
  const normalize = value => String(value ?? '')
    .normalize('NFKC')
    .normalize('NFKD')
    .replace(/\p{M}/gu, '')
    .toLocaleLowerCase()
    .replace(/\s+/g, ' ')
    .trim();
  const normalized = normalize(query);
  return folders.filter(folder =>
    folder &&
    typeof folder.id === 'string' &&
    typeof folder.name === 'string' &&
    (!normalized || normalize(folder.name).includes(normalized))
  ).slice(0, 100);
}


export function createChatExportBundle(chats, selectedIds, folders = []) {
  if (!Array.isArray(chats) || !Array.isArray(selectedIds)) return null;
  const ids = new Set(selectedIds.filter(id => typeof id === 'string' && id));
  if (!ids.size) return null;
  const conversations = chats.filter(chat => chat && ids.has(chat.id)).map(chat => ({
    ...chat,
    messages: Array.isArray(chat.messages) ? chat.messages.filter(Boolean).map(message => ({ ...message })) : []
  }));
  if (!conversations.length) return null;
  const folderIds = new Set(conversations.map(chat => chat.folderId).filter(id => typeof id === 'string' && id));
  const includedFolders = Array.isArray(folders) ? folders.filter(folder => folder && folderIds.has(folder.id)).map(folder => ({ ...folder })) : [];
  return { format: 'chta-gjk-chat-export', version: 1, exportedAt: new Date().toISOString(), folders: includedFolders, conversations };
}


export function restoreArchivedChats(chats, selectedIds) {
  if (!Array.isArray(chats) || !Array.isArray(selectedIds)) return 0;
  const ids = new Set(selectedIds.filter(id => typeof id === 'string' && id));
  let restored = 0;
  for (const chat of chats) {
    if (chat && ids.has(chat.id) && chat.archived === true) {
      chat.archived = false;
      chat.updated = Date.now();
      restored++;
    }
  }
  return restored;
}


export function claimImportedChatId(rawId, knownIds) {
  if (typeof rawId !== 'string' || !(knownIds instanceof Set)) return '';
  const id = rawId.trim().slice(0, 100);
  if (!id || knownIds.has(id)) return '';
  knownIds.add(id);
  return id;
}

export function normalizeImportedFolder(raw) {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw) ||
      typeof raw.id !== 'string' || typeof raw.name !== 'string') return null;
  const id = raw.id.trim().slice(0, 100);
  const name = raw.name.trim().slice(0, 40);
  if (!id || !name) return null;
  return { id, name, created: Number.isFinite(raw.created) ? raw.created : Date.now() };
}

export function normalizeImportedChat(raw) {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw) ||
      typeof raw.id !== 'string' || !raw.id.trim() || !Array.isArray(raw.messages)) return null;
  const id = raw.id.trim().slice(0, 100);
  if (!id) return null;
  return {
    id,
    title: (typeof raw.title === 'string' && raw.title.trim() ? raw.title.trim() : 'Imported chat').slice(0, 80),
    pinned: raw.pinned === true,
    archived: raw.archived === true,
    tag: typeof raw.tag === 'string' ? raw.tag.trim().slice(0, 24) : '',
    projectId: typeof raw.projectId === 'string' ? raw.projectId.trim().slice(0, 100) : '',
    folderId: typeof raw.folderId === 'string' ? raw.folderId.trim().slice(0, 100) : '',
    updated: Number.isFinite(raw.updated) && raw.updated >= 0 ? raw.updated : Date.now()
  };
}

export function summarizeChatImport(payload, existingChats = [], existingFolders = []) {
  const isFullBackup = payload?.format === 'chta-gjk-local-backup' && Array.isArray(payload.chats);
  const isSelectedExport = payload?.format === 'chta-gjk-chat-export' && Array.isArray(payload.conversations);
  if (!isFullBackup && !isSelectedExport) return null;
  const known = new Set(Array.isArray(existingChats) ? existingChats.map(chat => chat?.id).filter(id => typeof id === 'string') : []);
  let importableChats = 0;
  let duplicateChats = 0;
  let invalidChats = 0;
  for (const chat of (isFullBackup ? payload.chats : payload.conversations).slice(0, 500)) {
    const normalized = normalizeImportedChat(chat);
    if (!normalized) {
      invalidChats++;
      continue;
    }
    const id = normalized.id;
    if (known.has(id)) duplicateChats++;
    else { known.add(id); importableChats++; }
  }
  const validExistingFolders = (Array.isArray(existingFolders) ? existingFolders : [])
    .filter(folder => folder && typeof folder.id === 'string' && typeof folder.name === 'string')
    .slice(0, 100);
  const folderIds = new Set(validExistingFolders.map(folder => folder.id));
  const folderNames = new Set(validExistingFolders.map(folder => folder.name.trim().toLocaleLowerCase()).filter(Boolean));
  let remainingFolderSlots = Math.max(0, 100 - validExistingFolders.length);
  let newFolders = 0;
  for (const raw of (Array.isArray(payload.folders) ? payload.folders : []).slice(0, 100)) {
    const folder = normalizeImportedFolder(raw);
    if (!folder || folderIds.has(folder.id) || folderNames.has(folder.name.toLocaleLowerCase()) || !remainingFolderSlots) continue;
    folderIds.add(folder.id);
    folderNames.add(folder.name.toLocaleLowerCase());
    remainingFolderSlots--;
    newFolders++;
  }
  return { importableChats, duplicateChats, invalidChats, newFolders, limited: (isFullBackup ? payload.chats : payload.conversations).length > 500 };
}


export function normalizeStoredChat(raw, remainingChars = 2_000_000) {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw) ||
      typeof raw.id !== 'string' || !raw.id.trim() ||
      typeof raw.title !== 'string' || !Array.isArray(raw.messages)) return null;
  const id = raw.id.trim().slice(0, 100);
  if (!id) return null;
  const safeMessages = sanitizeImportedMessages(raw.messages, remainingChars);
  return {
    id,
    title: raw.title.trim().slice(0, 80) || 'New chat',
    messages: safeMessages.messages,
    draft: typeof raw.draft === 'string' ? raw.draft.slice(0, 20_000) : '',
    pinned: raw.pinned === true,
    archived: raw.archived === true,
    tag: typeof raw.tag === 'string' ? raw.tag.trim().slice(0, 24) : '',
    projectId: typeof raw.projectId === 'string' ? raw.projectId.trim().slice(0, 100) : '',
    folderId: typeof raw.folderId === 'string' ? raw.folderId.trim().slice(0, 100) : '',
    updated: Number.isFinite(raw.updated) && raw.updated >= 0 ? raw.updated : 0
  };
}

export function normalizeStoredFolders(rawFolders) {
  if (!Array.isArray(rawFolders)) return [];
  const ids = new Set();
  const names = new Set();
  const folders = [];
  for (const raw of rawFolders.slice(0, 5_000)) {
    const folder = normalizeImportedFolder(raw);
    if (!folder) continue;
    const nameKey = folder.name.toLocaleLowerCase();
    if (ids.has(folder.id) || names.has(nameKey)) continue;
    ids.add(folder.id);
    names.add(nameKey);
    folders.push(folder);
    if (folders.length >= 100) break;
  }
  return folders;
}

export function normalizeStoredChats(rawChats, maxChats = 500, maxChars = 2_000_000) {
  if (!Array.isArray(rawChats)) return [];
  const chatLimit = Number.isFinite(maxChats) ? Math.max(0, Math.min(500, Math.floor(maxChats))) : 500;
  let remainingChars = Number.isFinite(maxChars) ? Math.max(0, Math.floor(maxChars)) : 0;
  const ids = new Set();
  const chats = [];
  for (const raw of rawChats.slice(0, 5_000)) {
    if (chats.length >= chatLimit) break;
    const chat = normalizeStoredChat(raw, remainingChars);
    if (!chat || ids.has(chat.id)) continue;
    ids.add(chat.id);
    chats.push(chat);
    remainingChars -= chat.messages.reduce((total, message) => total + message.text.length, 0);
  }
  return chats;
}

export function sanitizeImportedMessages(messages, remainingChars = 2_000_000) {
  if (!Array.isArray(messages)) return { messages: [], consumedChars: 0 };
  let remaining = Number.isFinite(remainingChars) ? Math.max(0, Math.floor(remainingChars)) : 0;
  const clean = [];
  for (const message of messages.slice(-150).reverse()) {
    if (!remaining) break;
    if (!message || (message.role !== 'user' && message.role !== 'assistant') || typeof message.text !== 'string') continue;
    const text = message.text.slice(0, Math.min(20_000, remaining));
    if (!text) continue;
    clean.push({ role: message.role, text });
    remaining -= text.length;
  }
  clean.reverse();
  return { messages: clean, consumedChars: clean.reduce((total, message) => total + message.text.length, 0) };
}

export function setChatTag(chats, selectedIds, tag) {
  if (!Array.isArray(chats) || !Array.isArray(selectedIds) || typeof tag !== 'string') return 0;
  const ids = new Set(selectedIds.filter(id => typeof id === 'string' && id));
  const cleanTag = tag.trim().slice(0, 24);
  let updated = 0;
  for (const chat of chats) {
    if (chat && ids.has(chat.id)) {
      chat.tag = cleanTag;
      chat.updated = Date.now();
      updated++;
    }
  }
  return updated;
}


export function isBulkChatAction(action) {
  return ['delete', 'archive', 'pin', 'unpin', 'move'].includes(action);
}

export function duplicateSelectedChats(chats, selectedIds, now = Date.now()) {
  if (!Array.isArray(chats) || !Array.isArray(selectedIds)) return [];
  const ids = new Set(selectedIds.filter(id => typeof id === 'string' && id));
  const known = new Set(chats.filter(Boolean).map(chat => chat.id));
  const copies = [];
  for (const chat of chats) {
    if (!chat || !ids.has(chat.id)) continue;
    let id = '';
    let attempt = 0;
    do {
      id = String(chat.id).slice(0, 70) + '-copy-' + String(now) + '-' + String(copies.length + attempt);
      attempt++;
    } while (known.has(id));
    known.add(id);
    copies.push({
      ...chat,
      id,
      title: ('Copy of ' + (typeof chat.title === 'string' ? chat.title : 'Untitled chat')).slice(0, 80),
      messages: Array.isArray(chat.messages) ? chat.messages.filter(Boolean).map(message => ({ ...message })) : [],
      pinned: false,
      archived: false,
      updated: now
    });
  }
  return copies;
}
