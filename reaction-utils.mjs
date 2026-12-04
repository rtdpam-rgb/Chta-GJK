export const MESSAGE_REACTIONS = Object.freeze(['👍', '❤️', '😂', '😮', '🎉']);

export function toggleReaction(current, next) {
  if (!MESSAGE_REACTIONS.includes(next)) return current || '';
  return current === next ? '' : next;
}

export function normalizeReaction(value) {
  return MESSAGE_REACTIONS.includes(value) ? value : '';
}
