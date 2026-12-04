(() => {
  'use strict';

  const input = document.getElementById('promptInput');
  const sendButton = document.getElementById('sendBtn');
  const newChatButton = document.getElementById('newChat');
  const messages = document.getElementById('messages');
  if (!input || !sendButton || !newChatButton || !messages) return;

  const STORAGE_KEY = 'chta-gjk-composer-draft-v1';
  const MAX_DRAFT_LENGTH = 100000;
  let saveTimer = null;

  const clearDraft = () => {
    if (saveTimer) clearTimeout(saveTimer);
    saveTimer = null;
    try { localStorage.removeItem(STORAGE_KEY); } catch {}
  };

  const saveDraft = () => {
    if (saveTimer) clearTimeout(saveTimer);
    saveTimer = setTimeout(() => {
      const value = input.value.slice(0, MAX_DRAFT_LENGTH);
      try {
        if (value.trim()) localStorage.setItem(STORAGE_KEY, value);
        else localStorage.removeItem(STORAGE_KEY);
      } catch {
        // Draft persistence is best-effort; never interrupt composing.
      }
    }, 250);
  };

  try {
    const savedDraft = localStorage.getItem(STORAGE_KEY);
    if (!input.value && savedDraft) {
      input.value = savedDraft.slice(0, MAX_DRAFT_LENGTH);
      input.dispatchEvent(new Event('input', { bubbles: true }));
    }
  } catch {}

  input.addEventListener('input', saveDraft);
  newChatButton.addEventListener('click', clearDraft);

  // A message row is added when a send starts; clear the saved copy so an
  // already-submitted prompt is not restored as a duplicate after reload.
  const observer = new MutationObserver(records => {
    if (records.some(record => [...record.addedNodes].some(node =>
      node.nodeType === Node.ELEMENT_NODE &&
      (node.matches?.('.message') || node.querySelector?.('.message'))
    ))) clearDraft();
  });
  observer.observe(messages, { childList: true, subtree: true });

  // Also clear immediately on send; the observer covers keyboard submission.
  sendButton.addEventListener('click', () => {
    if (input.value.trim()) clearDraft();
  });

  window.addEventListener('pagehide', () => {
    if (saveTimer) {
      clearTimeout(saveTimer);
      saveTimer = null;
      const value = input.value.slice(0, MAX_DRAFT_LENGTH);
      try {
        if (value.trim()) localStorage.setItem(STORAGE_KEY, value);
        else localStorage.removeItem(STORAGE_KEY);
      } catch {}
    }
  });
})();
