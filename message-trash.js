/* Chta GJK — recover deleted messages from a local recycle bin. */
import { keepDialogFocus } from './dialog-utils.mjs';
import { isRelevantStorageEvent, removeItemAfterSuccessfulWrite } from './storage-utils.mjs';

(() => {
  'use strict';
  const KEY = 'chta-gjk-message-trash-v1';
  const messages = document.querySelector('#messages');
  const trigger = document.querySelector('#messageTrashOpen');
  if (!messages || !trigger) return;
  const read = () => { try { const value = JSON.parse(localStorage.getItem(KEY) || '[]'); return Array.isArray(value) ? value : []; } catch { return []; } };
  const write = items => { try { localStorage.setItem(KEY, JSON.stringify(items.slice(-200))); return true; } catch { notify('Recycle Bin storage is full'); return false; } };
  const notify = message => { const toast = document.querySelector('#toast'); if (toast) { toast.textContent = message; toast.classList.remove('hidden'); clearTimeout(notify.timer); notify.timer = setTimeout(() => toast.classList.add('hidden'), 2600); } };
  const dialog = document.createElement('section');
  dialog.className = 'message-trash-dialog';
  dialog.hidden = true;
  dialog.setAttribute('role', 'dialog');
  dialog.setAttribute('aria-modal', 'true');
  dialog.setAttribute('aria-labelledby', 'messageTrashTitle');
  dialog.innerHTML = '<div class="message-trash-card"><header><div><h2 id="messageTrashTitle">Deleted messages</h2><p>Messages stay here on this device until restored or permanently removed.</p><label class="message-archive-search-label" for="messageTrashSearch">Search deleted messages</label><input id="messageTrashSearch" class="message-archive-search" type="search" placeholder="Search message text…" autocomplete="off"></div><button type="button" data-trash-close aria-label="Close recycle bin">×</button></header><div class="message-trash-list" aria-live="polite"></div><footer><button type="button" data-trash-empty class="trash-empty">Empty Recycle Bin</button><button type="button" data-trash-close>Close</button></footer></div>';
  document.body.append(dialog);
  const list = dialog.querySelector('.message-trash-list');
  const search = dialog.querySelector('#messageTrashSearch');
  const count = () => { const n = read().length; trigger.setAttribute('aria-label', 'Recycle Bin, ' + n + ' deleted messages'); trigger.title = 'Recycle Bin (' + n + ')'; trigger.dataset.trashCount = String(n); };
  function render() {
    const items = read();
    const query = search.value.trim().toLocaleLowerCase();
    const filtered = items.filter(item => !query || (String(item.text || '') + ' ' + (item.role === 'assistant' ? 'Chta GJK assistant' : 'You user') + ' ' + String(item.deletedAt || '')).toLocaleLowerCase().includes(query));
    list.replaceChildren();
    if (!items.length) { const empty = document.createElement('p'); empty.className = 'message-trash-empty'; empty.textContent = 'Your Recycle Bin is empty.'; list.append(empty); }
    else if (!filtered.length) { const empty = document.createElement('p'); empty.className = 'message-trash-empty'; empty.textContent = 'No deleted messages match your search.'; list.append(empty); }
    filtered.slice().reverse().forEach(item => {
      const card = document.createElement('article'); card.className = 'message-trash-item';
      const copy = document.createElement('div'); copy.className = 'message-trash-copy';
      const role = document.createElement('strong'); role.textContent = item.role === 'assistant' ? 'Chta GJK' : 'You';
      const body = document.createElement('p'); body.textContent = item.text;
      const date = document.createElement('small'); date.textContent = 'Deleted ' + new Date(item.deletedAt).toLocaleString();
      copy.append(role, body, date);
      const actions = document.createElement('div'); actions.className = 'message-trash-actions';
      const restore = document.createElement('button'); restore.type = 'button'; restore.textContent = 'Restore'; restore.dataset.trashRestore = item.id;
      const remove = document.createElement('button'); remove.type = 'button'; remove.textContent = 'Delete forever'; remove.dataset.trashRemove = item.id;
      actions.append(restore, remove); card.append(copy, actions); list.append(card);
    });
    count();
  }
  function open() { render(); dialog.hidden = false; search.focus(); }
  function close() { dialog.hidden = true; trigger.focus(); }
  trigger.addEventListener('click', open);
  search.addEventListener('input', render);
  dialog.addEventListener('click', event => {
    if (event.target === dialog || event.target.closest('[data-trash-close]')) { close(); return; }
    if (event.target.closest('[data-trash-empty]')) {
      if (!read().length) return;
      if (!window.confirm('Permanently delete every message in the Recycle Bin?')) return;
      if (!write([])) return;
      render(); notify('Recycle Bin emptied'); return;
    }
    const restore = event.target.closest('[data-trash-restore]');
    const remove = event.target.closest('[data-trash-remove]');
    const id = restore?.dataset.trashRestore || remove?.dataset.trashRemove;
    if (!id) return;
    const items = read(), index = items.findIndex(item => item.id === id);
    if (index < 0) return;
    const removal = removeItemAfterSuccessfulWrite(items, index, write);
    if (!removal) return;
    const { item } = removal;
    if (restore) {
      const row = document.createElement('div'); row.className = 'message ' + (item.role === 'assistant' ? 'assistant' : 'user');
      if (item.role === 'assistant') { const mark = document.createElement('div'); mark.className = 'assistant-mark'; const img = document.createElement('img'); img.src = 'assets/brand-mark.svg'; img.alt = 'Chta GJK'; mark.append(img); row.append(mark); }
      const bubble = document.createElement('div'); bubble.className = 'bubble'; bubble.textContent = item.text; row.append(bubble);
      const actions = document.createElement('div'); actions.className = 'message-actions';
      const copy = document.createElement('button'); copy.type = 'button'; copy.dataset.messageAction = 'copy'; copy.textContent = 'Copy';
      const del = document.createElement('button'); del.type = 'button'; del.dataset.messageAction = 'delete'; del.textContent = 'Delete';
      actions.append(copy, del); row.append(actions);
      messages.insertBefore(row, messages.children[Math.min(item.position, messages.children.length)] || null);
      notify('Message restored');
    } else notify('Message permanently deleted');
    render();
  });
  document.addEventListener('keydown', event => keepDialogFocus(event, dialog, close));
  window.ChtaGJKTrash = { refresh() { count(); if (!dialog.hidden) render(); }, save(row) {
    const text = row.querySelector('.bubble')?.textContent || '';
    if (!text.trim()) return;
    const items = read();
    items.push({ id: globalThis.crypto?.randomUUID?.() || 'trash-' + Date.now() + '-' + Math.random().toString(36).slice(2), role: row.classList.contains('assistant') ? 'assistant' : 'user', text, position: Array.prototype.indexOf.call(messages.children, row), deletedAt: new Date().toISOString() });
    write(items); count();
  } };
  window.addEventListener('storage', event => {
    if (!isRelevantStorageEvent(event, KEY)) return;
    count();
    if (!dialog.hidden) render();
  });
  count();
})();
