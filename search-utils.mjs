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
  const normalizedQuery = normalizeSearchText(query);
  const terms = normalizedQuery.split(' ').filter(Boolean);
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
      normalized: normalizedMessages[index],
      index
    })).filter(entry => terms.every(term => entry.normalized.includes(term)));
    const phraseInTitle = titleText.includes(normalizedQuery);
    const phraseInTag = tagText.includes(normalizedQuery);
    const phraseInMessage = matchingMessages.some(entry => entry.normalized.includes(normalizedQuery));
    const bestMessage = matchingMessages.slice().sort((a, b) => {
      const aPhrase = a.normalized.includes(normalizedQuery) ? 1 : 0;
      const bPhrase = b.normalized.includes(normalizedQuery) ? 1 : 0;
      return bPhrase - aPhrase || a.index - b.index;
    })[0];
    const tagMatches = terms.every(term => tagText.includes(term));
    const titleMatches = terms.every(term => titleText.includes(term));
    const sourceText = bestMessage?.text || (tagMatches ? 'Tag: ' + tag : title);
    const snippet = sourceText.length > 140
      ? sourceText.slice(0, 137).trimEnd() + '…'
      : sourceText;
    const score = (titleMatches ? 100 : 0)
      + (titleText.startsWith(terms[0]) ? 30 : 0)
      + (phraseInTitle ? 45 : 0)
      + (tagMatches ? 20 : 0)
      + (phraseInTag ? 20 : 0)
      + (phraseInMessage ? 12 : 0)
      + Math.min(matchingMessages.length, 10)
      + (chat.pinned === true ? 3 : 0)
      - (chat.archived === true ? 2 : 0);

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
