function normalizeSearchText(value) {
  return String(value || '')
    .normalize('NFKC')
    .replace(/[\u200B\u2060\uFEFF]/g, ' ')
    .toLocaleLowerCase()
    .replace(/[\p{P}\p{S}]+/gu, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

export function searchChats(chats, query) {
  const terms = normalizeSearchText(query).split(' ').filter(Boolean);
  if (!terms.length || !Array.isArray(chats)) return [];

  return chats.map(chat => {
    const title = typeof chat.title === 'string' && chat.title ? chat.title : 'New chat';
    const tag = typeof chat.tag === 'string' ? chat.tag : '';
    const messages = Array.isArray(chat.messages) ? chat.messages : [];
    const titleText = normalizeSearchText(title);
    const tagText = normalizeSearchText(tag);
    const messageTexts = messages.map(item => typeof item?.text === 'string' ? item.text : '');
    const normalizedMessages = messageTexts.map(normalizeSearchText);
    const allText = [titleText, tagText, ...normalizedMessages].join(' ');
    if (!terms.every(term => allText.includes(term))) return null;

    const matchingMessages = messages.map((item, index) => ({
      item,
      text: messageTexts[index],
      normalized: normalizedMessages[index]
    })).filter(entry => terms.every(term => entry.normalized.includes(term)));
    const bestMessage = matchingMessages[0];
    const tagMatches = terms.every(term => tagText.includes(term));
    const titleMatches = terms.every(term => titleText.includes(term));
    const sourceText = bestMessage?.text || (tagMatches ? 'Tag: ' + tag : title);
    const sourceLower = normalizeSearchText(sourceText);
    const firstIndex = Math.max(0, sourceLower.indexOf(terms[0]));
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
      matchedRole: bestMessage?.item?.role || (tagMatches ? 'tag' : 'title'),
      updated: Number.isFinite(chat.updated) ? chat.updated : 0,
      pinned: chat.pinned === true,
      archived: chat.archived === true,
      score
    };
  }).filter(Boolean).sort((a, b) => b.score - a.score || b.updated - a.updated);
}
