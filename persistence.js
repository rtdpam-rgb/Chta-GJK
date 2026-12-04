import { searchChats } from './search-utils.mjs';
import { createProjectChatRecord, filterProjectChats, unassignProjectChats } from './workspace-utils.mjs';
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
  let folders = [];
  try { const saved = JSON.parse(localStorage.getItem(FOLDERS_KEY) || '[]'); if (Array.isArray(saved)) folders = saved.filter(f => f && typeof f.id === 'string' && typeof f.name === 'string').slice(0,100); } catch (_) {}
  let selectedFolderId = '';
  const status = document.createElement('span');
  status.className = 'autosave-status';
  status.textContent = '● Local history on';
  status.title = 'Chats are saved only in this browser.';
  document.querySelector('.composer-hint')?.prepend(status);

  const makeId = () => 'chat-' + Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
  const readMessages = () => [...messages.querySelectorAll('.message')].filter(row => row.dataset.contextExclude !== 'true').map(row => ({
    role: row.classList.contains('user') ? 'user' : 'assistant',
    text: row.querySelector('.bubble')?.textContent || ''
  })).filter(m => m.text.trim()).slice(-150);

  let chats = [];
  try {
    const stored = JSON.parse(localStorage.getItem(KEY) || '[]');
    if (Array.isArray(stored)) chats = stored.filter(c => c && typeof c.id === 'string' && typeof c.title === 'string' && Array.isArray(c.messages));
  } catch (_) {}
  if (!chats.length) {
    chats = [{id:makeId(),title:'A fresh start with Chta GJK',messages:[],pinned:false,archived:false,updated:Date.now()}];
    ['Ideas for a weekend project','Explain quantum computing','A simple study plan'].forEach(title => chats.push({id:makeId(),title,messages:[],pinned:false,archived:false,updated:Date.now()-1000}));
  }
  let activeId = localStorage.getItem(ACTIVE_KEY);
  if (!chats.some(c => c.id === activeId && !c.archived)) activeId = chats.find(c => !c.archived)?.id || null;
  let restoring = false, creatingNew = false, saveTimer;

  const current = () => chats.find(c => c.id === activeId);
  function persist() {
    clearTimeout(saveTimer);
    status.textContent = '● Saving…';
    saveTimer = setTimeout(() => {
      try {
        localStorage.setItem(KEY, JSON.stringify(chats));
        localStorage.setItem(FOLDERS_KEY, JSON.stringify(folders));
        if (activeId) localStorage.setItem(ACTIVE_KEY, activeId);
        status.textContent = '● All chats saved locally';
      } catch (_) { status.textContent = '! Browser storage full'; }
    }, 180);
  }
  function updateCurrent() {
    const chat = current();
    if (!chat || restoring) return;
    chat.messages = readMessages();
    const firstUser = chat.messages.find(m => m.role === 'user')?.text;
    if (firstUser && (!chat.title || chat.title === 'New chat' || chat.title === 'A fresh start with Chta GJK')) {
      chat.title = firstUser.length > 38 ? firstUser.slice(0, 38) + '…' : firstUser;
    }
    chat.updated = Date.now();
    persist();
    renderLists();
  }
  function renderFolders() {
    const target = document.querySelector('#folderList');
    if (!target) return;
    target.innerHTML = '';
    const all = document.createElement('button'); all.type='button'; all.className='folder-item' + (!selectedFolderId ? ' selected' : ''); all.textContent='All chats'; all.dataset.folderId=''; target.append(all);
    folders.forEach(folder => { const button=document.createElement('button'); button.type='button'; button.className='folder-item' + (selectedFolderId===folder.id?' selected':''); button.dataset.folderId=folder.id; const count=chats.filter(c=>!c.archived&&c.folderId===folder.id).length; button.textContent='▰ '+folder.name+' · '+count; target.append(button); });
  }
  function renderLists() {
    historyList.innerHTML = '';
    pinnedList.innerHTML = '';
    renderFolders();
    const activeChats = chats.filter(c => !c.archived && !c.pinned && (!selectedFolderId || c.folderId === selectedFolderId)).sort((a,b) => b.updated-a.updated);
    const pinnedChats = chats.filter(c => !c.archived && c.pinned).sort((a,b) => b.updated-a.updated);
    function addItem(chat, target) {
      const button = document.createElement('button');
      button.className = 'history-item' + (chat.id === activeId ? ' selected' : '');
      button.dataset.chatId = chat.id;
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
      target.append(button);
    }
    activeChats.forEach(c => addItem(c, historyList));
    pinnedChats.forEach(c => addItem(c, pinnedList));
    if (!pinnedChats.length) pinnedList.innerHTML = '<span class="empty-pinned">Your pinned chats appear here</span>';
    if (!activeChats.length) historyList.innerHTML = '<span class="empty-pinned">No recent chats</span>';
  }
  function renderChat(chat) {
    restoring = true;
    messages.innerHTML = '';
    if (!chat || !chat.messages.length) welcome?.classList.remove('hidden');
    else {
      welcome?.classList.add('hidden');
      chat.messages.forEach(m => window.addMessage?.(m.text, m.role));
    }
    restoring = false;
    activeId = chat?.id || null;
    if (activeId) localStorage.setItem(ACTIVE_KEY, activeId);
    renderLists();
    status.textContent = '● Chat loaded locally';
  }
  function createChat() {
    const chat = {id:makeId(),title:'New chat',messages:[],pinned:false,archived:false,projectId:localStorage.getItem('chta-gjk-active-project-v1') || '',updated:Date.now()};
    chats.unshift(chat);
    renderChat(chat);
    persist();
  }

  renderLists();
  renderChat(current());
  const observer = new MutationObserver(() => { if (!restoring && !creatingNew) updateCurrent(); });
  observer.observe(messages, {childList:true,subtree:true,characterData:true});

  document.addEventListener('click', event => {
    if (!event.target.closest('#newChat')) return;
    updateCurrent();
    creatingNew = true;
    setTimeout(() => { creatingNew = false; createChat(); }, 0);
  }, true);
  document.addEventListener('click', event => {
    const folder = event.target.closest('.folder-item[data-folder-id]');
    if (folder) { selectedFolderId = folder.dataset.folderId; renderLists(); return; }
    if (event.target.closest('#createChatFolder')) { const name=prompt('Create a chat folder'); if(name?.trim()){ const clean=name.trim().slice(0,40); if(folders.some(f=>f.name.toLowerCase()===clean.toLowerCase())) { status.textContent='! Folder already exists'; return; } folders.push({id:makeId(),name:clean,created:Date.now()}); persist(); renderLists(); status.textContent='● Folder created'; } return; }
    const item = event.target.closest('.history-item[data-chat-id]');
    if (!item) return;
    const chat = chats.find(c => c.id === item.dataset.chatId && !c.archived);
    if (chat) renderChat(chat);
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
    if (action === 'rename') {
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
      chat.archived = true;
      persist();
      const next = chats.find(c => !c.archived);
      if (next) renderChat(next); else createChat();
    } else if (action === 'delete') {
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
      };
      const no = finish;
      ok?.addEventListener('click', yes);
      cancel?.addEventListener('click', no);
    }
  }, true);

  document.querySelector('#searchInput')?.addEventListener('input', event => {
    const q = event.target.value.toLowerCase();
    historyList.querySelectorAll('.history-item').forEach(item => {
      const chat = chats.find(c => c.id === item.dataset.chatId);
      const haystack = chat ? chat.title + ' ' + chat.messages.map(m => m.text).join(' ') : '';
      item.style.display = haystack.toLowerCase().includes(q) ? '' : 'none';
    });
  });
  window.addEventListener('beforeunload', () => {
    const chat = current();
    if (chat) chat.messages = readMessages();
    try { localStorage.setItem(KEY, JSON.stringify(chats)); } catch (_) {}
  });
  // Public, narrowly-scoped API for local backup/restore controls.
  window.ChtaGJKHistory = {
    exportData() {
      updateCurrent();
      return {format:'chta-gjk-local-backup',version:1,exportedAt:new Date().toISOString(),chats:JSON.parse(JSON.stringify(chats))};
    },
    search(query) {
      return searchChats(chats, query);
    },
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
    selectChat(id) {
      const chat = chats.find(item => item.id === id);
      if (!chat) return false;
      if (chat.archived) {
        chat.archived = false;
        persist();
      }
      renderChat(chat);
      return true;
    },
    clearAll() {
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
      if (!payload || payload.format !== 'chta-gjk-local-backup' || !Array.isArray(payload.chats)) {
        throw new Error('This file is not a valid Chta GJK backup.');
      }
      const known = new Set(chats.map(chat => chat.id));
      let added = 0;
      payload.chats.slice(0,500).forEach(raw => {
        if (!raw || typeof raw.id !== 'string' || known.has(raw.id) || !Array.isArray(raw.messages)) return;
        const safeMessages = raw.messages.slice(-150).filter(m => m && (m.role === 'user' || m.role === 'assistant') && typeof m.text === 'string').map(m => ({role:m.role,text:m.text.slice(0,20000)}));
        chats.push({
          id:raw.id.slice(0,100),
          title:(typeof raw.title === 'string' ? raw.title : 'Imported chat').slice(0,80),
          messages:safeMessages,
          pinned:raw.pinned === true,
          archived:raw.archived === true,
          tag:typeof raw.tag === 'string' ? raw.tag.slice(0,24) : '',
          projectId:typeof raw.projectId === 'string' ? raw.projectId.slice(0,100) : '',
          folderId:typeof raw.folderId === 'string' && folders.some(folder=>folder.id===raw.folderId) ? raw.folderId : '',
          updated:Number.isFinite(raw.updated) ? raw.updated : Date.now()
        });
        known.add(raw.id);
        added++;
      });
      renderLists();
      persist();
      return added;
    }
  };

  persist();
})();