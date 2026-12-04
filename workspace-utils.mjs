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
