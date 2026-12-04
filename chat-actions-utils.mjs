/**
 * Build a bounded AI request context without mutating the rendered conversation.
 * Editing includes the edited user message and excludes everything after it.
 * Regeneration excludes the target assistant response and anything after it.
 */
export function buildChatRequestHistory(rows, options = {}) {
  if (!Array.isArray(rows)) return [];
  const settings = options && typeof options === 'object' && !Array.isArray(options) ? options : {};
  const { editIndex = -1, regenerateIndex = -1, editedText = '', limit = 20 } = settings;
  const safeLimit = Number.isInteger(limit) && limit > 0 ? Math.min(limit, 150) : 20;
  let selected = rows;
  if (Number.isInteger(editIndex) && editIndex >= 0 && editIndex < rows.length) {
    selected = rows.slice(0, editIndex + 1);
  } else if (Number.isInteger(regenerateIndex) && regenerateIndex >= 0 && regenerateIndex < rows.length) {
    selected = rows.slice(0, regenerateIndex);
  }
  return selected
    .map((row, index) => {
      const role = row?.role;
      if (role !== 'user' && role !== 'assistant') return null;
      return {
        role,
        content: index === editIndex ? String(editedText ?? '') : String(row?.content ?? '')
      };
    })
    .filter(message => message && message.content.trim())
    .slice(-safeLimit);
}
