
function findNormalizedMatchOffset(value, term) {
  let normalized = '';
  const originalOffsets = [];

  for (let index = 0; index < value.length;) {
    const codePoint = String.fromCodePoint(value.codePointAt(index));
    const chunk = codePoint.normalize('NFKC').toLocaleLowerCase();
    for (const character of chunk) {
      const normalizedCharacter = /[\\p{P}\\p{S}\\s]/u.test(character) ? ' ' : character;
      if (normalizedCharacter === ' ') {
        if (!normalized || normalized.endsWith(' ')) continue;
      }
      normalized += normalizedCharacter;
      originalOffsets.push(index);
    }
    index += codePoint.length;
  }

  const matchIndex = normalized.trimStart().indexOf(term);
  if (matchIndex < 0) return 0;
  const leadingWhitespace = normalized.length - normalized.trimStart().length;
  return originalOffsets[matchIndex + leadingWhitespace] ?? 0;
}

function normalizeSearchText(value) {
  return String(value || '')
    .normalize('NFKC')
    .toLocaleLowerCase()
    .replace(/[\p{P}\p{S}]+/gu, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

export function searchChats(chats, query) {
  const terms = normalizeSearchText(query).split(' ').filter(Boolean);
  if (!terms.length || !Array.isArray(chats)) return [];

  return chats.filter(chat => chat && typeof chat === 'object' && !Array.isArray(chat) && typeof chat.id === 'string').map(chat => {
    const title = typeof chat.title === 'string' && chat.title ? chat.title : 'New chat';
    const tag = typeof chat.tag === 'string' ? chat.tag : '';
    const messages = Array.isArray(chat.messages) ? chat.messages : [];
    const titleText = normalizeSearchText(title);
    const tagText = normalizeSearchText(tag);
    const messageTexts = messages.map(item => typeof item?.text === 'string' ? item.text : '');
    const normalizedMessages = messageTexts.map(normalizeSearchText);
    const allText = [titleText, tagText, ...normalizedMessages].join(' ');
    if (!terms.every(term => allText.includes(term))) return null;

    const messageEntries = messages.map((item, index) => ({
      item,
      text: messageTexts[index],
      normalized: normalizedMessages[index]
    }));
    const matchingMessages = messageEntries.filter(entry =>
      terms.every(term => entry.normalized.includes(term))
    );
    // A chat can match across its title, tag, and separate messages. Show the
    // most relevant matching message even when no single message has every term.
    const relevantMessages = messageEntries.map((entry, index) => ({
      ...entry, index, termMatches: terms.filter(term => entry.normalized.includes(term)).length
    })).filter(entry => entry.termMatches > 0)
      .sort((a, b) => b.termMatches - a.termMatches || a.index - b.index);
    const bestMessage = relevantMessages[0];
    const tagMatches = terms.every(term => tagText.includes(term));
    const titleMatches = terms.every(term => titleText.includes(term));
    const sourceText = bestMessage?.text || (tagMatches ? 'Tag: ' + tag : title);
    // Map the normalized match back to the original string so removed
    // punctuation, collapsed whitespace, and compatibility characters do not
    // shift the snippet window away from the actual match.
    const firstIndex = findNormalizedMatchOffset(sourceText, terms[0]);
    const snippet = sourceText.length > 140
      ? '…' + sourceText.slice(Math.max(0, firstIndex - 50), Math.min(sourceText.length, firstIndex + 90)) + '…'
      : sourceText;
    const score = (titleMatches ? 100 : 0)
      + (titleText.startsWith(terms[0]) ? 30 : 0)
      + (tagMatches ? 20 : 0)
      + Math.min(matchingMessages.length, 10);

    return {
      id: chat.id,
      title,
      tag,
      snippet,
      matchCount: matchingMessages.length,
      matchedMessageIndex: bestMessage?.index ?? -1,
      matchedRole: bestMessage?.item?.role || (tagMatches ? 'tag' : 'title'),
      updated: Number.isFinite(chat.updated) ? chat.updated : 0,
      pinned: chat.pinned === true,
      archived: chat.archived === true,
      score
    };
  }).filter(Boolean).sort((a, b) => b.score - a.score || b.updated - a.updated);
}
