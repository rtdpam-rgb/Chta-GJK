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

export function filterLibraryItems(items, query = '', category = '') {
  if (!Array.isArray(items)) return [];
  const term = typeof query === 'string' ? query.trim().toLowerCase() : '';
  const selectedCategory = typeof category === 'string' ? category.trim() : '';
  return items.filter(item => {
    if (!item || typeof item !== 'object') return false;
    const itemCategory = item.category || 'General';
    const matchesCategory = !selectedCategory || itemCategory === selectedCategory;
    const haystack = `${item.title || ''} ${item.body || ''}`.toLowerCase();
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
