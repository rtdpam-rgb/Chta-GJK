/* Chta GJK v1.8 — cohesive, working interface controls.
   Everything in this file is browser-local UI behavior; no backend is implied. */
(() => {
  'use strict';
  const $ = (s, root=document) => root.querySelector(s);
  const toast = message => {
    const el = $('#toast'); if (!el) return;
    el.textContent = message; el.classList.remove('hidden');
    clearTimeout(el._gjkTimer); el._gjkTimer = setTimeout(() => el.classList.add('hidden'), 2400);
  };
  const THEME_KEY = 'chta-gjk-theme-v1';
  const PREF_KEY = 'chta-gjk-interface-prefs-v1';
  const readPrefs = () => {
    try { return {...{language:'Auto-detect',style:'Balanced',accent:'Violet / Cyan',enterToSend:true},...JSON.parse(localStorage.getItem(PREF_KEY)||'{}')}; }
    catch (_) { return {language:'Auto-detect',style:'Balanced',accent:'Violet / Cyan',enterToSend:true}; }
  };
  let prefs = readPrefs();
  const theme = () => localStorage.getItem(THEME_KEY) || 'System';
  function applyTheme(value) {
    const light = value === 'Light' || (value === 'System' && matchMedia('(prefers-color-scheme: light)').matches);
    document.body.classList.toggle('light', light);
    localStorage.setItem(THEME_KEY, value);
    const select = $('#themeSelect'); if (select) select.value = value;
    const toggle = $('#themeToggle'); if (toggle) { toggle.title = 'Theme: '+value; toggle.setAttribute('aria-label','Theme: '+value+' (click to change)'); }
  }
  applyTheme(theme());
  function applyAccent(value) {
    const palettes = {
      'Violet / Cyan': ['#8872ff','#35d8e8'],
      'Blue': ['#4d8dff','#58c8ff'],
      'Emerald': ['#20b889','#64dfb2']
    };
    const [accent,cyan] = palettes[value] || palettes['Violet / Cyan'];
    document.documentElement.style.setProperty('--accent',accent);
    document.documentElement.style.setProperty('--cyan',cyan);
    document.documentElement.dataset.accent = value.toLowerCase().replace(/[^a-z]+/g,'-');
  }
  applyAccent(prefs.accent);
  matchMedia('(prefers-color-scheme: light)').addEventListener?.('change', () => { if(theme()==='System') applyTheme('System'); });

  // Theme button cycles predictably and uses the same persisted setting as Settings.
  $('#themeToggle')?.addEventListener('click', event => {
    event.preventDefault(); event.stopImmediatePropagation();
    const next = ({System:'Light',Light:'Dark',Dark:'System'})[theme()] || 'System';
    applyTheme(next); toast('Theme changed to '+next);
  }, true);

  // A clear model menu explains the current prototype state instead of a dead pill.
  const modelButton = $('#modelOpen');
  if (modelButton) {
    const menu = document.createElement('div'); menu.className='gjk-popover model-popover hidden'; menu.id='modelPopover';
    menu.innerHTML='<div class="popover-heading">Assistant</div><button type="button" class="model-choice selected"><span class="model-choice-dot"></span><span><b>GJK Assistant</b><small>Default interface preview</small></span><span class="choice-check">✓</span></button><div class="popover-note">AI model connection is not configured yet. Your messages stay in this browser preview.</div><button type="button" class="popover-footer" data-model-info>About models and privacy</button>';
    modelButton.insertAdjacentElement('afterend',menu);
    modelButton.setAttribute('aria-haspopup','true'); modelButton.setAttribute('aria-expanded','false');
    modelButton.addEventListener('click',e=>{e.preventDefault();e.stopImmediatePropagation();menu.classList.toggle('hidden');modelButton.setAttribute('aria-expanded',String(!menu.classList.contains('hidden')));},true);
    menu.addEventListener('click',e=>{if(e.target.closest('[data-model-info]')){menu.classList.add('hidden');toast('No external AI service is connected yet.');}});
    document.addEventListener('click',e=>{if(!e.target.closest('#modelOpen')&&!e.target.closest('#modelPopover')){menu.classList.add('hidden');modelButton.setAttribute('aria-expanded','false');}});
  }

  // Top-bar conversation menu has useful actions and closes on outside click / Escape.
  const moreButton = $('#chatMore');
  if (moreButton) {
    const menu=document.createElement('div');menu.className='gjk-popover chat-popover hidden';menu.id='chatPopover';
    menu.innerHTML='<button type="button" data-chat-command="rename">✎ <span>Rename conversation</span></button><button type="button" data-chat-command="pin">⌖ <span>Pin / unpin conversation</span></button><button type="button" data-chat-command="export">⇩ <span>Export this conversation</span></button><button type="button" data-chat-command="share">↗ <span>Share conversation</span></button><div class="popover-divider"></div><button type="button" data-chat-command="new">＋ <span>Start a new chat</span></button>';
    moreButton.insertAdjacentElement('afterend',menu);
    moreButton.setAttribute('aria-haspopup','true'); moreButton.setAttribute('aria-expanded','false');
    moreButton.addEventListener('click',e=>{e.preventDefault();e.stopImmediatePropagation();menu.classList.toggle('hidden');moreButton.setAttribute('aria-expanded',String(!menu.classList.contains('hidden')));},true);
    menu.addEventListener('click',async e=>{
      const item=e.target.closest('[data-chat-command]'); if(!item)return;
      const action=item.dataset.chatCommand; menu.classList.add('hidden');moreButton.setAttribute('aria-expanded','false');
      if(action==='new'){ $('#newChat')?.click(); return; }
      if(action==='export'){ $('#exportChat')?.click(); return; }
      if(action==='share'){ $('#shareTop')?.click(); return; }
      const active=$('.history-item.selected .history-title')?.textContent || $('.history-item.selected')?.textContent?.trim() || 'New chat';
      if(action==='rename'){const value=prompt('Rename this conversation',active);if(value?.trim()){const chatMenu=$('#contextMenu [data-action="rename"]');if(chatMenu)chatMenu.click();else toast('Use the chat history menu to rename this chat.');}}
      if(action==='pin'){const pin=$('#contextMenu [data-action="pin"]');if(pin)pin.click();else toast('Use the chat history menu to pin this chat.');}
    });
    document.addEventListener('click',e=>{if(!e.target.closest('#chatMore')&&!e.target.closest('#chatPopover')){menu.classList.add('hidden');moreButton.setAttribute('aria-expanded','false');}});
  }

  // Route the top-bar export control to the same verified backup workflow as Settings.
  $('#exportChat')?.addEventListener('click',event=>{
    event.preventDefault();event.stopImmediatePropagation();
    const backupButton=$('#exportChats');
    if(backupButton)backupButton.click();else toast('Backup controls are not ready yet.');
  },true);

  // Share the current visible conversation through native share or clipboard.
  $('#shareTop')?.addEventListener('click',async e=>{
    e.preventDefault();e.stopImmediatePropagation();
    const rows=[...document.querySelectorAll('#messages .message')];
    if(!rows.length){toast('There is no conversation to share yet.');return;}
    const content=rows.map(row=>(row.classList.contains('user')?'You':'Chta GJK')+': '+(row.querySelector('.bubble')?.innerText||'')).join('\n\n');
    try {
      if(navigator.share) await navigator.share({title:'Chta GJK conversation',text:content});
      else if(navigator.clipboard?.writeText){await navigator.clipboard.writeText(content);toast('Conversation copied. You can paste it anywhere.');}
      else toast('Sharing is not supported in this browser.');
    } catch(error) { if(error?.name!=='AbortError')toast('Could not share this conversation.'); }
  },true);

  // Full settings content, with persistent, honestly-labelled local preferences.
  const settings=$('#settingsContent');
  const tabTitles={general:['General','Control the everyday chat experience.'],appearance:['Appearance','Make the workspace comfortable to use.'],personalization:['Personalization','Set preferences for this browser preview.'],data:['Data controls','Manage conversations stored on this device.'],apps:['Connected apps','External app connections are not available yet.'],projects:['Projects','Project workspaces are a planned feature.'],gpts:['My assistants','Custom assistants are a planned feature.'],saved:['Saved items','Save and organize useful material as this feature is built.'],about:['About Chta GJK','An independent chat interface prototype.']};
  function settingRow(label,control,help=''){return '<label class="gjk-setting-row"><span><b>'+label+'</b>'+(help?'<small>'+help+'</small>':'')+'</span>'+control+'</label>';}
  function renderSettings(tab='general') {
    if(!settings)return;
    const [title,desc]=tabTitles[tab]||tabTitles.general;
    document.querySelectorAll('.settings-nav button').forEach(b=>b.classList.toggle('selected',b.dataset.tab===tab));
    let body='';
    if(tab==='general'){
      body=settingRow('Language','<select id="gjkLanguage"><option>Auto-detect</option><option>English</option><option>हिन्दी</option></select>','Interface preference for future connected responses.')+
      settingRow('Response style','<select id="gjkStyle"><option>Balanced</option><option>Concise</option><option>Detailed</option></select>','Preference is saved locally; it does not change the demo reply.')+
      settingRow('Enter key','<select id="gjkEnter"><option value="on">Enter sends · Shift + Enter adds a line</option><option value="off">Enter adds a line</option></select>');
    } else if(tab==='appearance'){
      body=settingRow('Theme','<select id="themeSelect"><option>System</option><option>Dark</option><option>Light</option></select>','System follows your device appearance.')+
      settingRow('Accent colour','<select id="gjkAccent"><option>Violet / Cyan</option><option>Blue</option><option>Emerald</option></select>','More accent themes will be added later.');
    } else if(tab==='personalization'){
      body=settingRow('Preferred language','<select id="gjkLanguage"><option>Auto-detect</option><option>English</option><option>हिन्दी</option></select>')+
      settingRow('Response style','<select id="gjkStyle"><option>Balanced</option><option>Concise</option><option>Detailed</option></select>')+
      '<div class="gjk-info-card">These preferences are saved only in this browser. They will guide future connected assistant responses when backend support is added.</div>';
    } else if(tab==='data'){
      body='<div class="gjk-info-card"><b>Local storage</b><p>Your chat history and profile are stored in this browser. They are not synced to an account.</p></div>'+
      '<div class="gjk-settings-actions"><button type="button" id="gjkBackup">Download chat backup</button><button type="button" id="gjkRestore">Restore chat backup</button></div>'+
      '<button type="button" class="gjk-danger" id="gjkClear">Clear all local conversations</button><small class="gjk-help">This cannot be undone. Download a backup first if you want to keep your chats.</small>';
    } else if(tab==='apps'){
      body='<div class="gjk-feature-card"><span>⌘</span><div><b>App connections</b><p>Google Drive and GitHub sign-in are not connected. We will add secure authorization before enabling these controls.</p></div><em>Coming later</em></div>';
    } else if(tab==='about'){
      body='<div class="gjk-info-card"><b>Version 1.8 · Interface controls</b><p>Responsive chat UI with browser-local preferences and conversation tools.</p><p>AI responses, cloud accounts, file processing and app integrations are not connected yet.</p></div>';
    } else {
      body='<div class="gjk-info-card"><b>Workspace preview</b><p>This section is being built. Its buttons will become active as the feature is implemented—no fake connection or save action is shown.</p></div>';
    }
    settings.innerHTML='<h3>'+title+'</h3><p>'+desc+'</p>'+body;
    const set=(id,value)=>{const el=$('#'+id,settings);if(el)el.value=value;};
    set('gjkLanguage',prefs.language);set('gjkStyle',prefs.style);set('gjkAccent',prefs.accent);set('gjkEnter',prefs.enterToSend?'on':'off');set('themeSelect',theme());
    $('#themeSelect',settings)?.addEventListener('change',e=>{applyTheme(e.target.value);toast('Appearance preference saved');});
    ['gjkLanguage','gjkStyle','gjkAccent','gjkEnter'].forEach(id=>$('#'+id,settings)?.addEventListener('change',e=>{
      const key={gjkLanguage:'language',gjkStyle:'style',gjkAccent:'accent',gjkEnter:'enterToSend'}[id];
      prefs[key]=id==='gjkEnter'?e.target.value==='on':e.target.value;
      if(id==='gjkAccent') applyAccent(prefs.accent);
      try{localStorage.setItem(PREF_KEY,JSON.stringify(prefs));toast(id==='gjkAccent'?'Accent colour applied and saved':'Preference saved on this device');}catch(_){toast('Could not save this preference');}
    }));
    $('#gjkBackup',settings)?.addEventListener('click',()=>$('#exportChats')?.click());
    $('#gjkRestore',settings)?.addEventListener('click',()=>$('#importChats')?.click());
    $('#gjkClear',settings)?.addEventListener('click',()=>{
      if(!confirm('Delete every conversation saved in this browser? This cannot be undone.'))return;
      if(window.ChtaGJKHistory?.clearAll()){toast('Local conversations cleared');}else toast('Chat history is not ready yet.');
    });
  }
  document.querySelectorAll('.settings-nav button').forEach(button=>button.addEventListener('click',e=>{
    e.preventDefault();e.stopImmediatePropagation();renderSettings(button.dataset.tab);
  },true));
  document.querySelectorAll('[data-panel]').forEach(button=>button.addEventListener('click',e=>{
    e.preventDefault();e.stopImmediatePropagation();
    const panel=button.dataset.panel;
    $('#settingsModal')?.classList.remove('hidden');$('#overlay')?.classList.remove('hidden');
    renderSettings(panel==='explore'?'gpts':panel==='library'?'saved':panel);
  },true));
  // The Settings button may be opened from several locations; initialize a useful tab.
  $('#settingsOpen')?.addEventListener('click',()=>renderSettings('general'),true);
  // Ensure Settings theme selector stays synchronized if opened after a top-bar toggle.
  $('#settingsModal')?.addEventListener('click',e=>{if(e.target.closest('.settings-nav button'))return;});
  // Enter-to-send preference is applied without changing Shift+Enter behavior.
  $('#promptInput')?.addEventListener('keydown',e=>{
    if(e.key==='Enter'&&!e.shiftKey&&!prefs.enterToSend){e.stopImmediatePropagation();}
  },true);
  document.addEventListener('keydown',e=>{
    if(e.key==='Escape'){ $('#modelPopover')?.classList.add('hidden');$('#chatPopover')?.classList.add('hidden');}
  });
  document.querySelectorAll('.suggestion').forEach(button=>button.setAttribute('aria-label',button.innerText.replace(/\s+/g,' ').trim()));
  renderSettings('general');
})();
