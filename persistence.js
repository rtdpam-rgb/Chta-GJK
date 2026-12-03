/* Chta GJK v1.1 — multi-conversation local history.
   Data stays in this browser; there is no account or server sync. */
(() => {
  const messages = document.querySelector('#messages');
  const welcome = document.querySelector('#welcome');
  const historyList = document.querySelector('#historyList');
  const pinnedList = document.querySelector('#pinnedList');
  const favoriteList = document.querySelector('#favoriteList');
  const input = document.querySelector('#promptInput');
  if (!messages || !historyList || !pinnedList || !input) return;

  const KEY = 'chta-gjk-conversations-v2';
  const ACTIVE_KEY = 'chta-gjk-active-conversation-v2';
  const FOLDERS_KEY = 'chta-gjk-folders-v1';
  let folders = [];
  try { const saved = JSON.parse(localStorage.getItem(FOLDERS_KEY) || '[]'); if (Array.isArray(saved)) folders = saved.filter(f => f && typeof f.id === 'string' && typeof f.name === 'string').slice(0,100); } catch (_) {}
  let activeFolderId = ''; 
  const status = document.createElement('span');
  status.className = 'autosave-status';
  status.textContent = '● Local history on';
  status.title = 'Chats are saved only in this browser.';
  document.querySelector('.composer-hint')?.prepend(status);

  const makeId = () => 'chat-' + Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
  const readMessages = () => [...messages.querySelectorAll('.message')].map(row => ({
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
    const host = document.querySelector('#folderList');
    if (!host) return;
    host.replaceChildren();
    const all = document.createElement('button'); all.type='button'; all.className='folder-item'+(!activeFolderId?' selected':''); all.dataset.folderFilter=''; all.innerHTML='<span>▦</span><span class="folder-item-name">All chats</span><small>'+chats.filter(c=>!c.archived).length+'</small>'; host.append(all);
    folders.forEach(folder => {
      const row=document.createElement('div');row.className='folder-row';
      const button=document.createElement('button');button.type='button';button.className='folder-item'+(activeFolderId===folder.id?' selected':'');button.dataset.folderFilter=folder.id;
      const icon=document.createElement('span');icon.textContent='▱';const name=document.createElement('span');name.className='folder-item-name';name.textContent=folder.name;const count=document.createElement('small');count.textContent=chats.filter(c=>!c.archived&&c.folderId===folder.id).length;button.append(icon,name,count);
      const more=document.createElement('button');more.type='button';more.className='folder-more';more.dataset.folderManage=folder.id;more.setAttribute('aria-label','Manage '+folder.name);more.textContent='···';row.append(button,more);host.append(row);
    });
  }
  function renderLists() {
    const previous7List = document.querySelector('#previous7List');
    const olderList = document.querySelector('#olderList');
    const previous7Head = document.querySelector('#previous7Head');
    const olderHead = document.querySelector('#olderHead');
    [historyList, previous7List, olderList, pinnedList, favoriteList].forEach(list => { if (list) list.innerHTML = ''; });
    renderFolders();
    const activeChats = chats.filter(c => !c.archived && !c.pinned && (!activeFolderId || c.folderId===activeFolderId)).sort((a,b) => (b.updated||0)-(a.updated||0));
    const favoriteChats = chats.filter(c => !c.archived && c.favorite && (!activeFolderId || c.folderId===activeFolderId)).sort((a,b)=>(b.updated||0)-(a.updated||0));
    const pinnedChats = chats.filter(c => !c.archived && c.pinned && (!activeFolderId || c.folderId===activeFolderId)).sort((a,b) => (b.updated||0)-(a.updated||0));
    function addItem(chat, target) {
      if (!target) return;
      const button = document.createElement('button');
      button.type = 'button';
      button.className = 'history-item' + (chat.id === activeId ? ' selected' : '');
      button.dataset.chatId = chat.id;
      const label = document.createElement('span');
      label.className = 'history-title';
      label.textContent = chat.title || 'New chat';
      const more = document.createElement('span');
      more.className = 'item-more';
      more.textContent = '···';
      more.setAttribute('aria-hidden','true');
      button.append(label);
      if (chat.tag) {
        const tag = document.createElement('span');
        tag.className = 'history-tag';
        tag.textContent = chat.tag;
        button.append(tag);
      }
      button.append(more);
      target.append(button);
    }
    const now = new Date();
    const todayStart = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
    const weekStart = todayStart - 7 * 24 * 60 * 60 * 1000;
    activeChats.forEach(chat => {
      const updated = Number(chat.updated) || 0;
      const target = updated >= todayStart ? historyList : updated >= weekStart ? previous7List : olderList;
      addItem(chat, target);
    });
    pinnedChats.forEach(chat => addItem(chat, pinnedList));
    favoriteChats.forEach(chat => addItem(chat, favoriteList));
    if(favoriteList&&!favoriteChats.length)favoriteList.innerHTML='<span class="empty-pinned">Favorite chats appear here</span>';
    if (previous7Head) previous7Head.classList.toggle('hidden', !previous7List?.children.length);
    if (olderHead) olderHead.classList.toggle('hidden', !olderList?.children.length);
    if (!pinnedChats.length) pinnedList.innerHTML = '<span class="empty-pinned">Your pinned chats appear here</span>';
    if (!historyList.children.length) historyList.innerHTML = '<span class="empty-pinned">'+(activeFolderId?'No chats in this folder':'No chats today')+'</span>';
    const folderName=folders.find(f=>f.id===activeFolderId)?.name;
    const todayLabel=document.querySelector('.history-head .section-label'); if(todayLabel)todayLabel.textContent=folderName?folderName.toUpperCase():'TODAY';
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
    const chat = {id:makeId(),title:'New chat',messages:[],pinned:false,archived:false,folderId:activeFolderId||'',updated:Date.now()};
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

  document.querySelector('#folderList')?.addEventListener('click',event=>{
    const manage=event.target.closest('[data-folder-manage]');
    if(manage){event.preventDefault();event.stopPropagation();const folder=folders.find(f=>f.id===manage.dataset.folderManage);if(!folder)return;const choice=prompt('Type R to rename or D to delete this folder. Chats will not be deleted.', '');if(!choice)return;if(choice.trim().toLowerCase()==='r'){const name=prompt('New folder name',folder.name);if(name?.trim()){folder.name=name.trim().slice(0,32);persist();renderLists();}}else if(choice.trim().toLowerCase()==='d'&&confirm('Delete folder "'+folder.name+'"? Chats will remain in All chats.')){chats.forEach(c=>{if(c.folderId===folder.id)c.folderId='';});folders=folders.filter(f=>f.id!==folder.id);if(activeFolderId===folder.id)activeFolderId='';persist();renderLists();}return;}
    const filter=event.target.closest('[data-folder-filter]');if(filter){activeFolderId=filter.dataset.folderFilter||'';renderLists();}
  });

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
    } else if (action === 'favorite') {
      chat.favorite=!chat.favorite;chat.updated=Date.now();persist();renderLists();status.textContent=chat.favorite?'★ Added to favorites':'☆ Removed from favorites';
    } else if (action === 'folder') {
      const currentFolder=folders.find(f=>f.id===chat.folderId)?.name||'';
      const value=prompt('Move chat to a folder. Enter a folder name, or leave blank to remove it.',currentFolder);
      if(value!==null){const name=value.trim().slice(0,32);if(!name){chat.folderId='';}else{let folder=folders.find(f=>f.name.toLowerCase()===name.toLowerCase());if(!folder){folder={id:makeId(),name};folders.push(folder);}chat.folderId=folder.id;}chat.updated=Date.now();persist();renderLists();status.textContent=name?'● Chat moved to '+name:'● Chat removed from folder';}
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
    getActiveChatId() { return activeId; },
    getChatNotes(chatId) { const chat=chats.find(item=>item.id===(chatId||activeId)); return chat&&typeof chat.notes==='string'?chat.notes:''; },
    setChatNotes(chatId, value) { const chat=chats.find(item=>item.id===(chatId||activeId)&&!item.archived); if(!chat||typeof value!=='string')return false; chat.notes=value.slice(0,5000); chat.updated=Date.now(); persist(); renderLists(); return true; },
    listChats() {
      updateCurrent();
      return chats.filter(chat => !chat.archived).map(chat => ({id:chat.id,title:chat.title||'New chat',updated:chat.updated||0,messageCount:Array.isArray(chat.messages)?chat.messages.length:0,pinned:!!chat.pinned,favorite:!!chat.favorite,tag:chat.tag||'',folderId:chat.folderId||'',archived:false,projectId:typeof chat.projectId==='string'?chat.projectId:'',projectChatId:typeof chat.projectChatId==='string'?chat.projectChatId:''}));
    },
    getProjectSyncData(chatId) {
      updateCurrent();
      const chat=chats.find(item=>item.id===chatId&&!item.archived&&typeof item.projectChatId==='string'&&item.projectChatId);
      if(!chat)return false;
      return {projectChatId:chat.projectChatId,projectId:chat.projectId||'',title:chat.title||'Project chat',messages:(chat.messages||[]).slice(-150).filter(item=>item&&(item.role==='user'||item.role==='assistant')&&typeof item.text==='string').map(item=>({role:item.role,text:item.text.slice(0,20000)}))};
    },
    assignToProject(chatId, projectId) {
      if (typeof projectId !== 'string' || !projectId.trim() || projectId.length > 100) return false;
      const chat=chats.find(item=>item.id===chatId&&!item.archived);
      if(!chat)return false;
      chat.projectId=projectId;chat.tag='Project';chat.updated=Date.now();persist();renderLists();return true;
    },
    unassignFromProject(chatId, projectId) {
      const chat=chats.find(item=>item.id===chatId&&!item.archived);
      if(!chat||chat.projectId!==projectId)return false;
      chat.projectId='';if(chat.tag==='Project')chat.tag='';chat.updated=Date.now();persist();renderLists();return true;
    },
    syncFromProject(projectChat) {
      if (!projectChat || typeof projectChat.id !== 'string' || !projectChat.id.trim() || typeof projectChat.title !== 'string' || !Array.isArray(projectChat.messages)) return false;
      const safeMessages=projectChat.messages.slice(-150).filter(item=>item&&(item.role==='user'||item.role==='assistant')&&typeof item.text==='string'&&item.text.trim()).map(item=>({role:item.role,text:item.text.slice(0,20000)}));
      let chat=chats.find(item=>item.projectChatId===projectChat.id);
      const now=Date.now();
      if(chat){chat.title=(projectChat.title.trim()||'Project chat').slice(0,80);chat.messages=safeMessages;chat.projectId=typeof projectChat.projectId==='string'?projectChat.projectId.slice(0,100):'';chat.tag='Project';chat.archived=false;chat.updated=now;}
      else {chat={id:makeId(),title:(projectChat.title.trim()||'Project chat').slice(0,80),messages:safeMessages,pinned:false,archived:false,tag:'Project',projectId:typeof projectChat.projectId==='string'?projectChat.projectId.slice(0,100):'',projectChatId:projectChat.id.slice(0,100),updated:now};chats.unshift(chat);}
      renderChat(chat);persist();return chat.id;
    },
    createFromProject(projectChat) {
      if (!projectChat || typeof projectChat.title !== 'string' || !Array.isArray(projectChat.messages)) return false;
      const safeMessages = projectChat.messages.slice(-150)
        .filter(item => item && (item.role === 'user' || item.role === 'assistant') && typeof item.text === 'string' && item.text.trim())
        .map(item => ({role:item.role,text:item.text.slice(0,20000)}));
      const chat = {
        id:makeId(),
        title:(projectChat.title.trim() || 'Project chat').slice(0,80),
        messages:safeMessages,
        pinned:false,
        archived:false,
        tag:'Project',
        projectId:typeof projectChat.projectId === 'string' ? projectChat.projectId.slice(0,100) : '',
        folderId:activeFolderId||'',
        updated:Date.now()
      };
      chats.unshift(chat);
      renderChat(chat);
      persist();
      return chat.id;
    },
    exportData() {
      updateCurrent();
      let savedMessages=[]; try { const raw=JSON.parse(localStorage.getItem('chta-gjk-message-bookmarks-v1')||'[]'); if(Array.isArray(raw))savedMessages=raw.filter(x=>x&&typeof x.id==='string'&&typeof x.text==='string').slice(0,500); } catch (_) {}
      return {format:'chta-gjk-local-backup',version:2,exportedAt:new Date().toISOString(),chats:JSON.parse(JSON.stringify(chats)),folders:JSON.parse(JSON.stringify(folders)),savedMessages};
    },
    search(query) {
      const q = String(query || '').trim().toLowerCase();
      if (!q) return [];
      return chats.map(chat => {
        const title = chat.title || 'New chat';
        const message = chat.messages.find(item => item.text.toLowerCase().includes(q));
        const haystack = [title, chat.tag || '', ...chat.messages.map(item => item.text)].join(' ').toLowerCase();
        if (!haystack.includes(q)) return null;
        const matched = message?.text || (chat.tag?.toLowerCase().includes(q) ? 'Tag: ' + chat.tag : title);
        const index = matched.toLowerCase().indexOf(q);
        const snippet = matched.length > 120 ? '…' + matched.slice(Math.max(0,index-45),Math.min(matched.length,index+75)) + '…' : matched;
        return {id:chat.id,title,tag:chat.tag || '',folderId:chat.folderId||'',snippet,updated:chat.updated || 0,pinned:!!chat.pinned,favorite:!!chat.favorite,archived:!!chat.archived};
      }).filter(Boolean).sort((a,b)=>b.updated-a.updated);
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
    listFavorites(){return chats.filter(c=>!c.archived&&c.favorite).sort((a,b)=>(b.updated||0)-(a.updated||0)).map(c=>({id:c.id,title:c.title||'New chat',updated:c.updated||0}));},
    toggleFavorite(chatId){const chat=chats.find(c=>c.id===chatId&&!c.archived);if(!chat)return false;chat.favorite=!chat.favorite;chat.updated=Date.now();persist();renderLists();return chat.favorite;},
    listFolders(){return folders.map(f=>({id:f.id,name:f.name,count:chats.filter(c=>!c.archived&&c.folderId===f.id).length}));},
    createFolder(name){const clean=String(name||'').trim().slice(0,32);if(!clean)return false;let folder=folders.find(f=>f.name.toLowerCase()===clean.toLowerCase());if(!folder){folder={id:makeId(),name:clean};folders.push(folder);}persist();renderLists();return folder.id;},
    moveToFolder(chatId,folderId){const chat=chats.find(c=>c.id===chatId&&!c.archived);if(!chat)return false;if(folderId&&!folders.some(f=>f.id===folderId))return false;chat.folderId=folderId||'';chat.updated=Date.now();persist();renderLists();return true;},
    listArchived() {
      return chats.filter(chat => chat.archived).sort((a,b)=>(b.updated||0)-(a.updated||0)).map(chat=>({
        id:chat.id,title:chat.title||'Archived chat',updated:chat.updated||0,
        snippet:chat.messages.find(item=>item.role==='user')?.text?.slice(0,120)||'No messages',
        pinned:!!chat.pinned,tag:chat.tag||''
      }));
    },
    restoreArchived(id) {
      const chat=chats.find(item=>item.id===id&&item.archived);
      if(!chat)return false;
      chat.archived=false;chat.updated=Date.now();persist();renderLists();return true;
    },
    clearAll() {
      chats = [{id:makeId(),title:'New chat',messages:[],pinned:false,archived:false,updated:Date.now()}];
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
      if(Array.isArray(payload.folders))payload.folders.slice(0,100).forEach(raw=>{if(raw&&typeof raw.id==='string'&&typeof raw.name==='string'&&!folders.some(f=>f.id===raw.id))folders.push({id:raw.id.slice(0,100),name:raw.name.trim().slice(0,32)});});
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
          favorite:raw.favorite === true,
          archived:raw.archived === true,
          tag:typeof raw.tag === 'string' ? raw.tag.slice(0,24) : '',
          projectId:typeof raw.projectId === 'string' ? raw.projectId.slice(0,100) : '',
          projectChatId:typeof raw.projectChatId === 'string' ? raw.projectChatId.slice(0,100) : '',
          folderId:typeof raw.folderId === 'string' ? raw.folderId.slice(0,100) : '',
          updated:Number.isFinite(raw.updated) ? raw.updated : Date.now()
        });
        known.add(raw.id);
        added++;
      });
      if(Array.isArray(payload.savedMessages)){
        let existing=[]; try{const raw=JSON.parse(localStorage.getItem('chta-gjk-message-bookmarks-v1')||'[]');if(Array.isArray(raw))existing=raw;}catch(_){}
        const seen=new Set(existing.map(x=>x&&x.id).filter(Boolean));
        payload.savedMessages.slice(0,500).forEach(raw=>{if(!raw||typeof raw.id!=='string'||typeof raw.text!=='string'||seen.has(raw.id))return;existing.push({id:raw.id.slice(0,100),text:raw.text.slice(0,20000),role:raw.role==='user'?'user':'assistant',title:typeof raw.title==='string'?raw.title.slice(0,90):raw.text.slice(0,90),savedAt:Number.isFinite(raw.savedAt)?raw.savedAt:Date.now()});seen.add(raw.id);});
        try{localStorage.setItem('chta-gjk-message-bookmarks-v1',JSON.stringify(existing.slice(-500)));}catch(_){}
      }
      renderLists();
      persist();
      return added;
    }
  };

  persist();
})();