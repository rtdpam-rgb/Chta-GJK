/* Chta GJK — browser-local conversation history.
   Chats stay on this device/browser; this is not cloud sync or account storage. */
(() => {
  'use strict';
  const STORAGE_KEY = 'cgjk-conversations-v1';
  const messagesEl = document.getElementById('messages');
  const historyEl = document.getElementById('historyList');
  const welcomeEl = document.getElementById('welcome');
  const inputEl = document.getElementById('promptInput');
  if (!messagesEl || !historyEl || !inputEl) return;

  let conversations = [];
  let activeId = null;
  let restoring = false;

  try {
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEY) || '[]');
    if (Array.isArray(saved)) conversations = saved.filter(c =>
      c && typeof c.id === 'string' && Array.isArray(c.messages)
    );
  } catch (error) {
    console.warn('Chta GJK could not read local chat history.', error);
  }

  const makeId = () => (window.crypto && crypto.randomUUID)
    ? crypto.randomUUID()
    : 'chat-' + Date.now() + '-' + Math.random().toString(16).slice(2);

  function persist() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(conversations));
    } catch (error) {
      console.warn('Chta GJK could not save chat history.', error);
      if (typeof window.toast === 'function') window.toast('Storage is full; this chat may not be saved.');
    }
  }

  function currentMessages() {
    return [...messagesEl.querySelectorAll('.message')].map(row => ({
      role: row.classList.contains('user') ? 'user' : 'assistant',
      text: row.querySelector('.bubble')?.textContent || '',
      time: row.querySelector('.message-timestamp')?.textContent || ''
    })).filter(m => m.text.trim());
  }

  function ensureActive(firstText) {
    if (activeId) return conversations.find(c => c.id === activeId);
    const chat = {
      id: makeId(),
      title: (firstText || 'New conversation').replace(/\s+/g, ' ').trim().slice(0, 42) || 'New conversation',
      updatedAt: Date.now(),
      messages: []
    };
    conversations.unshift(chat);
    activeId = chat.id;
    return chat;
  }

  function saveActive() {
    if (restoring) return;
    const items = currentMessages();
    if (!items.length) return;
    const firstUser = items.find(m => m.role === 'user');
    const chat = ensureActive(firstUser?.text);
    if (!chat) return;
    chat.messages = items;
    chat.updatedAt = Date.now();
    if (firstUser && chat.title === 'New conversation') {
      chat.title = firstUser.text.replace(/\s+/g, ' ').trim().slice(0, 42);
    }
    conversations.sort((a, b) => b.updatedAt - a.updatedAt);
    persist();
    renderHistory();
  }

  function renderHistory() {
    historyEl.replaceChildren();
    const visible = conversations.slice(0, 60);
    if (!visible.length) {
      const empty = document.createElement('span');
      empty.className = 'empty-pinned';
      empty.textContent = 'Your saved conversations will appear here';
      historyEl.append(empty);
      return;
    }
    visible.forEach(chat => {
      const button = document.createElement('button');
      button.type = 'button';
      button.className = 'history-item' + (chat.id === activeId ? ' selected' : '');
      button.dataset.chatId = chat.id;
      button.textContent = chat.title || 'New conversation';
      button.title = chat.title || 'New conversation';
      historyEl.append(button);
    });
  }

  function restoreChat(id) {
    const chat = conversations.find(c => c.id === id);
    if (!chat) return;
    activeId = id;
    restoring = true;
    messagesEl.replaceChildren();
    chat.messages.forEach(item => {
      const row = document.createElement('div');
      row.className = 'message ' + (item.role === 'user' ? 'user' : 'assistant');
      if (item.role !== 'user') {
        const mark = document.createElement('div');
        mark.className = 'assistant-mark';
        const img = document.createElement('img');
        img.src = 'assets/brand-mark.svg';
        img.alt = 'Chta GJK';
        mark.append(img);
        row.append(mark);
      }
      const bubble = document.createElement('div');
      bubble.className = 'bubble';
      bubble.textContent = item.text;
      row.append(bubble);
      if (item.time) {
        const stamp = document.createElement('div');
        stamp.className = 'message-timestamp ' + (item.role === 'user' ? 'timestamp-user' : 'timestamp-assistant');
        stamp.textContent = item.time;
        row.append(stamp);
      }
      messagesEl.append(row);
    });
    welcomeEl?.classList.toggle('hidden', chat.messages.length > 0);
    historyEl.querySelectorAll('.history-item').forEach(item =>
      item.classList.toggle('selected', item.dataset.chatId === activeId)
    );
    restoring = false;
    document.getElementById('chatArea')?.scrollTo({ top: messagesEl.scrollHeight, behavior: 'auto' });
    document.getElementById('sidebar')?.classList.remove('open');
    if (document.getElementById('overlay') && !document.querySelector('.modal:not(.hidden),.search-modal:not(.hidden)')) {
      document.getElementById('overlay').classList.add('hidden');
    }
  }

  historyEl.addEventListener('click', event => {
    const button = event.target.closest('[data-chat-id]');
    if (button) restoreChat(button.dataset.chatId);
  });

  document.getElementById('newChat')?.addEventListener('click', () => {
    activeId = null;
    renderHistory();
  });

  const searchInput = document.getElementById('searchInput');
  searchInput?.addEventListener('input', () => {
    const query = searchInput.value.trim().toLowerCase();
    historyEl.querySelectorAll('.history-item').forEach(item => {
      item.hidden = !item.textContent.toLowerCase().includes(query);
    });
  });

  const observer = new MutationObserver(() => {
    if (!restoring) saveActive();
  });
  observer.observe(messagesEl, { childList: true, subtree: true, characterData: true });

  renderHistory();
  if (conversations.length) restoreChat(conversations[0].id);
})();
