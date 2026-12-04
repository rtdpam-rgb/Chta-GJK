/* Chta GJK — advanced local conversation search. */
(() => {
  'use strict';
  const trigger = document.querySelector('#searchOpen');
  if (!trigger) return;
  const dialog = document.createElement('section');
  dialog.className = 'chat-search-dialog';
  dialog.hidden = true;
  dialog.setAttribute('role', 'dialog');
  dialog.setAttribute('aria-modal', 'true');
  dialog.setAttribute('aria-labelledby', 'chatSearchTitle');
  dialog.innerHTML = '<div class="chat-search-card"><header><div><h2 id="chatSearchTitle">Search conversations</h2><p>Search message text, titles and tags, then narrow by date or speaker.</p></div><button type="button" data-search-close aria-label="Close search">×</button></header><label class="chat-search-input-wrap"><span>⌕</span><input type="search" id="chatSearchInput" placeholder="Search messages and chat titles…" autocomplete="off" aria-label="Search conversations"></label><div class="chat-search-advanced"><label>Speaker<select id="chatSearchRole"><option value="all">All messages</option><option value="user">Your messages</option><option value="assistant">Assistant replies</option></select></label><label>Updated after<input type="date" id="chatSearchFrom"></label><label>Updated before<input type="date" id="chatSearchTo"></label></div><div class="chat-search-filters"><label><input type="checkbox" id="chatSearchArchived"> Include archived chats</label><span id="chatSearchCount" aria-live="polite">Type to search</span></div><div class="chat-search-results" id="chatSearchResults" aria-live="polite"></div><footer><kbd>Esc</kbd><span>to close</span><kbd>Enter</kbd><span>to open first result</span></footer></div>';
  document.body.append(dialog);
  const input = dialog.querySelector('#chatSearchInput');
  const results = dialog.querySelector('#chatSearchResults');
  const count = dialog.querySelector('#chatSearchCount');
  const archived = dialog.querySelector('#chatSearchArchived');
  const role = dialog.querySelector('#chatSearchRole');
  const from = dialog.querySelector('#chatSearchFrom');
  const to = dialog.querySelector('#chatSearchTo');
  let matches = [];
  function appendHighlighted(target, value, query) {
    const text = String(value || '');
    const terms = query.trim().split(/\s+/).filter(Boolean);
    if (!terms.length) { target.textContent = text; return; }
    const lower = text.toLocaleLowerCase();
    const ranges = [];
    for (const term of terms) {
      const needle = term.toLocaleLowerCase();
      if (!needle) continue;
      let offset = 0, found;
      while ((found = lower.indexOf(needle, offset)) !== -1) {
        ranges.push([found, found + needle.length]);
        offset = found + needle.length;
      }
    }
    ranges.sort((a, b) => a[0] - b[0] || b[1] - a[1]);
    let cursor = 0;
    for (const range of ranges) {
      if (range[0] < cursor) continue;
      target.append(document.createTextNode(text.slice(cursor, range[0])));
      const mark = document.createElement('mark');
      mark.textContent = text.slice(range[0], range[1]);
      target.append(mark);
      cursor = range[1];
    }
    target.append(document.createTextNode(text.slice(cursor)));
  }
  function render() {
    const query = input.value.trim();
    results.replaceChildren();
    matches = [];
    if (!query) {
      count.textContent = 'Type to search';
      const hint = document.createElement('p');
      hint.className = 'chat-search-empty';
      hint.textContent = 'Search a phrase, then narrow by speaker or conversation update date.';
      results.append(hint);
      return;
    }
    if (from.value && to.value && from.value > to.value) {
      count.textContent = 'Choose a valid date range';
      const hint = document.createElement('p');
      hint.className = 'chat-search-empty';
      hint.textContent = 'The start date must be on or before the end date.';
      results.append(hint);
      return;
    }
    const history = window.ChtaGJKHistory;
    if (!history?.search) { count.textContent = 'Chat history is still loading'; return; }
    matches = history.search(query, { role: role.value, from: from.value, to: to.value })
      .filter(item => archived.checked || !item.archived);
    count.textContent = matches.length + ' result' + (matches.length === 1 ? '' : 's');
    if (!matches.length) {
      const empty = document.createElement('p');
      empty.className = 'chat-search-empty';
      empty.textContent = 'No matches. Try another query, speaker, date range or archived-chat setting.';
      results.append(empty);
      return;
    }
    matches.slice(0, 80).forEach((item, index) => {
      const button = document.createElement('button');
      button.type = 'button';
      button.className = 'chat-search-result';
      button.dataset.searchIndex = String(index);
      const title = document.createElement('strong');
      appendHighlighted(title, item.title, query);
      const snippet = document.createElement('p');
      appendHighlighted(snippet, item.snippet || 'No message preview available', query);
      const meta = document.createElement('small');
      const speaker = item.matchedRole === 'user' ? 'Your message' : item.matchedRole === 'assistant' ? 'Assistant reply' : 'Title or tag';
      meta.textContent = [item.archived ? 'Archived' : 'Chat', speaker,
        item.matchCount + ' matching message' + (item.matchCount === 1 ? '' : 's'),
        new Date(item.updated || Date.now()).toLocaleDateString()].join(' · ');
      button.append(title, snippet, meta);
      results.append(button);
    });
  }
  function open() {
    dialog.hidden = false;
    input.value = '';
    archived.checked = false;
    role.value = 'all';
    from.value = '';
    to.value = '';
    render();
    input.focus();
  }
  function close() { dialog.hidden = true; trigger.focus(); }
  trigger.addEventListener('click', open);
  dialog.addEventListener('click', event => {
    if (event.target === dialog || event.target.closest('[data-search-close]')) { close(); return; }
    const button = event.target.closest('[data-search-index]');
    if (!button) return;
    const item = matches[Number(button.dataset.searchIndex)];
    if (!item) return;
    if (window.ChtaGJKHistory?.selectChat(item.id, item.matchedMessageIndex)) {
      close();
      document.querySelector('#sidebar')?.classList.remove('open');
    }
  });
  input.addEventListener('input', render);
  [archived, role, from, to].forEach(control => control.addEventListener('change', render));
  dialog.addEventListener('keydown', event => {
    if (event.key === 'Escape') { event.preventDefault(); close(); }
    if (event.key === 'Enter' && !event.isComposing) {
      const first = results.querySelector('[data-search-index]');
      if (first) { event.preventDefault(); first.click(); }
    }
  });
  document.addEventListener('keydown', event => {
    if (dialog.hidden && (event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'f'
      && !/input|textarea/i.test(document.activeElement?.tagName || '')) {
      event.preventDefault();
      open();
    }
  });
})();
