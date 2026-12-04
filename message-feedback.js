(() => {
  'use strict';

  const STORAGE_KEY = 'chta-gjk-message-feedback-v1';
  const ACTIONS = ['helpful', 'not-helpful'];
  let feedback = {};

  const readStore = () => {
    try {
      const parsed = JSON.parse(localStorage.getItem(STORAGE_KEY) || '{}');
      feedback = parsed && typeof parsed === 'object' && !Array.isArray(parsed)
        ? Object.fromEntries(Object.entries(parsed).filter(([key, value]) => typeof key === 'string' && ACTIONS.includes(value)).slice(-500))
        : {};
    } catch {
      feedback = {};
    }
  };

  const writeStore = () => {
    try {
      const entries = Object.entries(feedback).slice(-500);
      feedback = Object.fromEntries(entries);
      localStorage.setItem(STORAGE_KEY, JSON.stringify(feedback));
      return true;
    } catch {
      return false;
    }
  };

  const hash = value => {
    let result = 2166136261;
    for (let index = 0; index < value.length; index++) {
      result ^= value.charCodeAt(index);
      result = Math.imul(result, 16777619);
    }
    return (result >>> 0).toString(36);
  };

  const messageKey = row => {
    const text = row.querySelector('.bubble')?.innerText?.trim() || '';
    if (!text) return '';
    const chatId = document.querySelector('.history-item.selected[data-chat-id]')?.dataset.chatId || 'current';
    const rows = [...(row.parentElement?.querySelectorAll('.message.assistant') || [])];
    const index = rows.indexOf(row);
    return chatId + ':' + index + ':' + hash(text);
  };

  const render = row => {
    if (!row?.classList.contains('assistant')) return;
    const key = messageKey(row);
    if (!key) return;
    const selected = feedback[key] || '';
    for (const action of ACTIONS) {
      const button = row.querySelector('[data-message-action="' + action + '"]');
      if (!button) continue;
      const active = selected === action;
      button.classList.toggle('active', active);
      button.setAttribute('aria-pressed', String(active));
      button.title = action === 'helpful'
        ? (active ? 'Marked helpful' : 'Helpful')
        : (active ? 'Marked not helpful' : 'Not helpful');
    }
  };

  readStore();

  document.addEventListener('click', event => {
    const button = event.target.closest('[data-message-action="helpful"],[data-message-action="not-helpful"]');
    if (!button) return;
    const row = button.closest('.message.assistant');
    if (!row) return;
    event.preventDefault();
    event.stopImmediatePropagation();

    const key = messageKey(row);
    if (!key) return;
    const action = button.dataset.messageAction;
    const nextValue = feedback[key] === action ? '' : action;
    // Reinsert changed entries so the 500-item cap retains the most recently used votes.
    delete feedback[key];
    if (nextValue) feedback[key] = nextValue;
    if (!feedback[key]) delete feedback[key];

    if (!writeStore()) {
      if (typeof window.toast === 'function') window.toast('Feedback could not be saved in this browser');
    }
    render(row);
    const label = feedback[key] === 'helpful' ? 'Marked helpful' :
      feedback[key] === 'not-helpful' ? 'Marked not helpful' : 'Feedback removed';
    const toast = document.getElementById('toast');
    if (toast) {
      toast.textContent = label;
      toast.classList.remove('hidden');
      clearTimeout(toast._feedbackTimer);
      toast._feedbackTimer = setTimeout(() => toast.classList.add('hidden'), 1800);
    }
  }, true);

  const observer = new MutationObserver(records => {
    for (const record of records) {
      for (const node of record.addedNodes) {
        if (node.nodeType !== Node.ELEMENT_NODE) continue;
        if (node.matches?.('.message.assistant')) render(node);
        node.querySelectorAll?.('.message.assistant').forEach(render);
      }
    }
  });

  const messages = document.getElementById('messages');
  if (messages) {
    messages.querySelectorAll('.message.assistant').forEach(render);
    observer.observe(messages, { childList: true, subtree: true });
  }

  const renderAll = () => document.querySelectorAll('#messages .message.assistant').forEach(render);

  document.addEventListener('chta:chat-restored', renderAll);
  window.addEventListener('storage', event => {
    if (event.key !== STORAGE_KEY) return;
    readStore();
    renderAll();
  });
})();
