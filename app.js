(() => {
  'use strict';
  const $ = (s, root=document) => root.querySelector(s);
  const $$ = (s, root=document) => [...root.querySelectorAll(s)];
  const KEY = 'chtagjk-chats-v3', ACTIVE = 'chtagjk-active-v3', PROFILE = 'chtagjk-profile-v2', THEME = 'chtagjk-theme-v2';
  const el = {
    sidebar:$('#sidebar'), scrim:$('#scrim'), chatList:$('#chatList'), messages:$('#messages'), welcome:$('#welcome'),
    input:$('#promptInput'), composer:$('#composer'), send:$('#sendButton'), attachMenu:$('#attachMenu'),
    fileInput:$('#fileInput'), attachmentPreview:$('#attachmentPreview'), modalBackdrop:$('#modalBackdrop'),
    toast:$('#toast'), conversation:$('#conversation')
  };
  const uid = () => 'c_' + Date.now().toString(36) + Math.random().toString(36).slice(2,8);
  const safeText = value => String(value ?? '');
  let chats = [], activeId = null, attachments = [], toastTimer = null, voiceRecognition = null, menuChatId = null;

  function notify(message) {
    el.toast.textContent = message; el.toast.classList.remove('hidden');
    clearTimeout(toastTimer); toastTimer = setTimeout(() => el.toast.classList.add('hidden'), 2500);
  }
  function load() {
    try {
      const parsed = JSON.parse(localStorage.getItem(KEY) || '[]');
      if (Array.isArray(parsed)) chats = parsed.filter(c => c && typeof c.id === 'string' && Array.isArray(c.messages)).slice(0,100);
    } catch (_) { chats = []; }
    activeId = localStorage.getItem(ACTIVE);
    if (!chats.some(c => c.id === activeId)) activeId = chats[0]?.id || null;
    if (!chats.length) createChat(false);
    if (!activeId) activeId = chats[0].id;
    renderChat(); renderList();
  }
  function save() {
    try {
      localStorage.setItem(KEY, JSON.stringify(chats.slice(0,100)));
      if (activeId) localStorage.setItem(ACTIVE, activeId);
    } catch (_) { notify('Device storage is full. Export your chats and clear old ones.'); }
  }
  function current() { return chats.find(c => c.id === activeId); }
  function createChat(activate=true) {
    const chat = {id:uid(), title:'New chat', messages:[], pinned:false, updated:Date.now()};
    chats.unshift(chat);
    if (activate) { activeId = chat.id; save(); renderChat(); renderList(); el.input.focus(); closeSidebar(); }
    else { activeId = chat.id; }
    return chat;
  }
  function renderList() {
    el.chatList.innerHTML = '';
    const list = chats.filter(c => !c.archived).sort((a,b) => (b.pinned-a.pinned) || b.updated-a.updated);
    if (!list.length) { el.chatList.innerHTML = '<div class="empty-list">No conversations yet.</div>'; return; }
    list.forEach(chat => {
      const row = document.createElement('div'); row.className = 'chat-row' + (chat.id===activeId?' selected':'');
      const select = document.createElement('button'); select.className='chat-select'; select.type='button';
      select.textContent = (chat.pinned?'⌖ ':'') + (chat.title || 'New chat'); select.title=chat.title || 'New chat';
      select.addEventListener('click',()=>{activeId=chat.id;save();renderChat();renderList();closeSidebar();});
      const more = document.createElement('button'); more.className='chat-more'; more.type='button'; more.textContent='···'; more.setAttribute('aria-label','Conversation options');
      more.addEventListener('click',event=>{event.stopPropagation();showChatMenu(chat.id,more);});
      row.append(select,more); el.chatList.append(row);
    });
  }
  function renderChat() {
    const chat=current(); el.messages.innerHTML='';
    const hasMessages=!!chat?.messages?.length;
    el.welcome.classList.toggle('hidden',hasMessages);
    if (chat) chat.messages.forEach(message=>renderMessage(message,false));
    el.conversation.scrollTop=el.conversation.scrollHeight;
  }
  function formatTime(ts) {
    try { return new Date(ts || Date.now()).toLocaleTimeString([], {hour:'numeric',minute:'2-digit'}); }
    catch (_) { return ''; }
  }
  function renderMessage(message, scroll=true) {
    const row=document.createElement('article'); row.className='message '+(message.role==='user'?'user':'assistant'); row.dataset.messageId=message.id;
    const avatar=document.createElement('div'); avatar.className='message-avatar';
    if(message.role==='assistant'){const img=document.createElement('img');img.src='assets/chtagjk-logo.webp';img.alt='Chta GJK';avatar.append(img);}
    else avatar.textContent=(readProfile().name.trim()[0]||'J').toUpperCase();
    const content=document.createElement('div');content.className='message-content';
    const text=document.createElement('div');text.className='message-text';text.textContent=message.text||'';
    content.append(text);
    if(message.files?.length){const fileLine=document.createElement('div');fileLine.className='message-meta';fileLine.textContent='📎 '+message.files.join(', ');content.append(fileLine);}
    const meta=document.createElement('div');meta.className='message-meta';meta.textContent=formatTime(message.time);content.append(meta);
    const tools=document.createElement('div');tools.className='message-tools';
    if(message.role==='assistant'){
      [['copy','Copy'],['good','♡'],['bad','♧'],['regenerate','↻'],['share','↗']].forEach(([action,label])=>{
        const b=document.createElement('button');b.type='button';b.dataset.action=action;b.textContent=label;b.title=label;
        if(message.feedback===action)b.classList.add('active');tools.append(b);
      });
    } else {
      const b=document.createElement('button');b.type='button';b.dataset.action='edit';b.textContent='Edit';tools.append(b);
    }
    content.append(tools);
    if(message.role==='assistant') row.append(avatar,content); else row.append(content,avatar);
    el.messages.append(row);
    if(scroll) el.conversation.scrollTo({top:el.conversation.scrollHeight,behavior:'smooth'});
  }
  function addMessage(role,text,files=[]) {
    const chat=current(); if(!chat) return null;
    const msg={id:uid(),role,text:safeText(text),files,time:Date.now()};
    chat.messages.push(msg); chat.updated=Date.now();
    if(role==='user' && (chat.title==='New chat' || !chat.title)){
      const first=text.trim().replace(/\s+/g,' '); chat.title=first.length>34?first.slice(0,34)+'…':(first||'New chat');
    }
    el.welcome.classList.add('hidden'); renderMessage(msg); save(); renderList(); return msg;
  }
  function previewReply() {
    return 'Chta GJK abhi preview mode mein hai. Aapka message is device par dikhaya aur save kiya gaya hai, lekin abhi kisi AI model ko send nahi hota. Real AI replies ke liye secure AI backend connect karna baaki hai.';
  }
  function sendMessage() {
    const text=el.input.value.trim(); if(!text && !attachments.length) return;
    if(!current()) createChat(false);
    const files=attachments.map(a=>a.name);
    addMessage('user',text || 'Please review the attached file.',files);
    clearAttachments(); el.input.value=''; el.input.style.height='auto'; el.send.disabled=true;
    const typing=document.createElement('article');typing.className='message assistant';typing.id='typingIndicator';
    typing.innerHTML='<div class="message-avatar"><img src="assets/chtagjk-logo.webp" alt="Chta GJK"></div><div class="message-content"><div class="typing"><i></i><i></i><i></i></div></div>';
    el.messages.append(typing); el.conversation.scrollTo({top:el.conversation.scrollHeight,behavior:'smooth'});
    setTimeout(()=>{typing.remove();addMessage('assistant',previewReply());el.send.disabled=false;},550);
  }
  function openSidebar(){el.sidebar.classList.add('open');el.scrim.classList.remove('hidden');}
  function closeSidebar(){el.sidebar.classList.remove('open');el.scrim.classList.add('hidden');}
  function openDialog(id) {
    closePopover(); $$('.dialog').forEach(d=>d.classList.add('hidden'));
    el.modalBackdrop.classList.remove('hidden'); $('#'+id).classList.remove('hidden');
    if(id==='searchDialog') {$('#searchInput').value='';renderSearch();setTimeout(()=>$('#searchInput').focus(),50);}
    if(id==='settingsDialog') renderSettings('general');
  }
  function closeDialog(){el.modalBackdrop.classList.add('hidden');$$('.dialog').forEach(d=>d.classList.add('hidden'));}
  function showChatMenu(id,anchor) {
    menuChatId=id; const pop=$('#chatPopover'); pop.classList.remove('hidden');
    const r=anchor.getBoundingClientRect(); pop.style.top=Math.min(window.innerHeight-170,r.bottom+3)+'px'; pop.style.left=Math.max(8,Math.min(window.innerWidth-200,r.right-190))+'px';
  }
  function closePopover(){$('#chatPopover').classList.add('hidden');}
  function deleteChat(id) {
    const chat=chats.find(c=>c.id===id); if(!chat)return;
    if(!window.confirm('Delete “'+(chat.title||'New chat')+'”? This cannot be undone.'))return;
    chats=chats.filter(c=>c.id!==id);
    if(activeId===id) activeId=chats[0]?.id||null;
    if(!chats.length) createChat(false);
    save();renderChat();renderList();notify('Conversation deleted');
  }
  function exportChat() {
    const chat=current();if(!chat){notify('No conversation to export');return;}
    const body=(chat.messages||[]).map(m=>(m.role==='user'?'You':'Chta GJK')+'\n'+m.text+(m.files?.length?'\nAttachments: '+m.files.join(', '):'')).join('\n\n');
    const blob=new Blob(['# '+(chat.title||'Chta GJK chat')+'\n\n'+body],{type:'text/plain;charset=utf-8'});
    const url=URL.createObjectURL(blob);const a=document.createElement('a');a.href=url;a.download='chta-gjk-chat.txt';document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),1000);notify('Conversation exported');
  }
  async function copyText(text) {
    try { if(navigator.clipboard?.writeText) await navigator.clipboard.writeText(text);
      else {const t=document.createElement('textarea');t.value=text;document.body.append(t);t.select();document.execCommand('copy');t.remove();}
      notify('Copied to clipboard');
    } catch (_) {notify('Copy is not available on this device');}
  }
  async function shareChat() {
    const chat=current();if(!chat?.messages?.length){notify('Start a conversation before sharing');return;}
    const text=(chat.title||'Chta GJK')+'\n\n'+chat.messages.map(m=>(m.role==='user'?'You':'Chta GJK')+': '+m.text).join('\n\n');
    if(navigator.share){try{await navigator.share({title:chat.title||'Chta GJK chat',text});}catch(e){if(e.name!=='AbortError')notify('Sharing was cancelled');}}
    else copyText(text);
  }
  function renderSearch() {
    const q=$('#searchInput').value.trim().toLowerCase(), target=$('#searchResults');target.innerHTML='';
    if(!q){target.innerHTML='<p>Search your saved conversations by title or message.</p>';return;}
    const found=chats.filter(c=>(c.title+' '+c.messages.map(m=>m.text).join(' ')).toLowerCase().includes(q));
    if(!found.length){target.innerHTML='<p>No matching conversations found.</p>';return;}
    found.slice(0,30).forEach(chat=>{
      const b=document.createElement('button');b.className='search-result';b.type='button';
      const title=document.createElement('b');title.textContent=chat.title||'New chat';
      const snippet=document.createElement('small');snippet.textContent=chat.messages.at(-1)?.text||'No messages yet';
      b.append(title,snippet);b.addEventListener('click',()=>{activeId=chat.id;save();renderChat();renderList();closeDialog();closeSidebar();});target.append(b);
    });
  }
  function renderSettings(tab) {
    $$('.settings-tabs button').forEach(b=>b.classList.toggle('selected',b.dataset.tab===tab));
    const panel=$('#settingsPanel');panel.innerHTML='';
    if(tab==='general'){
      panel.innerHTML='<h3>General</h3><p>Manage how Chta GJK behaves on this device.</p><div class="setting-row"><span>Language</span><select id="languageSetting"><option>Auto detect</option><option>English</option><option>हिन्दी</option></select></div><div class="setting-row"><span>Keyboard shortcuts</span><span>Ctrl K · Search</span></div>';
      const language=$('#languageSetting');language.value=readProfile().language==='हिन्दी'?'हिन्दी':readProfile().language==='English'?'English':'Auto detect';language.addEventListener('change',()=>{const p=readProfile();p.language=language.value==='Auto detect'?'Auto':language.value;localStorage.setItem(PROFILE,JSON.stringify(p));notify('Language preference saved');});
    } else if(tab==='appearance'){
      const currentTheme=localStorage.getItem(THEME)||'dark';
      panel.innerHTML='<h3>Appearance</h3><p>Choose a comfortable theme for your chat space.</p><div class="setting-row"><span>Theme</span><select id="themeSetting"><option value="dark">Dark</option><option value="light">Light</option></select></div><div class="setting-row"><span>Accent</span><span>Neon violet · cyan</span></div>';
      $('#themeSetting').value=currentTheme;$('#themeSetting').addEventListener('change',e=>setTheme(e.target.value));
    } else if(tab==='data'){
      panel.innerHTML='<h3>Data controls</h3><p>Your chats and profile are saved in this browser only. They are not synced to an account or cloud.</p><div class="setting-row"><span>Download all conversations</span><button class="setting-action" id="backupChats">Export JSON</button></div><div class="setting-row"><span>Clear local history</span><button class="setting-action danger" id="clearChats">Clear all</button></div>';
      $('#backupChats').addEventListener('click',exportAll);$('#clearChats').addEventListener('click',()=>{if(confirm('Delete all conversations stored on this device?')){chats=[];createChat(false);save();renderChat();renderList();notify('Local chat history cleared');}});
    } else {
      panel.innerHTML='<h3>About Chta GJK</h3><p>Mobile-first chat interface preview · Version 2.0</p><p>Live AI replies, sign-in, cloud sync, and connected apps are not configured in this build.</p>';
    }
  }
  function exportAll(){
    const blob=new Blob([JSON.stringify({app:'Chta GJK',version:1,exportedAt:new Date().toISOString(),chats},null,2)],{type:'application/json'});
    const url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download='chta-gjk-backup.json';document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),1000);notify('Backup downloaded');
  }
  function setTheme(theme){document.body.classList.toggle('light',theme==='light');localStorage.setItem(THEME,theme);$('#themeToggle').textContent=theme==='light'?'☾':'☼';}
  function readProfile(){try{const p=JSON.parse(localStorage.getItem(PROFILE)||'{}');return{name:typeof p.name==='string'&&p.name.trim()?p.name:'Jay Shree Ram',language:p.language||'Auto'};}catch(_){return{name:'Jay Shree Ram',language:'Auto'};}}
  function renderProfile(){const p=readProfile();$('#sideName').textContent=p.name;$('#sideAvatar').textContent=p.name.trim()[0]?.toUpperCase()||'J';$('#profileName').value=p.name;$('#profilePreviewName').textContent=p.name;$('#profileAvatar').textContent=p.name.trim()[0]?.toUpperCase()||'J';}
  function clearAttachments(){attachments.forEach(a=>{if(a.url)URL.revokeObjectURL(a.url)});attachments=[];el.attachmentPreview.classList.add('hidden');el.attachmentPreview.innerHTML='';el.fileInput.value='';}
  function addFiles(files){
    [...files].forEach(file=>{
      if(attachments.length>=5){notify('You can add up to 5 files at a time');return;}
      const url=file.type.startsWith('image/')?URL.createObjectURL(file):null;
      attachments.push({name:file.name,url,type:file.type});
    });
    renderAttachments();
  }
  function renderAttachments(){
    el.attachmentPreview.innerHTML='';el.attachmentPreview.classList.toggle('hidden',!attachments.length);
    attachments.forEach((a,index)=>{
      const chip=document.createElement('div');chip.className='attachment-chip';
      if(a.url){const img=document.createElement('img');img.src=a.url;img.alt='';chip.append(img);}else{const icon=document.createElement('b');icon.textContent='▤';chip.append(icon);}
      const name=document.createElement('span');name.textContent=a.name;chip.append(name);
      const remove=document.createElement('button');remove.type='button';remove.textContent='×';remove.setAttribute('aria-label','Remove '+a.name);
      remove.addEventListener('click',()=>{if(a.url)URL.revokeObjectURL(a.url);attachments.splice(index,1);renderAttachments();});chip.append(remove);el.attachmentPreview.append(chip);
    });
  }
  function startVoice(){
    const SR=window.SpeechRecognition||window.webkitSpeechRecognition;
    if(!SR){$('#voiceStatus').textContent='Voice input is not supported by this Android WebView. You can type your message instead.';$('#startListening').textContent='Close';$('#startListening').onclick=closeDialog;return;}
    voiceRecognition=new SR();voiceRecognition.lang=readProfile().language==='हिन्दी'?'hi-IN':'en-IN';voiceRecognition.interimResults=false;
    $('#voiceStatus').textContent='Listening… speak now.';$('#startListening').textContent='Stop listening';
    voiceRecognition.onresult=e=>{const said=e.results[0][0].transcript;el.input.value=(el.input.value?el.input.value+' ':'')+said;el.input.dispatchEvent(new Event('input'));closeDialog();el.input.focus();};
    voiceRecognition.onerror=()=>{$('#voiceStatus').textContent='Could not hear that. Please try again.';};
    voiceRecognition.onend=()=>{$('#startListening').textContent='Start listening';};
    $('#startListening').onclick=()=>{voiceRecognition?.stop();closeDialog();};
    voiceRecognition.start();
  }

  // Main navigation and composer.
  $('#newChat').addEventListener('click',()=>createChat());
  $('#openSidebar').addEventListener('click',openSidebar);$('#closeSidebar').addEventListener('click',closeSidebar);$('#scrim').addEventListener('click',closeSidebar);
  $('#collapseSidebar').addEventListener('click',()=>el.sidebar.classList.toggle('collapsed'));
  $('#showSidebar').addEventListener('click',()=>el.sidebar.classList.toggle('collapsed'));
  $('#searchOpen').addEventListener('click',()=>openDialog('searchDialog'));$('#historySearch').addEventListener('click',()=>openDialog('searchDialog'));
  $('#settingsOpen').addEventListener('click',()=>openDialog('settingsDialog'));$('#profileOpen').addEventListener('click',()=>{renderProfile();openDialog('profileDialog');});
  $('#helpOpen').addEventListener('click',()=>openDialog('helpDialog'));
  $('#themeToggle').addEventListener('click',()=>setTheme(document.body.classList.contains('light')?'dark':'light'));
  $('#modelButton').addEventListener('click',()=>notify('GJK Assistant · local preview'));
  $('#exportChat').addEventListener('click',exportChat);$('#shareChat').addEventListener('click',shareChat);
  $('#chatMenuButton').addEventListener('click',e=>showChatMenu(activeId,e.currentTarget));
  $('#attachButton').addEventListener('click',e=>{e.stopPropagation();el.attachMenu.classList.toggle('hidden');});
  el.attachMenu.querySelectorAll('[data-file]').forEach(b=>b.addEventListener('click',()=>{el.fileInput.accept=b.dataset.file;el.fileInput.click();el.attachMenu.classList.add('hidden');}));
  el.fileInput.addEventListener('change',e=>{addFiles(e.target.files||[]);});
  el.send.addEventListener('click',sendMessage);
  el.input.addEventListener('input',()=>{el.input.style.height='auto';el.input.style.height=Math.min(el.input.scrollHeight,160)+'px';});
  el.input.addEventListener('keydown',e=>{if(e.key==='Enter'&&!e.shiftKey){e.preventDefault();sendMessage();}});
  $$('.prompt-card').forEach(b=>b.addEventListener('click',()=>{el.input.value=b.dataset.prompt||'';el.input.focus();el.input.dispatchEvent(new Event('input'));}));
  $('#voiceButton').addEventListener('click',()=>{openDialog('voiceDialog');$('#voiceStatus').textContent='Tap the microphone to start speaking.';$('#startListening').textContent='Start listening';$('#startListening').onclick=startVoice;});
  $('#searchInput').addEventListener('input',renderSearch);
  $$('.close-dialog').forEach(b=>b.addEventListener('click',closeDialog));
  el.modalBackdrop.addEventListener('click',e=>{if(e.target===el.modalBackdrop)closeDialog();});
  $$('.settings-tabs button').forEach(b=>b.addEventListener('click',()=>renderSettings(b.dataset.tab)));
  $$('.nav-item[data-nav]').forEach(b=>b.addEventListener('click',()=>{if(b.dataset.nav==='chats'){closeSidebar();return;}notify(b.dataset.nav.charAt(0).toUpperCase()+b.dataset.nav.slice(1)+' is not connected in this preview');}));
  $('#profileForm').addEventListener('submit',e=>{e.preventDefault();const name=$('#profileName').value.trim();if(!name){notify('Please enter a display name');return;}localStorage.setItem(PROFILE,JSON.stringify({name,language:$('#profileLanguage').value}));renderProfile();closeDialog();notify('Profile saved on this device');});
  $('#chatPopover').addEventListener('click',e=>{
    const b=e.target.closest('[data-action]');if(!b)return;const chat=chats.find(c=>c.id===menuChatId);if(!chat)return;const action=b.dataset.action;closePopover();
    if(action==='delete')deleteChat(chat.id);
    if(action==='pin'){chat.pinned=!chat.pinned;save();renderList();notify(chat.pinned?'Chat pinned':'Chat unpinned');}
    if(action==='rename'){const name=prompt('Rename conversation:',chat.title||'New chat');if(name?.trim()){chat.title=name.trim().slice(0,60);chat.updated=Date.now();save();renderList();notify('Conversation renamed');}}
    if(action==='export'){const was=activeId;activeId=chat.id;exportChat();activeId=was;}
  });
  el.messages.addEventListener('click',async e=>{
    const b=e.target.closest('[data-action]');if(!b)return;const row=b.closest('.message');const chat=current();const msg=chat?.messages.find(m=>m.id===row?.dataset.messageId);if(!msg)return;
    const action=b.dataset.action;
    if(action==='copy')copyText(msg.text);
    else if(action==='good'||action==='bad'){msg.feedback=msg.feedback===action?'':action;save();b.classList.toggle('active',msg.feedback===action);notify(action==='good'?'Thanks for the feedback':'Feedback saved');}
    else if(action==='edit'){el.input.value=msg.text;el.input.focus();el.input.dispatchEvent(new Event('input'));notify('Edit your message, then send it again');}
    else if(action==='regenerate'){const next=chat.messages.indexOf(msg)+1;if(chat.messages[next]?.role==='assistant')chat.messages.splice(next,1);save();renderChat();setTimeout(()=>addMessage('assistant',previewReply()),250);}
    else if(action==='share')copyText(msg.text);
  });
  document.addEventListener('click',e=>{if(!e.target.closest('#chatPopover')&&!e.target.closest('.chat-more')&&!e.target.closest('#chatMenuButton'))closePopover();if(!e.target.closest('.attach-wrap'))el.attachMenu.classList.add('hidden');});
  document.addEventListener('keydown',e=>{
    if(e.key==='Escape'){closeDialog();closePopover();closeSidebar();}
    if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='k'){e.preventDefault();openDialog('searchDialog');}
  });
  window.addEventListener('resize',closePopover);
  setTheme(localStorage.getItem(THEME)||'dark');renderProfile();load();
})();