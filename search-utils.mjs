
function findNormalizedMatchOffset(value, term) {
  let normalized = '';
  const originalOffsets = [];
  for (let index = 0; index < value.length;) {
    const codePoint = String.fromCodePoint(value.codePointAt(index));
    const chunk = codePoint.normalize('NFKC').toLocaleLowerCase();
    for (const character of chunk) {
      const normalizedCharacter = /[\\p{P}\\p{S}\\s]/u.test(character) ? ' ' : character;
      if (normalizedCharacter === ' ' && (!normalized || normalized.endsWith(' '))) continue;
      normalized += normalizedCharacter;
      originalOffsets.push(index);
    }
    index += codePoint.length;
  }
  const trimmed = normalized.trimStart();
  const matchIndex = trimmed.indexOf(term);
  if (matchIndex < 0) return 0;
  const leadingWhitespace = normalized.length - trimmed.length;
  return originalOffsets[matchIndex + leadingWhitespace] ?? 0;
}

function normalizeSearchText(value) {
  return String(value || '').normalize('NFKC').toLocaleLowerCase()
    .replace(/[\\p{P}\\p{S}]+/gu, ' ').replace(/\\s+/g, ' ').trim();
}

function dateBoundary(value, end = false) {
  if (!value) return null;
  const parts = value.split('-').map(Number);
  if (parts.length !== 3 || parts.some(part => !Number.isInteger(part))) return null;
  const date = new Date(parts[0], parts[1] - 1, parts[2], end ? 23 : 0, end ? 59 : 0, end ? 59 : 0, end ? 999 : 0);
  return Number.isNaN(date.getTime()) ? null : date.getTime();
}

export function searchChats(chats, query, options = {}) {
  const terms = normalizeSearchText(query).split(' ').filter(Boolean);
  if (!terms.length || !Array.isArray(chats)) return [];
  const role = ['user', 'assistant'].includes(options.role) ? options.role : 'all';
  const from = dateBoundary(options.from);
  const to = dateBoundary(options.to, true);
  return chats.map(chat => {
    const updated = Number.isFinite(chat.updated) ? chat.updated : 0;
    if (from !== null && updated < from) return null;
    if (to !== null && updated > to) return null;
    const title = typeof chat.title === 'string' && chat.title ? chat.title : 'New chat';
    const tag = typeof chat.tag === 'string' ? chat.tag : '';
    const messages = Array.isArray(chat.messages) ? chat.messages : [];
    const entries = messages.map((item, index) => ({
      item, index, text: typeof item?.text === 'string' ? item.text : '',
      normalized: normalizeSearchText(item?.text)
    })).filter(entry => role === 'all' || entry.item?.role === role);
    const titleText = normalizeSearchText(title);
    const tagText = normalizeSearchText(tag);
    const normalizedMessages = entries.map(entry => entry.normalized);
    const allText = role === 'all' ? [titleText, tagText, ...normalizedMessages].join(' ') : normalizedMessages.join(' ');
    if (!terms.every(term => allText.includes(term))) return null;
    const matchingMessages = entries.filter(entry => terms.every(term => entry.normalized.includes(term)));
    const relevantMessages = entries.map(entry => ({
      ...entry, termMatches: terms.filter(term => entry.normalized.includes(term)).length
    })).filter(entry => entry.termMatches > 0)
      .sort((a, b) => b.termMatches - a.termMatches || a.index - b.index);
    const bestMessage = relevantMessages[0];
    const tagMatches = role === 'all' && terms.every(term => tagText.includes(term));
    const titleMatches = role === 'all' && terms.every(term => titleText.includes(term));
    const sourceText = bestMessage?.text || (tagMatches ? 'Tag: ' + tag : title);
    const firstIndex = findNormalizedMatchOffset(sourceText, terms[0]);
    const snippet = sourceText.length > 140
      ? '…' + sourceText.slice(Math.max(0, firstIndex - 50), Math.min(sourceText.length, firstIndex + 90)) + '…'
      : sourceText;
    const score = (titleMatches ? 100 : 0) + (titleText.startsWith(terms[0]) ? 30 : 0)
      + (tagMatches ? 20 : 0) + Math.min(matchingMessages.length, 10);
    return {
      id: chat.id, title, tag, snippet, matchCount: matchingMessages.length,
      matchedMessageIndex: bestMessage?.index ?? -1,
      matchedRole: bestMessage?.item?.role || (tagMatches ? 'tag' : 'title'),
      updated, pinned: chat.pinned === true, archived: chat.archived === true, score
    };
  }).filter(Boolean).sort((a, b) => b.score - a.score || b.updated - a.updated);
}
