export function updateLibraryItem(items, id, updates) {
  if (!Array.isArray(items) || typeof id !== 'string' || !id || !updates || typeof updates !== 'object') return false;
  const item = items.find(entry => entry && entry.id === id);
  if (!item) return false;
  const title = typeof updates.title === 'string' ? updates.title.trim().slice(0, 80) : item.title;
  const body = typeof updates.body === 'string' ? updates.body.trim().slice(0, 6000) : item.body;
  if (!title || !body) return false;
  item.title = title;
  item.body = body;
  item.updatedAt = new Date().toISOString();
  return true;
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
