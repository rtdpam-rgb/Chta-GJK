import { searchChats } from './search-utils.mjs';
import { createChatUndoSnapshot, restoreChatUndoSnapshot, createChatExportBundle, restoreArchivedChats, filterChatFolders, createProjectChatRecord, deleteChatFolder, filterProjectChats, getFolderSortMode, renameChatFolder, sortConversationChats, unassignProjectChats, updateFolderSortPreference, claimImportedChatId, normalizeImportedChat, normalizeImportedFolder, summarizeChatImport, sanitizeImportedMessages, normalizeStoredFolders, normalizeStoredChats, setChatTag, duplicateSelectedChats, isBulkChatAction } from './workspace-utils.mjs';
/* Chta GJK v1.1 — multi-conversation local history.
   Data stays in this browser; there is no account or server sync. */
(() => {
  const messages = document.querySelector('#messages');
  const welcome = document.querySelector('#welcome');
  const historyList = document.querySelector('#historyList');
  const pinnedList = document.querySelector('#pinnedList');
  const input = document.querySelector('#promptInput');
  if (!messages || !historyList || !pinnedList || !input) return;

  const KEY = 'chta-gjk-conversations-v2';
  const ACTIVE_KEY = 'chta-gjk-active-conversation-v2';
  const FOLDERS_KEY = 'chta-gjk-chat-folders-v1';
  const SORT_KEY = 'chta-gjk-history-sort-v1';
  const FOLDER_SORT_KEY = 'chta-gjk-folder-sort-v1';
  // Prefer durable localStorage, but switch the entire persistence set to
  // sessionStorage if local storage is blocked or its quota is exhausted.
  // Migrating every known key prevents chats and folders splitting across stores.
  let storageBackend = 'local';
  const storageKeys = [KEY, ACTIVE_KEY, FOLDERS_KEY, SORT_KEY, FOLDER_SORT_KEY];
  const switchToSessionStorage = () => {
    if (storageBackend === 'session') return;
    try {
      for (const key of storageKeys) {
        const value = window.localStorage.getItem(key);
        if (value !== null) window.sessionStorage.setItem(key, value);
      }
    } catch (_) {
      // A partial migration is still useful; subsequent writes report failure.
    }
    storageBackend = 'session';
  };
  const storageGet = (key, fallback = null) => {
    if (storageBackend === 'local') {
      try {
        const value = window.localStorage.getItem(key);
        if (value !== null) return value;
      } catch (_) {
        switchToSessionStorage();
      }
    }
    try {
      const value = window.sessionStorage.getItem(key);
      return value === null ? fallback : value;
    } catch (_) {
      return fallback;
    }
  };
  const storageSet = (key, value) => {
    if (storageBackend === 'local') {
      try { window.localStorage.setItem(key, value); return true; }
      catch (_) { switchToSessionStorage(); }
    }
    try { window.sessionStorage.setItem(key, value); return true; }
    catch (_) { return false; }
  };
  const historySort = document.querySelector('#historySort');
  let folderSortPreferences = {};
  try {
    const saved = JSON.parse(storageGet(FOLDER_SORT_KEY, '{}'));
    if (saved && typeof saved === 'object' && !Array.isArray(saved)) folderSortPreferences = saved;
  } catch (_) {}
  const savedSort = storageGet(SORT_KEY);
  const defaultSort = ['newest','oldest','title'].includes(savedSort) ? savedSort : 'newest';
  if (historySort) historySort.value = getFolderSortMode(folderSortPreferences, '', defaultSort);
  let folders = [];
  try {
    const saved = JSON.parse(storageGet(FOLDERS_KEY, '[]'));
    folders = normalizeStoredFolders(saved);
  } catch (_) {}
  let selectedFolderId = '';
  let selectionMode = false;
  const selectedChatIds = new Set();
  let pendingBulkUndo = null, pendingFolderUndo = null, bulkUndoTimer = null;
  const undoButton = document.createElement('button');
  undoButton.type = 'button'; undoButton.className = 'bulk-undo-button'; undoButton.textContent = 'Undo'; undoButton.hidden = true;
  undoButton.setAttribute('aria-label', 'Undo last bulk chat action');
  document.querySelector('.composer-hint')?.prepend(undoButton);
  function offerBulkUndo(snapshot, folderSnapshot = null) {
    pendingBulkUndo = snapshot;
    pendingFolderUndo = Array.isArray(folderSnapshot) ? folderSnapshot.map(folder => ({...folder})) : null;
    undoButton.hidden = false;
    clearTimeout(bulkUndoTimer);
    bulkUndoTimer = setTimeout(() => { pendingBulkUndo = null; pendingFolderUndo = null; undoButton.hidden = true; }, 8000);
  }
  undoButton.addEventListener('click', () => {
    if (!pendingBulkUndo) return;
    const restored = restoreChatUndoSnapshot(pendingBulkUndo);
    if (!restored) return;
    chats = restored.chats; activeId = restored.activeId;
    if (pendingFolderUndo) folders = pendingFolderUndo;
    if (!chats.some(chat => chat.id === activeId && !chat.archived)) activeId = chats.find(chat => !chat.archived)?.id || null;
    const restoredFolder = !!pendingFolderUndo;
    pendingBulkUndo = null; pendingFolderUndo = null; clearTimeout(bulkUndoTimer); undoButton.hidden = true;
    persist(); renderChat(current()); status.textContent = restoredFolder ? '● Folder deletion undone' : '● Bulk action undone';
  });

  const status = document.createElement('span');
  status.className = 'autosave-status';
  status.textContent = '● Local history on';
  status.title = 'Chats are saved only in this browser.';
  status.setAttribute('role', 'status');
  status.setAttribute('aria-live', 'polite');
  status.setAttribute('aria-atomic', 'true');
  document.querySelector('.composer-hint')?.prepend(status);

  const makeId = () => 'chat-' + Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
  const readBubbleText = bubble => {
    if (!bubble) return '';
    // Rendered assistant responses can contain copy buttons and language
    // headers inside code blocks. Never persist those UI labels as chat text.
    const content = bubble.cloneNode(true);
    content.querySelectorAll('button,.code-block-head,.code-head').forEach(node => node.remove());
    return (content.innerText || content.textContent || '')
      .replace(/\u00a0/g, ' ')
      .replace(/\n{3,}/g, '\n\n')
      .trim();
  };
  const readMessages = () => [...messages.querySelectorAll('.message')].filter(row => row.dataset.contextExclude !== 'true').map(row => ({
    role: row.classList.contains('user') ? 'user' : 'assistant',
    text: readBubbleText(row.querySelector('.bubble'))
  })).filter(m => m.text.trim()).slice(-150);

  let chats = [];
  try {
    const stored = JSON.parse(storageGet(KEY, '[]'));
    if (Array.isArray(stored)) {
      chats = normalizeStoredChats(stored);
    }
  } catch (_) {}
  if (!chats.length) {
    // A first launch should show one genuine empty conversation, not sample
    // history entries that look like chats the user previously created.
    chats = [{id:makeId(),title:'New chat',messages:[],pinned:false,archived:false,updated:Date.now()}];
  }
  let activeId = storageGet(ACTIVE_KEY);
  if (!chats.some(c => c.id === activeId && !c.archived)) activeId = chats.find(c => !c.archived)?.id || null;
  let restoring = false, creatingNew = false, saveTimer;

  const current = () => chats.find(c => c.id === activeId);
  function flushPersist() {
    clearTimeout(saveTimer);
    // Save conversations first: they are the user's primary data. Report each
    // failure accurately instead of claiming that storage is full for every
    // kind of browser restriction (for example, a blocked storage API).
    const chatsSaved = storageSet(KEY, JSON.stringify(chats));
    if (!chatsSaved) {
      status.textContent = '! Chats are available in this tab, but could not be saved by this browser';
      return false;
    }

    const foldersSaved = storageSet(FOLDERS_KEY, JSON.stringify(folders));
    const activeSaved = !activeId || storageSet(ACTIVE_KEY, activeId);
    if (!foldersSaved) {
      status.textContent = '! Chats saved locally; folder changes could not be saved';
      return false;
    }
    if (!activeSaved) {
      status.textContent = '! Chats saved locally; the active-chat marker could not be saved';
      return false;
    }

    status.textContent = storageBackend === 'session'
      ? '● Chats saved for this browser session only'
      : '● All chats and folders saved locally';
    return true;
  }
  function persist() {
    clearTimeout(saveTimer);
    status.textContent = '● Saving…';
    saveTimer = setTimeout(flushPersist, 180);
  }
  function updateCurrent() {
    const chat = current();
    if (!chat || restoring) return;
    chat.messages = readMessages();
    chat.draft = input.value.slice(0,20000);
    const firstUser = chat.messages.find(m => m.role === 'user')?.text;
    if (firstUser && (!chat.title || chat.title === 'New chat' || chat.title === 'A fresh start with Chta GJK')) {
      chat.title = firstUser.length > 38 ? firstUser.slice(0, 38) + '…' : firstUser;
    }
    chat.updated = Date.now();
    persist();
    renderLists();
  }

  // Flush pending conversation and draft changes when the tab is backgrounded
  // or closed; the debounce timer may not get a chance to fire during unload.
  function flushCurrentState() {
    if (restoring) return;
    updateCurrent();
    flushPersist();
  }
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'hidden') flushCurrentState();
  });
  window.addEventListener('pagehide', flushCurrentState);

  function renderFolders() {
    const target = document.querySelector('#folderList');
    if (!target) return;
    target.innerHTML = '';
    const all = document.createElement('button'); all.type='button'; all.className='folder-item' + (!selectedFolderId ? ' selected' : ''); all.textContent='All chats'; all.dataset.folderId=''; all.title='Drop a chat here to move it out of folders'; target.append(all);
    folders.forEach(folder => {
      const row=document.createElement('div'); row.className='folder-row';
      const button=document.createElement('button'); button.type='button'; button.className='folder-item' + (selectedFolderId===folder.id?' selected':''); button.dataset.folderId=folder.id; button.title='Drop a chat here to move it into '+folder.name;
      const count=chats.filter(c=>!c.archived&&c.folderId===folder.id).length; button.textContent='▰ '+folder.name+' · '+count;
      const rename=document.createElement('button'); rename.type='button'; rename.className='folder-action'; rename.dataset.folderAction='rename'; rename.dataset.folderId=folder.id; rename.textContent='✎'; rename.setAttribute('aria-label','Rename '+folder.name); rename.title='Rename folder';
      const remove=document.createElement('button'); remove.type='button'; remove.className='folder-action folder-delete'; remove.dataset.folderAction='delete'; remove.dataset.folderId=folder.id; remove.textContent='×'; remove.setAttribute('aria-label','Delete '+folder.name); remove.title='Delete folder';
      row.append(button,rename,remove); target.append(row);
    });
  }
  function renderLists() {
    historyList.innerHTML = '';
    pinnedList.innerHTML = '';
    renderFolders();
    const activeChats = sortConversationChats(chats.filter(c => !c.archived && !c.pinned && (!selectedFolderId || c.folderId === selectedFolderId)), historySort?.value || defaultSort);
    const pinnedChats = chats.filter(c => !c.archived && c.pinned).sort((a,b) => b.updated-a.updated);
    const archivedChats = chats.filter(c => c.archived).sort((a,b) => b.updated-a.updated);
    const searchQuery = (document.querySelector('#searchInput')?.value || '').trim().toLowerCase();
    function dateGroup(timestamp) {
      const date = new Date(Number(timestamp) || 0);
      const today = new Date(); today.setHours(0,0,0,0);
      const day = new Date(date); day.setHours(0,0,0,0);
      const diff = Math.floor((today-day)/86400000);
      if (diff <= 0) return 'Today';
      if (diff === 1) return 'Yesterday';
      if (diff <= 7) return 'Previous 7 days';
      if (date.getFullYear() === today.getFullYear()) return date.toLocaleDateString(undefined,{month:'long'});
      return date.toLocaleDateString(undefined,{month:'long',year:'numeric'});
    }
    function addGrouped(items, target) {
      let lastGroup = '';
      items.forEach(chat => {
        const haystack = (chat.title || '') + ' ' + (chat.tag || '') + ' ' + (chat.messages || []).map(m=>m.text).join(' ');
        if (searchQuery && !haystack.toLowerCase().includes(searchQuery)) return;
        const group = dateGroup(chat.updated);
        if (group !== lastGroup) { const heading=document.createElement('div'); heading.className='history-date-group'; heading.textContent=group; target.append(heading); lastGroup=group; }
        addItem(chat,target);
      });
    }
    function addItem(chat, target) {
      const row = document.createElement('div'); row.className='history-row';
      if (selectionMode) { const check=document.createElement('input'); check.type='checkbox'; check.className='history-select'; check.dataset.selectChat=chat.id; check.checked=selectedChatIds.has(chat.id); check.setAttribute('aria-label','Select '+(chat.title||'chat')); row.append(check); }
      const button = document.createElement('button');
      button.className = 'history-item' + (chat.id === activeId ? ' selected' : '');
      button.dataset.chatId = chat.id;
      button.draggable = true;
      button.title = 'Drag this chat onto a folder to organize it';
      const label = document.createElement('span');
      label.className = 'history-title';
      label.textContent = chat.title || 'New chat';
      if (chat.tag) {
        const tag = document.createElement('span');
        tag.className = 'history-tag';
        tag.textContent = chat.tag;
        button.append(tag);
      }
      const more = document.createElement('span');
      more.className = 'item-more';
      more.textContent = '···';
      more.setAttribute('aria-hidden','true');
      button.append(label, more);
      row.append(button);
      if(chat.archived){ const restore=document.createElement('button'); restore.type='button'; restore.className='archived-restore'; restore.textContent='Restore'; restore.dataset.restoreChat=chat.id; restore.setAttribute('aria-label','Restore '+(chat.title||'chat')); row.append(restore); }
      target.append(row);
    }
    addGrouped(activeChats, historyList);
    pinnedChats.forEach(c => addItem(c, pinnedList));
    const archivedTarget=document.querySelector('#archivedList');
    if(archivedTarget){ archivedTarget.innerHTML=''; addGrouped(archivedChats,archivedTarget); if(!archivedTarget.children.length) archivedTarget.innerHTML='<span class="empty-pinned">No archived chats</span>'; }
    const archivedToggle=document.querySelector('#toggleArchived');
    if(archivedToggle){ archivedToggle.textContent=(archivedToggle.getAttribute('aria-expanded')==='true'?'▾':'▸')+' Archived · '+archivedChats.length; const list=document.querySelector('#archivedList'); if(list)list.classList.toggle('hidden',archivedToggle.getAttribute('aria-expanded')!=='true'); }
    if (!pinnedChats.length) pinnedList.innerHTML = '<span class="empty-pinned">Your pinned chats appear here</span>';
    if (!historyList.children.length) historyList.innerHTML = '<span class="empty-pinned">No recent chats</span>';
    const bulk=document.querySelector('#bulkChatToolbar');
    if(bulk){ bulk.classList.toggle('hidden',!selectionMode); const count=bulk.querySelector('[data-selected-count]'); if(count) count.textContent=selectedChatIds.size+' selected'; const selectAll=bulk.querySelector('#selectVisibleChats'); if(selectAll) selectAll.checked=activeChats.every(chat=>selectedChatIds.has(chat.id)) && activeChats.length>0; }
    const folderSelect=document.querySelector('#bulkFolderSelect');
    if(folderSelect){ const search=document.querySelector('#bulkFolderSearch')?.value||''; const previous=folderSelect.value; folderSelect.innerHTML=''; const none=document.createElement('option'); none.value=''; none.textContent='No folder'; folderSelect.append(none); filterChatFolders(folders,search).forEach(folder=>{const option=document.createElement('option');option.value=folder.id;option.textContent=folder.name;folderSelect.append(option);}); if([...folderSelect.options].some(option=>option.value===previous))folderSelect.value=previous; }
    const selectButton=document.querySelector('#toggleChatSelection'); if(selectButton){selectButton.textContent=selectionMode?'Cancel selection':'Select chats'; selectButton.setAttribute('aria-pressed',String(selectionMode));}
  }
  function renderChat(chat) {
    // Stop an in-flight response before replacing the shared message surface.
    if (!restoring && activeId && chat?.id !== activeId) {
      window.dispatchEvent(new CustomEvent('chta:before-chat-switch', {
        detail: { from: activeId, to: chat?.id || null }
      }));
    }
    // Persist the outgoing conversation synchronously before changing activeId.
    // This closes the debounce window when users switch chats immediately
    // after typing or while a draft save is still pending.
    if (!restoring && current()) {
      updateCurrent();
      flushPersist();
    }
    restoring = true;
    messages.innerHTML = '';
    input.value = typeof chat?.draft === 'string' ? chat.draft : '';
    input.dispatchEvent(new Event('input', {bubbles:true}));
    if (!chat || !chat.messages.length) welcome?.classList.remove('hidden');
    else {
      welcome?.classList.add('hidden');
      chat.messages.forEach(m => window.addMessage?.(m.text, m.role));
    }
    restoring = false;
    activeId = chat?.id || null;
    const activeSaved = !activeId || storageSet(ACTIVE_KEY, activeId);
    renderLists();
    status.textContent = !activeSaved
      ? '! Chat loaded, but its active marker could not be saved'
      : storageBackend === 'session'
        ? '● Chat loaded · session-only storage'
        : '● Chat loaded locally';
  }
  function createChat() {
    // Creating a conversation should remain available even when browser storage is blocked.
    let projectId = '';
    try { projectId = storageGet('chta-gjk-active-project-v1', ''); } catch (_) {}
    const chat = {id:makeId(),title:'New chat',messages:[],pinned:false,archived:false,projectId,updated:Date.now()};
    chats.unshift(chat);
    renderChat(chat);
    persist();
  }

  historySort?.addEventListener('change', () => {
    folderSortPreferences = updateFolderSortPreference(folderSortPreferences, selectedFolderId, historySort.value) || folderSortPreferences;
    storageSet(FOLDER_SORT_KEY, JSON.stringify(folderSortPreferences));
    if (!selectedFolderId) storageSet(SORT_KEY, historySort.value);
    renderLists();
  });

  renderLists();
  renderChat(current());
  input.addEventListener('input', () => {
    const chat = current();
    if (!chat || restoring) return;
    chat.draft = input.value.slice(0,20000);
    persist();
  });
  const observer = new MutationObserver(() => { if (!restoring && !creatingNew) updateCurrent(); });
  observer.observe(messages, {childList:true,subtree:true,characterData:true});

  document.addEventListener('click', event => {
    if (!event.target.closest('#newChat')) return;
    updateCurrent();
    creatingNew = true;
    setTimeout(() => { creatingNew = false; createChat(); }, 0);
  }, true);
  let draggingChatId = '';
  document.addEventListener('dragstart', event => {
    const item = event.target.closest('.history-item[draggable="true"][data-chat-id]');
    if (!item || selectionMode) { event.preventDefault(); return; }
    draggingChatId = item.dataset.chatId;
    item.classList.add('is-dragging');
    event.dataTransfer.effectAllowed = 'move';
    event.dataTransfer.setData('text/plain', draggingChatId);
  });
  document.addEventListener('dragover', event => {
    const target = event.target.closest('.folder-item[data-folder-id]');
    if (!target || !draggingChatId) return;
    event.preventDefault();
    event.dataTransfer.dropEffect = 'move';
    target.classList.add('folder-drop-target');
  });
  document.addEventListener('dragleave', event => {
    const target = event.target.closest('.folder-item[data-folder-id]');
    if (target && !target.contains(event.relatedTarget)) target.classList.remove('folder-drop-target');
  });
  document.addEventListener('drop', event => {
    const target = event.target.closest('.folder-item[data-folder-id]');
    if (!target || !draggingChatId) return;
    event.preventDefault();
    event.stopPropagation();
    const chat = chats.find(entry => entry.id === draggingChatId && !entry.archived);
    if (chat) {
      const folderId = target.dataset.folderId || '';
      chat.folderId = folderId;
      chat.updated = Date.now();
      selectedFolderId = folderId;
      persist();
      renderLists();
      status.textContent = folderId ? '● Chat moved into folder' : '● Chat moved to All chats';
    }
    draggingChatId = '';
  });
  document.addEventListener('dragend', () => {
    draggingChatId = '';
    document.querySelectorAll('.is-dragging,.folder-drop-target').forEach(node => node.classList.remove('is-dragging','folder-drop-target'));
  });

  document.querySelector('#bulkFolderSearch')?.addEventListener('input', () => renderLists());
  document.addEventListener('keydown', event => {
    const target=event.target;
    const typing=target instanceof HTMLElement && (target.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(target.tagName));
    if(event.key==='Escape' && selectionMode){ selectedChatIds.clear(); selectionMode=false; renderLists(); return; }
    if(typing || !(event.ctrlKey||event.metaKey) || !event.shiftKey || event.altKey) return;
    if(event.key.toLowerCase()==='s'){event.preventDefault();selectionMode=!selectionMode;selectedChatIds.clear();renderLists();}
    else if(event.key.toLowerCase()==='a' && selectionMode){event.preventDefault();const visible=[...historyList.querySelectorAll('.history-item[data-chat-id]')].map(item=>item.dataset.chatId);visible.forEach(id=>selectedChatIds.add(id));renderLists();}
  });

  document.addEventListener('change', event => {
    const check=event.target.closest('[data-select-chat]');
    if(check){ if(check.checked) selectedChatIds.add(check.dataset.selectChat); else selectedChatIds.delete(check.dataset.selectChat); renderLists(); return; }
    if(event.target.id==='selectVisibleChats'){ const visible=[...historyList.querySelectorAll('.history-item[data-chat-id]')].map(item=>item.dataset.chatId); visible.forEach(id=>event.target.checked?selectedChatIds.add(id):selectedChatIds.delete(id)); renderLists(); }
  });
  document.addEventListener('click', event => {
    if(event.target.closest('#toggleChatSelection')){ selectionMode=!selectionMode; selectedChatIds.clear(); renderLists(); return; }
    const restoreButton=event.target.closest('[data-restore-chat]');
    if(restoreButton){ const archived=chats.find(chat=>chat.id===restoreButton.dataset.restoreChat); if(archived){archived.archived=false;archived.updated=Date.now();persist();renderLists();status.textContent='● Chat restored';} return; }
    const archivedToggle=event.target.closest('#toggleArchived');
    if(archivedToggle){ archivedToggle.setAttribute('aria-expanded',String(archivedToggle.getAttribute('aria-expanded')!=='true')); renderLists(); return; }
    const bulkAction=event.target.closest('[data-bulk-action]');
    if(bulkAction){
      const ids=[...selectedChatIds]; const action=bulkAction.dataset.bulkAction;
      // Keep the five state-changing bulk actions allowlisted, while preserving
      // the separately implemented export/duplicate/tag/restore toolbar actions.
      if(!isBulkChatAction(action) && !['export','duplicate','tag','restore'].includes(action)){status.textContent='! Unsupported bulk action';return;}
      const undoSnapshot=createChatUndoSnapshot(chats, activeId);
      if(!ids.length){status.textContent='! Select at least one chat';return;}
      if(action==='export'){
        const bundle=createChatExportBundle(chats,ids,folders);
        if(!bundle){status.textContent='! No selected chats could be exported';return;}
        const blob=new Blob([JSON.stringify(bundle,null,2)],{type:'application/json;charset=utf-8'});
        const url=URL.createObjectURL(blob); const link=document.createElement('a');
        link.href=url; link.download='chta-gjk-selected-chats-'+new Date().toISOString().slice(0,10)+'.json';
        document.body.append(link); link.click(); link.remove(); setTimeout(()=>URL.revokeObjectURL(url),1000);
        selectedChatIds.clear(); selectionMode=false; renderLists();
        status.textContent='● '+bundle.conversations.length+' chat(s) exported as JSON backup'; return;
      }
      if(action==='delete' && !confirm(`Permanently delete ${ids.length} selected chat(s)?`)) return;
      if(action==='duplicate'){
        const copies=duplicateSelectedChats(chats,ids);
        if(!copies.length){status.textContent='! No selected chats could be duplicated';return;}
        chats.push(...copies);
      } else if(action==='tag'){
        const requestedTag=prompt('Set a tag for selected chats (leave blank to clear)');
        if(requestedTag===null)return;
        const taggedCount=setChatTag(chats,ids,requestedTag);
        if(!taggedCount){status.textContent='! No selected chats could be tagged';return;}
      } else if(action==='restore'){
        const restoredCount=restoreArchivedChats(chats,ids);
        if(!restoredCount){status.textContent='! No archived chats selected';return;}
      } else if(action==='move'){
        const folderId=document.querySelector('#bulkFolderSelect')?.value||'';
        if(folderId && !folders.some(folder=>folder.id===folderId)){status.textContent='! Choose a valid destination folder';return;}
        chats.forEach(chat=>{if(selectedChatIds.has(chat.id)){chat.folderId=folderId;chat.updated=Date.now();}});
      } else {
        chats=chats.filter(chat=>{if(!selectedChatIds.has(chat.id))return true;if(action==='delete')return false;if(action==='archive'){chat.archived=true;chat.pinned=false;}if(action==='pin')chat.pinned=true;if(action==='unpin')chat.pinned=false;chat.updated=Date.now();return true;});
      }
      const removedActive=ids.includes(activeId) && (action==='delete'||action==='archive');
      selectedChatIds.clear(); selectionMode=false; persist(); renderLists();
      if(removedActive){const next=chats.find(chat=>!chat.archived);if(next)renderChat(next);else createChat();}
      offerBulkUndo(undoSnapshot);
      status.textContent=`● ${ids.length} chat(s) ${action==='delete'?'deleted':action==='move'?'moved':action==='archive'?'archived':action==='pin'?'pinned':action==='tag'?'tagged':action==='duplicate'?'duplicated':'updated'} · Undo available`; return;
    }
    const folderAction = event.target.closest('[data-folder-action][data-folder-id]');
    if (folderAction) {
      const folderId=folderAction.dataset.folderId, folder=folders.find(entry=>entry.id===folderId);
      if (!folder) return;
      if (folderAction.dataset.folderAction==='rename') {
        const name=prompt('Rename folder',folder.name);
        if(name===null)return;
        if(!renameChatFolder(folders,folderId,name)){status.textContent='! Enter a unique folder name';return;}
        persist();renderLists();status.textContent='● Folder renamed';
      } else if(folderAction.dataset.folderAction==='delete') {
        if(!confirm('Delete folder "'+folder.name+'"? Its chats will remain in All chats.'))return;
        const folderUndoSnapshot = folders.map(entry => ({...entry}));
        const chatUndoSnapshot = createChatUndoSnapshot(chats, activeId);
        deleteChatFolder(folders,chats,folderId);
        if(selectedFolderId===folderId)selectedFolderId='';
        persist();renderLists();
        offerBulkUndo(chatUndoSnapshot, folderUndoSnapshot);
        status.textContent='● Folder deleted; chats kept safely · Undo available';
      }
      return;
    }
    const folder = event.target.closest('.folder-item[data-folder-id]');
    if (folder) {
      selectedFolderId = folder.dataset.folderId;
      if (historySort) historySort.value = getFolderSortMode(folderSortPreferences, selectedFolderId, defaultSort);
      renderLists();
      return;
    }
    if (event.target.closest('#createChatFolder')) { const name=prompt('Create a chat folder'); if(name?.trim()){ const clean=name.trim().slice(0,40); if(folders.some(f=>f.name.toLowerCase()===clean.toLowerCase())) { status.textContent='! Folder already exists'; return; } folders.push({id:makeId(),name:clean,created:Date.now()}); persist(); renderLists(); status.textContent='● Folder created'; } return; }
    const item = event.target.closest('.history-item[data-chat-id]');
    if (!item) return;
    const chat = chats.find(c => c.id === item.dataset.chatId && !c.archived);
    if (chat && selectionMode) { selectedChatIds.has(chat.id)?selectedChatIds.delete(chat.id):selectedChatIds.add(chat.id); renderLists(); }
    else if (chat) renderChat(chat);
  }, true);

  document.addEventListener('click', event => {
    const more = event.target.closest('.item-more');
    if (!more) return;
    const item = more.closest('.history-item[data-chat-id]');
    if (!item) return;
    event.preventDefault();
    event.stopPropagation();
    activeId = item.dataset.chatId;
    renderLists();
    document.querySelector('#contextMenu')?.classList.remove('hidden');
  }, true);

  document.querySelector('#contextMenu')?.addEventListener('click', event => {
    const actionButton = event.target.closest('[data-action]');
    if (!actionButton) return;
    event.preventDefault();
    event.stopImmediatePropagation();
    const chat = current();
    if (!chat) return;
    const action = actionButton.dataset.action;
    document.querySelector('#contextMenu').classList.add('hidden');
    if (action === 'duplicate') {
      const copy = {...chat,id:makeId(),title:((chat.title||'New chat')+' (copy)').slice(0,80),messages:chat.messages.map(message=>({...message})),pinned:false,archived:false,updated:Date.now()};
      chats.unshift(copy); renderChat(copy); persist(); status.textContent='● Conversation duplicated';
    } else if (action === 'exportTxt') {
      const content=window.ChtaGJKHistory.exportChatText(chat.id).replace(new Date(chat.updated||Date.now()).toISOString(),new Date(chat.updated||Date.now()).toLocaleString());
      const blob=new Blob([content],{type:'text/plain;charset=utf-8'}); const url=URL.createObjectURL(blob); const link=document.createElement('a'); link.href=url; link.download=(chat.title||'chta-gjk-chat').replace(/[^a-z0-9-_]+/gi,'-').slice(0,60)+'.txt'; document.body.append(link); link.click(); link.remove(); setTimeout(()=>URL.revokeObjectURL(url),1000); status.textContent='● Chat exported as TXT';
    } else if (action === 'printPdf') {
      const printWindow = window.open('', '_blank');
      if (!printWindow) { status.textContent='! Allow pop-ups to print this conversation'; return; }
      const escapeHtml = value => String(value ?? '').replace(/[&<>"']/g, char => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[char]));
      const transcript = chat.messages.map(message => '<article class="message"><h2>'+escapeHtml(message.role==='user'?'You':'Chta GJK')+'</h2><p>'+escapeHtml(message.text).replace(/\n/g,'<br>')+'</p></article>').join('');
      printWindow.document.open();
      printWindow.document.write('<!doctype html><html><head><meta charset="utf-8"><title>'+escapeHtml(chat.title||'Chta GJK conversation')+'</title><style>body{font:14px/1.6 Arial,sans-serif;color:#182033;max-width:760px;margin:40px auto;padding:0 24px}h1{font-size:24px;border-bottom:1px solid #ddd;padding-bottom:14px}.meta{color:#687086;font-size:11px}.message{break-inside:avoid;border-bottom:1px solid #eee;padding:12px 0}.message h2{font-size:12px;color:#59627a;margin:0 0 6px}.message p{margin:0;overflow-wrap:anywhere}@media print{body{margin:16mm auto;padding:0}}</style></head><body><h1>'+escapeHtml(chat.title||'Untitled conversation')+'</h1><p class="meta">Exported from Chta GJK · '+escapeHtml(new Date(chat.updated||Date.now()).toLocaleString())+'</p>'+transcript+'</body></html>');
      printWindow.document.close();
      setTimeout(()=>{printWindow.focus();printWindow.print();},300);
      status.textContent='● Print view opened — choose Save as PDF';
    } else if (action === 'rename') {
      const title = prompt('Rename conversation', chat.title);
      if (title?.trim()) { chat.title = title.trim().slice(0, 80); chat.updated=Date.now(); persist(); renderLists(); }
    } else if (action === 'pin') {
      chat.pinned = !chat.pinned;
      persist(); renderLists();
      status.textContent = chat.pinned ? '● Chat pinned' : '● Chat unpinned';
    } else if (action === 'moveFolder') {
      const choices = ['No folder', ...folders.map(folder => folder.name)];
      const answer = prompt('Move chat to folder:\n' + choices.map((name,index)=>`${index}: ${name}`).join('\n'), '0');
      if (answer !== null) { const index=Number(answer); if(Number.isInteger(index)&&index>=0&&index<choices.length){ chat.folderId=index===0?'':folders[index-1].id; chat.updated=Date.now(); persist(); renderLists(); status.textContent=index===0?'● Chat removed from folder':'● Chat moved to folder'; } }
    } else if (action === 'tag') {
      const value = prompt('Add a short tag (leave empty to remove)', chat.tag || '');
      if (value !== null) {
        chat.tag = value.trim().slice(0,24);
        chat.updated = Date.now();
        persist(); renderLists();
        status.textContent = chat.tag ? '● Tag saved' : '● Tag removed';
      }
    } else if (action === 'archive') {
      const undoSnapshot = createChatUndoSnapshot(chats, activeId);
      chat.archived = true;
      persist();
      const next = chats.find(c => !c.archived);
      if (next) renderChat(next); else createChat();
      offerBulkUndo(undoSnapshot);
      status.textContent = '● Conversation archived · Undo available';
    } else if (action === 'delete') {
      const undoSnapshot = createChatUndoSnapshot(chats, activeId);
      const confirmModal = document.querySelector('#confirmModal');
      document.querySelector('#confirmTitle').textContent = 'Delete conversation?';
      document.querySelector('#confirmText').textContent = 'This permanently removes this chat from this browser.';
      confirmModal?.classList.remove('hidden');
      const ok = document.querySelector('#confirmOk');
      const cancel = document.querySelector('#confirmCancel');
      const finish = () => { confirmModal?.classList.add('hidden'); ok?.removeEventListener('click', yes); cancel?.removeEventListener('click', no); };
      const yes = () => {
        chats = chats.filter(c => c.id !== chat.id);
        finish(); persist();
        const next = chats.find(c => !c.archived);
        if (next) renderChat(next); else createChat();
        offerBulkUndo(undoSnapshot);
        status.textContent = '● Conversation deleted · Undo available';
      };
      const no = finish;
      ok?.addEventListener('click', yes);
      cancel?.addEventListener('click', no);
    }
  }, true);

  document.querySelector('#searchInput')?.addEventListener('input', () => renderLists());
  function saveBeforeLeaving() {
    const chat = current();
    if (chat) {
      chat.messages = readMessages();
      chat.draft = input.value.slice(0,20000);
      chat.updated = Date.now();
    }
    flushPersist();
  }
  // Flush drafts as soon as the composer loses focus. The debounced input
  // save remains in place while typing; this closes the short navigation gap
  // when a user taps a history item immediately after finishing a draft.
  input.addEventListener('blur', () => {
    const chat = current();
    if (!chat || restoring) return;
    chat.draft = input.value.slice(0,20000);
    flushPersist();
  });
  // pagehide also fires in mobile browsers and when a page enters the back/forward cache.
  window.addEventListener('pagehide', saveBeforeLeaving);
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'hidden') saveBeforeLeaving();
  });
  window.addEventListener('beforeunload', saveBeforeLeaving);
  // Public, narrowly-scoped API for local backup/restore controls.
  window.ChtaGJKHistory = {
    previewImportData(payload) { return summarizeChatImport(payload, chats, folders); },
    bulkAction(ids, action, folderId='') {
      const chosen=new Set(Array.isArray(ids)?ids:[]); if(!chosen.size || !isBulkChatAction(action))return 0;
      if(action==='move' && folderId && !folders.some(folder=>folder.id===folderId))return 0;
      let changed=0; chats=chats.filter(chat=>{if(!chosen.has(chat.id))return true;changed++;if(action==='delete')return false;if(action==='archive'){chat.archived=true;chat.pinned=false;}else if(action==='pin')chat.pinned=true;else if(action==='unpin')chat.pinned=false;else if(action==='move')chat.folderId=folderId;else return true;chat.updated=Date.now();return true;});
      if(changed){persist();renderLists();} return changed;
    },
    exportData() {
      updateCurrent();
      return {format:'chta-gjk-local-backup',version:2,exportedAt:new Date().toISOString(),folders:JSON.parse(JSON.stringify(folders)),chats:JSON.parse(JSON.stringify(chats))};
    },
    search(query) {
      updateCurrent();
      return searchChats(chats, query);
    },
    listArchived() { return chats.filter(chat=>chat.archived).sort((a,b)=>b.updated-a.updated).map(chat=>({...chat})); },
    duplicateChat(chatId) {
      const source=chats.find(chat=>chat.id===chatId); if(!source)return false;
      const copy={...source,id:makeId(),title:((source.title||'New chat')+' (copy)').slice(0,80),messages:source.messages.map(message=>({...message})),pinned:false,archived:false,updated:Date.now()};
      chats.unshift(copy); persist(); renderChat(copy); return copy.id;
    },
    exportChatText(chatId) {
      const chat=chats.find(item=>item.id===chatId); if(!chat)return '';
      return [chat.title||'Untitled conversation','Exported from Chta GJK',new Date(chat.updated||Date.now()).toISOString(),'',
        ...chat.messages.map(message=>(message.role==='user'?'You':'Assistant')+':\\n'+message.text+'\\n')].join('\\n');
    },
    restoreChat(chatId) { const chat=chats.find(item=>item.id===chatId&&item.archived); if(!chat)return false; chat.archived=false; chat.updated=Date.now(); persist(); renderLists(); return true; },
    listFolders() { return folders.map(folder => ({...folder, chatCount:chats.filter(chat=>!chat.archived&&chat.folderId===folder.id).length})); },
    createFolder(name) {
      const clean=String(name||'').trim().slice(0,40);
      if(!clean || folders.length>=100 || folders.some(folder=>folder.name.toLowerCase()===clean.toLowerCase())) return false;
      const folder={id:makeId(),name:clean,created:Date.now()}; folders.push(folder); persist(); renderLists(); return folder.id;
    },
    moveChatToFolder(chatId, folderId='') {
      const chat=chats.find(item=>item.id===chatId); if(!chat || (folderId && !folders.some(folder=>folder.id===folderId))) return false;
      chat.folderId=folderId; chat.updated=Date.now(); persist(); renderLists(); return true;
    },
    deleteFolder(folderId) {
      if(!folders.some(folder=>folder.id===folderId)) return false;
      folders=folders.filter(folder=>folder.id!==folderId); chats.forEach(chat=>{if(chat.folderId===folderId)chat.folderId='';});
      if(selectedFolderId===folderId)selectedFolderId=''; persist(); renderLists(); return true;
    },
    listProjectChats(projectId) {
      return filterProjectChats(chats, projectId).map(chat => ({id:chat.id,title:chat.title,updated:chat.updated})).sort((a,b) => b.updated-a.updated);
    },
    createProjectChat(projectId, title = 'New project chat') {
      const project = String(projectId || '').slice(0,100);
      if (!project) return false;
      if (current()) updateCurrent();
      const chat = createProjectChatRecord(project, title, makeId(), Date.now());
      if (!chat) return false;
      chats.unshift(chat);
      renderChat(chat);
      persist();
      return chat.id;
    },
    assignCurrentProject(projectId) {
      const chat = current();
      if (!chat) return false;
      chat.projectId = typeof projectId === 'string' ? projectId.slice(0,100) : '';
      chat.updated = Date.now();
      persist(); renderLists();
      return true;
    },
    removeProjectAssignments(projectId) {
      const changed = unassignProjectChats(chats, projectId);
      if (changed) { persist(); renderLists(); }
      return changed;
    },
    selectChat(id, messageIndex = -1) {
      const chat = chats.find(item => item.id === id);
      if (!chat) return false;
      if (chat.archived) {
        chat.archived = false;
        persist();
      }
      renderChat(chat);
      if (Number.isInteger(messageIndex) && messageIndex >= 0 && messageIndex < chat.messages.length) {
        requestAnimationFrame(() => {
          const target = messages.querySelectorAll('.message')[messageIndex];
          if (!target) return;
          target.classList.add('search-match-highlight');
          target.scrollIntoView({ behavior: 'smooth', block: 'center' });
          window.setTimeout(() => target.classList.remove('search-match-highlight'), 2600);
        });
      }
      return true;
    },
    clearAll() {
      // Clearing history also replaces the shared message surface; stop any active stream first.
      window.dispatchEvent(new CustomEvent('chta:before-chat-switch', { detail: { reason: 'clear-history' } }));
      chats = [{id:makeId(),title:'New chat',messages:[],pinned:false,archived:false,projectId:'',updated:Date.now()}];
      activeId = chats[0].id;
      messages.innerHTML = '';
      welcome?.classList.remove('hidden');
      input.value = '';
      renderLists();
      persist();
      renderChat(chats[0]);
      return true;
    },
    importData(payload) {
      const isFullBackup = payload?.format === 'chta-gjk-local-backup' && Array.isArray(payload.chats);
      const isSelectedExport = payload?.format === 'chta-gjk-chat-export' && Array.isArray(payload.conversations);
      if (!isFullBackup && !isSelectedExport) {
        throw new Error('This file is not a valid Chta GJK backup.');
      }
      const incomingChats = isFullBackup ? payload.chats : payload.conversations;
      const known = new Set(chats.map(chat => chat.id));
      const folderMap = new Map();
      const seenImportedFolderIds = new Set();
      let importedFolders = 0;
      if (Array.isArray(payload.folders)) {
        payload.folders.slice(0,100).forEach(raw => {
          const imported = normalizeImportedFolder(raw);
          if (!imported || seenImportedFolderIds.has(imported.id)) return;
          seenImportedFolderIds.add(imported.id);
          let folder = folders.find(item => item.id === imported.id);
          if (!folder) folder = folders.find(item => item.name.toLowerCase() === imported.name.toLowerCase());
          if (!folder && folders.length < 100) {
            folder = {id:makeId(),name:imported.name,created:imported.created};
            folders.push(folder);
            importedFolders++;
          }
          if (folder) folderMap.set(imported.id, folder.id);
        });
      }
      let added = 0;
      let remainingImportChars = 2_000_000;
      incomingChats.slice(0,500).forEach(raw => {
        const imported = normalizeImportedChat(raw);
        if (!imported) return;
        const importedId = claimImportedChatId(imported.id, known);
        if (!importedId) return;
        const sanitized = sanitizeImportedMessages(raw.messages, remainingImportChars);
        remainingImportChars -= sanitized.consumedChars;
        chats.push({
          ...imported,
          id: importedId,
          messages: sanitized.messages,
          folderId: imported.folderId
            ? (folderMap.get(imported.folderId) || (folders.some(folder=>folder.id===imported.folderId) ? imported.folderId : ''))
            : ''
        });
        added++;
      });
      renderLists();
      persist();
      return added;
    }
  };

  persist();
})();