/**
 * Build a bounded AI request context without mutating the rendered conversation.
 * Editing includes the edited user message and excludes everything after it.
 * Regeneration excludes the target assistant response and anything after it.
 */
export function buildChatRequestHistory(rows, {
  editIndex = -1,
  regenerateIndex = -1,
  editedText = '',
  limit = 20
} = {}) {
  if (!Array.isArray(rows)) return [];
  const safeLimit = Number.isInteger(limit) && limit > 0 ? Math.min(limit, 150) : 20;
  let selected = rows;
  if (Number.isInteger(editIndex) && editIndex >= 0 && editIndex < rows.length) {
    selected = rows.slice(0, editIndex + 1);
  } else if (Number.isInteger(regenerateIndex) && regenerateIndex >= 0 && regenerateIndex < rows.length) {
    selected = rows.slice(0, regenerateIndex);
  }
  return selected
    .map((row, index) => ({
      role: row?.role === 'assistant' ? 'assistant' : 'user',
      content: index === editIndex ? String(editedText ?? '') : String(row?.content ?? '')
    }))
    .filter(message => message.content.trim())
    .slice(-safeLimit);
}
