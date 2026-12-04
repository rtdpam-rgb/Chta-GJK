import { buildChatRequestHistory } from './chat-actions-utils.mjs';
const $=s=>document.querySelector(s),input=$('#promptInput'),messages=$('#messages'),welcome=$('#welcome'),sidebar=$('#sidebar'),overlay=$('#overlay');
function toast(t){const el=$('#toast');el.textContent=t;el.classList.remove('hidden');setTimeout(()=>el.classList.add('hidden'),2300)}
function newChat(){editingMessageRow=null;regeneratePending=false;regenerateTargetRow=null;messages.innerHTML='';welcome.classList.remove('hidden');input.value='';window.ChtaGJKAttachments?.clear();input.focus();updateSendButtonState();document.querySelectorAll('.history-item').forEach(x=>x.classList.remove('selected'))}
$('#newChat').addEventListener('click',newChat);
$('#attachToggle').addEventListener('click',e=>{e.stopPropagation();$('#attachMenu').classList.toggle('hidden')});
document.addEventListener('click',e=>{if(!e.target.closest('#attachMenu')&&!e.target.closest('#attachToggle'))$('#attachMenu').classList.add('hidden')});
$('#attachMenu').querySelectorAll('[data-file]').forEach(b=>b.addEventListener('click',()=>{$('#fileInput').accept=b.dataset.file;$('#fileInput').click();$('#attachMenu').classList.add('hidden')}));

$('#openSidebar').addEventListener('click',()=>{sidebar.classList.add('open');overlay.classList.remove('hidden')});
function closeSidebar(){sidebar.classList.remove('open');if(document.querySelectorAll('.modal:not(.hidden),.search-modal:not(.hidden)').length===0)overlay.classList.add('hidden')}
$('#closeSidebar').addEventListener('click',closeSidebar);overlay.addEventListener('click',()=>{closeSidebar();closeModals()});
function openModal(id){closeModals();$('#'+id).classList.remove('hidden');overlay.classList.remove('hidden')}
function closeModals(){document.querySelectorAll('.modal,.search-modal').forEach(x=>x.classList.add('hidden'));if(!sidebar.classList.contains('open'))overlay.classList.add('hidden')}
document.querySelectorAll('.modal-close').forEach(b=>b.addEventListener('click',closeModals));
$('#settingsOpen').addEventListener('click',()=>openModal('settingsModal'));$('#profileOpen').addEventListener('click',()=>openModal('profileModal'));$('#voiceOpen').addEventListener('click',()=>openModal('voiceModal'));$('#endVoice').addEventListener('click',closeModals);
$('#searchOpen').addEventListener('click',()=>{openModal('searchModal');$('#searchInput').value='';renderSearchResults();$('#searchInput').focus()});
const searchInput=$('#searchInput'),searchResults=$('#searchResults'),searchModal=$('#searchModal');
searchModal?.setAttribute('role','dialog');searchModal?.setAttribute('aria-modal','true');searchModal?.setAttribute('aria-label','Search conversations');
searchInput?.setAttribute('aria-label','Search conversations, messages and tags');
searchInput?.setAttribute('aria-controls','searchResults');
searchInput?.setAttribute('aria-keyshortcuts','ArrowDown');
searchResults?.setAttribute('role','list');
searchResults?.setAttribute('aria-label','Matching conversations');
searchResults?.setAttribute('aria-live','polite');
function searchResultButtons(){return [...(searchResults?.querySelectorAll('.search-result[data-chat-id]')||[])];}
function focusSearchResult(index){
 const buttons=searchResultButtons();
 if(!buttons.length)return false;
 const target=buttons[Math.max(0,Math.min(index,buttons.length-1))];
 target.focus();
 target.scrollIntoView?.({block:'nearest'});
 return true;
}
function renderSearchResults(){
 if(!searchInput||!searchResults)return;
 const q=searchInput.value.trim();
 if(!q){searchResults.innerHTML='<div class="search-empty">Start typing to search your conversations.</div>';return;}
 const results=window.ChtaGJKHistory?.search(q)||[];
 if(!results.length){searchResults.innerHTML='<div class="search-empty">No matching conversations found.</div>';return;}
 searchResults.innerHTML='';
 results.slice(0,30).forEach(result=>{
  const button=document.createElement('button');button.type='button';button.className='search-result';button.dataset.chatId=result.id;button.dataset.messageIndex=String(result.matchedMessageIndex ?? -1);button.setAttribute('role','listitem');
  const title=document.createElement('strong');title.textContent=result.title;
  const snippet=document.createElement('span');snippet.className='search-snippet';snippet.textContent=result.snippet;
  const meta=document.createElement('small');meta.textContent=[result.matchCount?result.matchCount+' matching message'+(result.matchCount===1?'':'s'):'Title or tag match',result.matchedRole==='assistant'?'Assistant reply':result.matchedRole==='user'?'Your message':result.matchedRole==='tag'?'Tag':'Title',result.pinned?'Pinned':'',result.archived?'Archived':''].filter(Boolean).join(' · ');
  button.append(title,snippet,meta);searchResults.append(button);
 });
}
searchInput?.addEventListener('input',renderSearchResults);
searchResults?.addEventListener('click',event=>{
 const result=event.target.closest('.search-result[data-chat-id]');if(!result)return;
 if(window.ChtaGJKHistory?.selectChat(result.dataset.chatId,Number(result.dataset.messageIndex))){closeModals();searchInput.value='';renderSearchResults();closeSidebar();}
});
searchInput?.addEventListener('keydown',event=>{
 if(event.key==='ArrowDown'&&focusSearchResult(0)){event.preventDefault();}
});
searchResults?.addEventListener('keydown',event=>{
 if(!['ArrowDown','ArrowUp','Home','End'].includes(event.key))return;
 const buttons=searchResultButtons(),current=buttons.indexOf(document.activeElement);
 if(!buttons.length)return;
 event.preventDefault();
 if(event.key==='Home')focusSearchResult(0);
 else if(event.key==='End')focusSearchResult(buttons.length-1);
 else if(event.key==='ArrowDown')focusSearchResult(current<0?0:Math.min(current+1,buttons.length-1));
 else if(current<=0)searchInput?.focus();
 else focusSearchResult(current-1);
});
document.addEventListener('keydown',e=>{if(e.key==='Escape')closeModals();if((e.metaKey||e.ctrlKey)&&!e.altKey&&e.key.toLowerCase()==='k'){e.preventDefault();openModal('searchModal');$('#searchInput').value='';renderSearchResults();$('#searchInput').focus()}});
function renderAssistantContent(container,source){
 container.replaceChildren();
 const addInline=(parent,value)=>{
  const pattern=/(\x60[^\x60]+?\x60|\*\*[^*]+?\*\*|\*[^*]+?\*|\[[^\]]+\]\(https?:\/\/[^\s)]+\))/g;
  let last=0,match;
  while((match=pattern.exec(value))){
   if(match.index>last)parent.append(document.createTextNode(value.slice(last,match.index)));
   const token=match[0];let node;
   if(token.startsWith('\x60')){node=document.createElement('code');node.textContent=token.slice(1,-1);}
   else if(token.startsWith('**')){node=document.createElement('strong');node.textContent=token.slice(2,-2);}
   else if(token.startsWith('*')){node=document.createElement('em');node.textContent=token.slice(1,-1);}
   else{node=document.createElement('a');node.textContent=token.slice(1,token.indexOf(']'));node.href=token.slice(token.indexOf('](')+2,-1);node.target='_blank';node.rel='noopener noreferrer';}
   parent.append(node);last=pattern.lastIndex;
  }
  if(last<value.length)parent.append(document.createTextNode(value.slice(last)));
 };
 const lines=String(source||'').replace(/\r\n?/g,'\n').split('\n');let paragraph=[],list=null;
 const flushParagraph=()=>{if(!paragraph.length)return;const p=document.createElement('p');addInline(p,paragraph.join(' '));container.append(p);paragraph=[];};
 const flushList=()=>{if(!list)return;container.append(list);list=null;};
 for(let i=0;i<lines.length;i++){
  const line=lines[i],fence=line.match(/^\s*\x60\x60\x60([^\x60]*)$/);
  if(fence){flushParagraph();flushList();const codeLines=[];i++;while(i<lines.length&&!/^\s*\x60\x60\x60\s*$/.test(lines[i]))codeLines.push(lines[i++]);const wrap=document.createElement('div');wrap.className='code-block';const head=document.createElement('div');head.className='code-block-head';const lang=document.createElement('span');lang.textContent=(fence[1]||'code').trim()||'code';const copy=document.createElement('button');copy.type='button';copy.className='code-copy';copy.textContent='Copy code';copy.addEventListener('click',async()=>{try{await navigator.clipboard.writeText(codeLines.join('\n'));copy.textContent='Copied';setTimeout(()=>copy.textContent='Copy code',1400);}catch{toast('Could not copy code');}});head.append(lang,copy);const pre=document.createElement('pre'),code=document.createElement('code');code.textContent=codeLines.join('\n');pre.append(code);wrap.append(head,pre);container.append(wrap);continue;}
  if(!line.trim()){flushParagraph();flushList();continue;}
  const heading=line.match(/^#{1,3}\s+(.+)$/);if(heading){flushParagraph();flushList();const h=document.createElement('h'+Math.min(line.match(/^#+/)[0].length+1,4));addInline(h,heading[1]);container.append(h);continue;}
  const item=line.match(/^\s*[-*+]\s+(.+)$/),numbered=line.match(/^\s*\d+[.)]\s+(.+)$/);
  if(item||numbered){flushParagraph();const tag=numbered?'ol':'ul';if(!list||list.tagName.toLowerCase()!==tag){flushList();list=document.createElement(tag);}const li=document.createElement('li');addInline(li,(item||numbered)[1]);list.append(li);continue;}
  flushList();paragraph.push(line.trim());
 }
 flushParagraph();flushList();
}
function addMessage(text,who){const row=document.createElement('div');row.className='message '+who;if(who==='assistant'){const mark=document.createElement('div');mark.className='assistant-mark';mark.innerHTML='<img src="assets/brand-mark.svg" alt="Chta GJK">';row.append(mark)}const bubble=document.createElement('div');bubble.className='bubble';bubble.textContent=text;row.append(bubble);const actions=document.createElement('div');actions.className='message-actions';if(who==='user'){actions.innerHTML='<button type="button" data-message-action="edit" title="Edit message">Edit</button><button type="button" data-message-action="copy" title="Copy message">Copy</button><button type="button" data-message-action="delete" title="Delete message">Delete</button><button type="button" data-message-action="bulk-select" aria-pressed="false">Select</button>';}else{actions.innerHTML='<button type="button" data-message-action="copy" title="Copy response">Copy</button><button type="button" data-message-action="save" title="Save response to Library">☆ Save</button><button type="button" data-message-action="bookmark" title="Bookmark response" aria-pressed="false">☆ Bookmark</button><button type="button" data-message-action="helpful" title="Helpful">♡</button><button type="button" data-message-action="not-helpful" title="Not helpful">♧</button><button type="button" data-message-action="regenerate" title="Regenerate response">↻ Regenerate</button><button type="button" data-message-action="share" title="Share response">Share</button><button type="button" data-message-action="delete" title="Delete response">Delete</button><button type="button" data-message-action="bulk-select" aria-pressed="false">Select</button>';}row.append(actions);if(who==='assistant'){const bookmark=actions.querySelector('[data-message-action="bookmark"]');const storedText=String(text||'').trim().slice(0,6000);try{const saved=JSON.parse(localStorage.getItem('chta-gjk-library-v1')||'[]');if(Array.isArray(saved)&&saved.some(item=>item&&item.category==='Bookmarks'&&item.body===storedText)){bookmark.classList.add('active');bookmark.textContent='★ Bookmarked';bookmark.setAttribute('aria-pressed','true');}}catch{}}messages.append(row);$('#chatArea').scrollTo({top:$('#chatArea').scrollHeight,behavior:'smooth'});return row}
let sendingMessage=false;
let activeChatRequest=null;
let regeneratePending=false;
let editingMessageRow=null;
let regenerateTargetRow=null;
async function send(){
 if(sendingMessage)return;
 sendingMessage=true;
 activeChatRequest=new AbortController();
 $('#sendBtn').disabled=false;
 $('#sendBtn').classList.add('is-sending','is-stop');
 $('#sendBtn').textContent='■';
 $('#sendBtn').setAttribute('aria-label','Stop generating');
 $('#sendBtn').setAttribute('title','Stop generating');
 input.setAttribute('aria-busy','true');
 let loadingRow=null;
 let streamedReply='';
 let submittedText='';
 const editTarget=editingMessageRow?.isConnected?editingMessageRow:null;
 const regenerateTarget=regenerateTargetRow?.isConnected?regenerateTargetRow:null;
 try{
  const regenerate=regeneratePending;
  regeneratePending=false;
  let text=input.value.trim();
  const attachmentApi=window.ChtaGJKAttachments;
  if(attachmentApi?.hasFiles()){
   const context=await attachmentApi.readContext();
   if(context)text=[text,context].filter(Boolean).join('\n\n');
   attachedImages=attachmentApi.readImages ? await attachmentApi.readImages() : [];
  }
  if(!text&&!attachmentApi?.hasFiles()&&!regenerate)return;
  if(!regenerate){
   welcome.classList.add('hidden');
   submittedText=text || (attachmentApi?.hasFiles() ? 'Please analyze the attached image(s).' : '');
   if(!editTarget)addMessage(submittedText,'user');
   input.value='';input.style.height='auto';attachmentApi?.clear();
  }
  const conversationRows=[...messages.querySelectorAll('.message')].filter(row=>row.dataset.contextExclude!=='true');
  const editIndex=editTarget?conversationRows.indexOf(editTarget):-1;
  const regenerateIndex=regenerateTarget?conversationRows.indexOf(regenerateTarget):-1;
  const history=buildChatRequestHistory(
   conversationRows.map(row=>({role:row.classList.contains('user')?'user':'assistant',content:row.querySelector('.bubble')?.textContent||''})),
   {editIndex,regenerateIndex,editedText:submittedText,limit:20}
  );

  loadingRow=addMessage('','assistant');
  const loadingBubble=loadingRow?.querySelector('.bubble');
  loadingRow?.classList.add('assistant-thinking');
  if(loadingBubble){
   loadingBubble.setAttribute('aria-label','Chta GJK is generating a response');
   loadingBubble.innerHTML='<span class="typing-indicator" role="status" aria-label="Chta GJK is thinking"><i></i><i></i><i></i></span><span class="thinking-label">Thinking</span>';
  }
  let preferences={language:'Auto',style:'Balanced'};
  try{
   const saved=JSON.parse(localStorage.getItem('chta-gjk-local-profile-v1')||'{}');
   if(['Auto','English','हिन्दी'].includes(saved.language))preferences.language=saved.language;
   if(['Balanced','Concise','Detailed'].includes(saved.style))preferences.style=saved.style;
   const assistant=JSON.parse(localStorage.getItem('chta-gjk-active-assistant-v1')||'null');
   if(assistant&&typeof assistant.instructions==='string')preferences.assistantInstructions=assistant.instructions.slice(0,2000);
  }catch{}
  const apiBase=(localStorage.getItem('chta-gjk-api-base-v1')||'').replace(/\/+$/,'');
  const response=await fetch(apiBase+'/api/chat/stream',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({messages:history,preferences,images:attachedImages}),signal:activeChatRequest.signal});
  if(!response.ok){const result=await response.json().catch(()=>({}));throw new Error(result.error||'The AI request could not be completed.');}
  if(!response.body)throw new Error('This browser cannot display a streamed AI response.');
  const reader=response.body.getReader(),decoder=new TextDecoder();let buffer='';
   if(loadingBubble){loadingRow.classList.remove('assistant-thinking');loadingBubble.removeAttribute('aria-label');loadingBubble.textContent='';}
  const applyStreamEvent=eventText=>{
   const dataLine=eventText.split(/\r?\n/).find(line=>line.startsWith('data:'));
   if(!dataLine)return;
   let event;try{event=JSON.parse(dataLine.slice(5).trim())}catch{return;}
   if(event.error)throw new Error(event.error);
   if(typeof event.delta==='string'){streamedReply+=event.delta;if(loadingBubble){loadingBubble.textContent=streamedReply;$('#chatArea').scrollTo({top:$('#chatArea').scrollHeight,behavior:'auto'});}}
  };
  while(true){
   const {value,done}=await reader.read();if(done)break;
   buffer+=decoder.decode(value,{stream:true});
   const events=buffer.split(/\r?\n\r?\n/);buffer=events.pop()||'';
   for(const eventText of events)applyStreamEvent(eventText);
  }
  buffer+=decoder.decode();
  if(buffer.trim())applyStreamEvent(buffer);
  if(!streamedReply.trim())throw new Error('The AI provider returned an empty response.');
  if(editTarget&&editTarget.isConnected){
   let next=editTarget.nextElementSibling;
   while(next&&next!==loadingRow){const remove=next;next=next.nextElementSibling;remove.remove();}
   const editedBubble=editTarget.querySelector('.bubble');if(editedBubble)editedBubble.textContent=submittedText;
   editingMessageRow=null;
  }else if(regenerateTarget&&regenerateTarget.isConnected){
   let next=regenerateTarget;
   while(next&&next!==loadingRow){const remove=next;next=next.nextElementSibling;remove.remove();}
  }
  regenerateTargetRow=null;
  if(loadingBubble)renderAssistantContent(loadingBubble,streamedReply);
 }catch(error){
  if(editTarget&&editTarget.isConnected){input.value=submittedText;input.style.height='auto';input.style.height=Math.min(input.scrollHeight,180)+'px';updateSendButtonState();}
  if(loadingRow){
   const loadingBubble=loadingRow.querySelector('.bubble');
    if(loadingBubble){loadingRow.classList.remove('assistant-thinking');loadingBubble.removeAttribute('aria-label');if(error.name==='AbortError'&&streamedReply.trim()){renderAssistantContent(loadingBubble,streamedReply);const note=document.createElement('p');note.className='generation-status-note';note.textContent='Generation stopped';loadingBubble.append(note);}else{loadingBubble.textContent=error.name==='AbortError'?'Generation stopped.':'Unable to get an AI response: '+(error.message||'Please try again.');loadingRow.dataset.contextExclude='true';}}
  }else{
   toast(error.message||'Could not read the selected files');
  }
 }finally{
  sendingMessage=false;activeChatRequest=null;regenerateTargetRow=null;$('#sendBtn').classList.remove('is-sending','is-stop');$('#sendBtn').textContent='↑';input.removeAttribute('aria-busy');updateSendButtonState();input.focus();
 }
}
function getMessagePlainText(bubble){
 if(!bubble)return '';
 const copy=bubble.cloneNode(true);
 copy.querySelectorAll('button,.code-block-head,.code-head').forEach(node=>node.remove());
 return (copy.innerText||copy.textContent||'').replace(/\n{3,}/g,'\n\n').trim();
}
function updateSendButtonState(){
 const button=$('#sendBtn');
 if(!button)return;
 const hasContent=Boolean(input.value.trim())||Boolean(window.ChtaGJKAttachments?.hasFiles());
 button.disabled=!sendingMessage&&!hasContent;
 button.classList.toggle('is-ready',!sendingMessage&&hasContent);
 button.setAttribute('aria-label',sendingMessage?'Stop generating':hasContent?'Send message':'Write a message to send');
 button.title=sendingMessage?'Stop generating':hasContent?'Send message':'Write a message to send';
}
$('#sendBtn').addEventListener('click',()=>{if(sendingMessage){activeChatRequest?.abort();return;}send()});
input.addEventListener('input',updateSendButtonState);
window.addEventListener('chta:attachment-removed',updateSendButtonState);
window.addEventListener('chta:attachments-cleared',updateSendButtonState);
window.addEventListener('chta:attachment-added',updateSendButtonState);
updateSendButtonState();
messages.addEventListener('click',async event=>{
 const button=event.target.closest('[data-message-action]');
 if(!button)return;
 if(sendingMessage){event.stopImmediatePropagation();return;}
 const action=button.dataset.messageAction;
 // These actions are fully handled here; prevent the legacy listener below from running them twice.
 if(['copy','save','delete','edit','regenerate'].includes(action))event.stopImmediatePropagation();
 const row=button.closest('.message');
 if(!row)return;
 const bubble=row.querySelector('.bubble');
 if(action==='copy'){
  const value=getMessagePlainText(bubble);
  try{await navigator.clipboard.writeText(value);toast('Message copied');}
  catch{toast('Could not copy this message');}
  return;
 }
 if(action==='save'&&row.classList.contains('assistant')){
  const body=getMessagePlainText(bubble);
  if(!body){toast('There is no response to save');return;}
  const key='chta-gjk-library-v1';
  let items=[];
  try{const stored=JSON.parse(localStorage.getItem(key)||'[]');if(Array.isArray(stored))items=stored;}catch{}
  const title=(document.querySelector('.history-item.selected .history-title')?.textContent||'Saved answer').trim().slice(0,80);
  if(items.some(item=>item&&item.body===body&&item.title===title)){button.textContent='✓ Saved';toast('This answer is already in your Library');return;}
  items.push({id:globalThis.crypto?.randomUUID?.()||'note-'+Date.now(),title,body,category:'Saved answers',createdAt:new Date().toISOString()});
  try{localStorage.setItem(key,JSON.stringify(items));button.textContent='✓ Saved';button.setAttribute('aria-pressed','true');toast('Answer saved to your Library');}
  catch{toast('Could not save: browser storage is full');}
  return;
 }
 if(action==='delete'){
  window.ChtaGJKTrash?.save(row);
  row.remove();
  toast('Message deleted');
  return;
 }
 if(action==='edit'&&row.classList.contains('user')){
  window.ChtaGJKVersions?.save(row);
  const value=getMessagePlainText(bubble);
  editingMessageRow=row;
  input.value=value;
  input.style.height='auto';
  input.style.height=Math.min(input.scrollHeight,150)+'px';
  input.focus();
  updateSendButtonState();
  toast('Edit your message, then send it again');
  return;
 }
 if(action==='regenerate'&&row.classList.contains('assistant')){
  regenerateTargetRow=row;
  regeneratePending=true;
  send();
 }
});
input.addEventListener('keydown',e=>{if(e.key==='Enter'&&!e.shiftKey){e.preventDefault();if(!$('#sendBtn').disabled)send()}});input.addEventListener('input',()=>{input.style.height='auto';input.style.height=Math.min(input.scrollHeight,180)+'px';updateSendButtonState()});
document.querySelectorAll('.suggestion').forEach(c=>c.addEventListener('click',()=>{input.value=c.dataset.prompt;input.dispatchEvent(new Event('input',{bubbles:true}));input.focus()}));
document.querySelectorAll('.history-item').forEach(item=>item.addEventListener('click',()=>{
  const chatId=item.dataset.chatId;
  if(chatId&&window.ChtaGJKHistory?.selectChat){
   const loaded=window.ChtaGJKHistory.selectChat(chatId);
   if(loaded){document.querySelectorAll('.history-item').forEach(x=>x.classList.remove('selected'));item.classList.add('selected');closeSidebar();return;}
  }
  document.querySelectorAll('.history-item').forEach(x=>x.classList.remove('selected'));item.classList.add('selected');closeSidebar();
  toast(chatId?'This conversation could not be loaded':'This is a preview item; saved conversation content is not available.');
 }));
document.querySelectorAll('[data-panel]').forEach(b=>b.addEventListener('click',()=>{openModal('settingsModal');selectTab(b.dataset.panel==='apps'?'apps':'general')}));
function applyTheme(theme){const light=theme==='Light'||(theme==='System'&&window.matchMedia&&window.matchMedia('(prefers-color-scheme: light)').matches);document.body.classList.toggle('light',light)}
window.matchMedia?.('(prefers-color-scheme: light)').addEventListener?.('change',()=>{if((localStorage.getItem('chta-gjk-theme-v1')||'System')==='System')applyTheme('System')});
applyTheme(localStorage.getItem('chta-gjk-theme-v1')||'System');
const tabContent={connection:['Connection','Connect this app to your separately hosted Chta GJK AI server.'],general:['General','Choose how Chta GJK feels when you use it.'],appearance:['Appearance','Choose your preferred theme and visual style.'],personalization:['Personalization','Set your preferred language and assistant style.'],data:['Data controls','Manage chat history and data preferences.'],apps:['Connected apps','Connect supported services when integrations are available.'],about:['About Chta GJK','A thoughtfully designed AI chat experience.']};
function selectTab(tab){const d=tabContent[tab]||tabContent.general;document.querySelectorAll('.settings-nav button').forEach(b=>b.classList.toggle('selected',b.dataset.tab===tab));const c=$('#settingsContent');c.innerHTML='<h3>'+d[0]+'</h3><p>'+d[1]+'</p>';if(tab==='appearance')c.innerHTML+='<label class="setting-row">Theme <select id="themeSelect"><option>Dark</option><option>Light</option><option>System</option></select></label><label class="setting-row">Accent colour <select><option>Violet / Cyan</option><option>Blue</option><option>Emerald</option></select></label>';else if(tab==='general'||tab==='personalization'){
 c.innerHTML+='<label class="setting-row">Language <select id="settingsLanguageSelect"><option value="Auto">Auto-detect</option><option value="English">English</option><option value="हिन्दी">हिन्दी</option></select></label><label class="setting-row">Response style <select id="settingsStyleSelect"><option value="Balanced">Balanced</option><option value="Concise">Concise</option><option value="Detailed">Detailed</option></select></label>';
 let profile={name:'Jay Shree Ram',language:'Auto',style:'Balanced'};
 try{profile={...profile,...JSON.parse(localStorage.getItem('chta-gjk-local-profile-v1')||'{}')}}catch{}
 const language=$('#settingsLanguageSelect'),style=$('#settingsStyleSelect');
 language.value=['Auto','English','हिन्दी'].includes(profile.language)?profile.language:'Auto';
 style.value=['Balanced','Concise','Detailed'].includes(profile.style)?profile.style:'Balanced';
 const savePreferences=()=>{
  const current={...profile,language:language.value,style:style.value};
  try{localStorage.setItem('chta-gjk-local-profile-v1',JSON.stringify(current));profile=current;window.dispatchEvent(new CustomEvent('chta-profile-updated',{detail:current}));toast('AI response preferences saved on this device')}
  catch{toast('Could not save preferences in this browser')}
 };
 language.addEventListener('change',savePreferences);style.addEventListener('change',savePreferences);
 }else if(tab==='connection'){
 c.innerHTML+='<label class="setting-row">API server URL <input id="apiServerUrl" type="url" inputmode="url" placeholder="https://your-server.example" autocomplete="url"></label><p class="data-description">Leave blank to use the current website server. For an Android APK, enter your deployed HTTPS backend URL. Never put an AI provider key here.</p><div class="connection-actions"><button type="button" class="tiny-btn" id="saveApiServer">Save server</button><button type="button" class="tiny-btn" id="testApiServer">Test connection</button></div><p class="data-description" id="apiConnectionStatus" role="status">Connection not tested yet.</p>';
 const endpoint=$('#apiServerUrl');endpoint.value=localStorage.getItem('chta-gjk-api-base-v1')||'';
 const normalizeEndpoint=value=>{
  const trimmed=value.trim().replace(/\/+$/,'');if(!trimmed)return '';
  let parsed;try{parsed=new URL(trimmed)}catch{throw new Error('Enter a complete server URL, including https://')}
  if(!['https:','http:'].includes(parsed.protocol)||parsed.username||parsed.password||parsed.search||parsed.hash)throw new Error('Use a valid HTTPS server URL (HTTP is only allowed for localhost).');
  if(parsed.protocol==='http:'&&!['localhost','127.0.0.1'].includes(parsed.hostname))throw new Error('Use HTTPS for remote servers.');
  return parsed.origin+parsed.pathname.replace(/\/+$/,'');
 };
 $('#saveApiServer').addEventListener('click',()=>{
  try{const value=normalizeEndpoint(endpoint.value);if(value)localStorage.setItem('chta-gjk-api-base-v1',value);else localStorage.removeItem('chta-gjk-api-base-v1');endpoint.value=value;$('#apiConnectionStatus').textContent='Server address saved on this device.';toast('API server address saved')}
  catch(error){$('#apiConnectionStatus').textContent=error.message;toast(error.message)}
 });
 $('#testApiServer').addEventListener('click',async()=>{
  const status=$('#apiConnectionStatus');let base;
  try{base=normalizeEndpoint(endpoint.value)}catch(error){status.textContent=error.message;return}
  status.textContent='Checking server…';
  try{const response=await fetch(base+'/api/health');const result=await response.json().catch(()=>({}));if(!response.ok||result.ok!==true)throw new Error(result.error||'Server health check failed.');status.textContent=result.aiConfigured?'Server connected. AI provider is configured.':'Server connected, but AI_API_KEY is not configured on the server.'}
  catch(error){status.textContent='Could not reach the server. Check the URL, HTTPS and allowed app origins.'}
 });
 }else if(tab==='data')c.innerHTML+='<label class="setting-row">Chat history <span>Saved on this browser</span></label><p class="data-description">Your conversations stay in this browser unless you export a backup.</p><button type="button" class="danger-action" id="clearLocalChats">Clear all local chats</button><p class="data-description">This removes saved conversations from this browser. Export a backup first if you want to keep them.</p>';else if(tab==='apps')c.innerHTML+='<label class="setting-row">Google Drive <button class="tiny-btn" onclick="toast(\'Integration coming later\')">Connect</button></label><label class="setting-row">GitHub <button class="tiny-btn" onclick="toast(\'Integration coming later\')">Connect</button></label>';else if(tab==='about')c.innerHTML+='<p>Version 3.15.0 · Responsive interface & persistent navigation';const sel=$('#themeSelect');if(sel){sel.value=localStorage.getItem('chta-gjk-theme-v1')||'System';applyTheme(sel.value);sel.addEventListener('change',()=>{localStorage.setItem('chta-gjk-theme-v1',sel.value);applyTheme(sel.value)})}}
document.querySelectorAll('.settings-nav button').forEach(b=>b.addEventListener('click',()=>selectTab(b.dataset.tab)));
document.addEventListener('click',event=>{if(event.target.id!=='clearLocalChats')return;if(!window.ChtaGJKHistory?.clearAll){toast('Local history controls are unavailable');return;}if(window.confirm('Clear all conversations saved in this browser? This cannot be undone.')){window.ChtaGJKHistory.clearAll();toast('All local chats have been cleared');}});

$('#modelOpen').addEventListener('click',()=>toast('GJK Assistant · model connection pending'));$('#chatMore').addEventListener('click',()=>toast('Conversation menu preview'));selectTab('general');

const collapseSidebarButton=$('#collapseSidebar');
function setSidebarCollapsed(collapsed){
 sidebar.classList.toggle('collapsed',collapsed);
 collapseSidebarButton.setAttribute('aria-expanded',String(!collapsed));
 collapseSidebarButton.setAttribute('aria-label',collapsed?'Expand sidebar':'Collapse sidebar');
 collapseSidebarButton.title=collapsed?'Expand sidebar':'Collapse sidebar';
 try{localStorage.setItem('cgjk-sidebar-collapsed',collapsed?'1':'0')}catch{}
}
try{setSidebarCollapsed(localStorage.getItem('cgjk-sidebar-collapsed')==='1')}catch{setSidebarCollapsed(false)}
collapseSidebarButton.addEventListener('click',()=>setSidebarCollapsed(!sidebar.classList.contains('collapsed')));
document.addEventListener('keydown',event=>{
 if((event.ctrlKey||event.metaKey)&&event.key.toLowerCase()==='b'&&!event.altKey){
  const target=event.target;
  if(target instanceof HTMLElement&&(/^(INPUT|TEXTAREA|SELECT)$/.test(target.tagName)||target.isContentEditable))return;
  event.preventDefault();setSidebarCollapsed(!sidebar.classList.contains('collapsed'));
 }
});
$('#shareTop').addEventListener('click',async()=>{
 const rows=[...messages.querySelectorAll('.message')];
 if(!rows.length){toast('There are no messages to share yet');return;}
 const text=rows.map(row=>(row.classList.contains('user')?'You':'Chta GJK')+': '+(row.querySelector('.bubble')?.innerText||'')).join('\n\n').trim();
 const title=document.querySelector('.history-item.selected')?.textContent?.trim()||'Chta GJK conversation';
 const shareData={title,text};
 try{
  if(navigator.share&&(!navigator.canShare||navigator.canShare(shareData))){
   await navigator.share(shareData);
   toast('Conversation shared');
  }else if(navigator.clipboard?.writeText){
   await navigator.clipboard.writeText(text);
   toast('Conversation copied. You can paste it anywhere.');
  }else{
   const area=document.createElement('textarea');area.value=text;area.setAttribute('readonly','');area.style.position='fixed';area.style.opacity='0';document.body.append(area);area.select();
   const copied=document.execCommand('copy');area.remove();
   toast(copied?'Conversation copied. You can paste it anywhere.':'Sharing is unavailable in this browser.');
  }
 }catch(error){
  if(error?.name==='AbortError')return;
  toast('Could not share this conversation. Try Export instead.');
 }
});
$('#exportChat').addEventListener('click',()=>{const rows=[...messages.querySelectorAll('.message')];if(!rows.length){toast('There are no messages to export yet');return;}const lines=rows.map(row=>(row.classList.contains('user')?'You':'Chta GJK')+': '+(row.querySelector('.bubble')?.innerText||''));const blob=new Blob([lines.join('\\n\\n')],{type:'text/plain;charset=utf-8'});const url=URL.createObjectURL(blob);const link=document.createElement('a');link.href=url;link.download='chta-gjk-conversation.txt';document.body.append(link);link.click();link.remove();URL.revokeObjectURL(url);toast('Conversation exported as a text file')});
$('#chatMore').addEventListener('click',e=>{e.stopPropagation();$('#contextMenu').classList.toggle('hidden')});
document.addEventListener('click',e=>{if(!e.target.closest('#contextMenu')&&!e.target.closest('#chatMore'))$('#contextMenu').classList.add('hidden')});
$('#contextMenu').querySelectorAll('button').forEach(b=>b.addEventListener('click',()=>{toast(b.textContent.trim()+' · preview');$('#contextMenu').classList.add('hidden')}));
document.querySelectorAll('[data-panel]').forEach(b=>b.addEventListener('click',()=>{openModal('settingsModal');selectTab(b.dataset.panel==='apps'?'apps':b.dataset.panel==='projects'?'projects':b.dataset.panel==='gpts'?'gpts':b.dataset.panel==='saved'?'saved':'general')}));
tabContent.projects=['Projects','Organize related chats and files into focused workspaces.'];
tabContent.gpts=['My assistants','Discover and manage custom AI assistants.'];
tabContent.saved=['Saved items','Your bookmarked answers and useful conversations will appear here.'];

/* Conversation controls and local-only history interactions */
let activeConversation=null, pendingDelete=null;
const historyStore=[];
function makeHistoryItem(title){const btn=document.createElement('button');btn.className='history-item';btn.textContent=title;btn.addEventListener('click',()=>{activeConversation=title;document.querySelectorAll('.history-item').forEach(x=>x.classList.remove('selected'));btn.classList.add('selected');toast('Selected: '+title);closeSidebar()});const more=document.createElement('button');more.className='item-more';more.textContent='···';more.setAttribute('aria-label','Conversation options');more.addEventListener('click',e=>{e.stopPropagation();activeConversation=title;$('#contextMenu').classList.remove('hidden')});btn.append(more);return btn}
function addHistory(title){const list=$('#historyList');const first=list.querySelector('.history-item');if(first&&first.textContent.trim()===title)return;const item=makeHistoryItem(title);list.prepend(item);activeConversation=title;document.querySelectorAll('.history-item').forEach(x=>x.classList.remove('selected'));item.classList.add('selected')}
function activeHistoryButton(){return [...document.querySelectorAll('.history-item')].find(x=>x.classList.contains('selected'))}
function showConfirm(title,desc,action){$('#confirmTitle').textContent=title;$('#confirmText').textContent=desc;pendingDelete=action;$('#confirmModal').classList.remove('hidden')}
$('#confirmCancel').addEventListener('click',()=>$('#confirmModal').classList.add('hidden'));
$('#confirmOk').addEventListener('click',()=>{pendingDelete?.();pendingDelete=null;$('#confirmModal').classList.add('hidden')});
$('#contextMenu').querySelectorAll('[data-action]').forEach(b=>b.addEventListener('click',()=>{
 const action=b.dataset.action, item=activeHistoryButton();$('#contextMenu').classList.add('hidden');
 if(action==='rename'){const old=item?.childNodes[0]?.textContent?.trim()||activeConversation||'Conversation';const next=prompt('Rename conversation',old);if(next?.trim()){item.childNodes[0].textContent=next.trim();activeConversation=next.trim();toast('Conversation renamed')}}
 if(action==='pin'&&item){const pin=$('#pinnedList');const clone=makeHistoryItem(item.childNodes[0].textContent.trim());clone.classList.add('pinned');pin.querySelector('.empty-pinned')?.remove();pin.prepend(clone);toast('Conversation pinned')}
 if(action==='archive'&&item){item.remove();toast('Conversation archived')}
 if(action==='delete'&&item){showConfirm('Delete conversation?','This will remove the conversation from this local preview.',()=>{item.remove();if(!$('#historyList').children.length)$('#historyList').innerHTML='<span class="empty-pinned">No conversations yet</span>';toast('Conversation deleted')})}
}));
const originalAddMessage=addMessage;
addMessage=function(text,who){
 const before=messages.children.length;originalAddMessage(text,who);const row=messages.children[before];if(!row)return;
 const bubble=row.querySelector('.bubble');
 if(who==='user'){const actions=document.createElement('div');actions.className='message-actions user-actions';actions.innerHTML='<button data-act="edit" title="Edit message">✎ Edit</button><button data-act="copy" title="Copy message">Copy</button>';messages.insertBefore(actions,row.nextSibling);actions.querySelector('[data-act="edit"]').addEventListener('click',()=>{input.value=bubble.textContent;input.focus();bubble.parentElement.remove();actions.remove()});actions.querySelector('[data-act="copy"]').addEventListener('click',()=>{navigator.clipboard?.writeText(bubble.textContent);toast('Message copied')})}
 else {const actions=messages.children[before+1];if(actions){const buttons=[...actions.querySelectorAll('button')];buttons[1]?.addEventListener('click',e=>{e.currentTarget.classList.toggle('active');toast('Thanks for your feedback')});buttons[2]?.addEventListener('click',e=>{e.currentTarget.classList.toggle('active');toast('Feedback noted')});buttons[3]?.addEventListener('click',()=>{toast('Regeneration needs an AI connection')});buttons[4]?.addEventListener('click',()=>{navigator.clipboard?.writeText(bubble.textContent);toast('Response copied for sharing')})}}
};
const oldSend=send;
send=function(){const isRegeneration=regeneratePending;const value=input.value.trim();if(!value&&!isRegeneration)return;if(!isRegeneration&&(!activeConversation||!activeHistoryButton()))addHistory(value.length>thirty?value.slice(0,30)+'…':value);oldSend()};
const thirty=30;
newChat=function(){activeConversation=null;editingMessageRow=null;regeneratePending=false;regenerateTargetRow=null;messages.innerHTML='';welcome.classList.remove('hidden');input.value='';window.ChtaGJKAttachments?.clear();input.focus();updateSendButtonState();document.querySelectorAll('.history-item').forEach(x=>x.classList.remove('selected'))};

/* Rebind controls after wrapping the preview handlers above. */
$('#sendBtn').removeEventListener('click', oldSend);
$('#sendBtn').addEventListener('click', send);
$('#newChat').removeEventListener('click', newChat);
$('#newChat').addEventListener('click', newChat);

/* Rich visual panels for the workspace destinations. */
tabContent.explore=['Explore assistants','Discover purpose-built AI helpers for different kinds of work.'];
tabContent.library=['Library','A home for files, images and saved material you choose to keep.'];
function renderWorkspaceTab(tab){
 const d=tabContent[tab]||tabContent.general;const c=$('#settingsContent');
 selectTab(tab);
 if(['projects','gpts','saved','explore','library'].includes(tab)){
  const cards={
   projects:[['▱','Create a project','Group related chats, files and instructions.'],['✦','Project workspace','A focused space for a bigger goal.']],
   gpts:[['✧','Writing partner','Draft, rewrite and refine ideas.'],['⌘','Study companion','Break down topics and practice concepts.']],
   saved:[['☆','Saved answers','Keep useful responses close at hand.'],['▤','Saved files','Find documents you have added to your library.']],
   explore:[['✎','Writing','Create polished text and brainstorm ideas.'],['◈','Learning','Understand difficult topics step by step.'],['⌘','Coding','Plan and review software projects.'],['▤','Research','Organize information and compare options.']],
   library:[['▧','Files','Uploaded documents and images will appear here.'],['☆','Saved items','Your saved content will be collected here.']]
  };
  c.innerHTML='<h3>'+d[0]+'</h3><p>'+d[1]+'</p><div class="panel-grid">'+cards[tab].map(x=>'<button class="panel-card"><span class="panel-icon">'+x[0]+'</span><strong>'+x[1]+'</strong><small>'+x[2]+'</small></button>').join('')+'</div><div class="empty-panel"><b>Preview workspace</b>These are visual interface previews. Live AI tools, file storage and syncing will be connected in a later development phase.</div>';
  c.querySelectorAll('.panel-card').forEach(card=>card.addEventListener('click',()=>toast(card.querySelector('strong').textContent+' · preview')));
 }
}
document.querySelectorAll('.settings-nav button').forEach(b=>b.addEventListener('click',()=>renderWorkspaceTab(b.dataset.tab)));
document.querySelectorAll('[data-panel]').forEach(b=>b.addEventListener('click',()=>{openModal('settingsModal');renderWorkspaceTab(b.dataset.panel==='apps'?'apps':b.dataset.panel)}));
$('#historyFilter').addEventListener('click',()=>{openModal('searchModal');$('#searchInput').focus();toast('Search your conversation history')});

/* Attachment tray: visual file previews, kept local in this UI prototype. */
const tray=$('#attachmentTray');
$('#fileInput').addEventListener('change',e=>{
 const files=[...e.target.files];if(!files.length)return;
 tray.classList.remove('hidden');
 files.forEach(file=>{
  const chip=document.createElement('div');chip.className='attachment-chip';
  const symbol=document.createElement('span');symbol.className='file-symbol';symbol.textContent=file.type.startsWith('image/')?'▧':'▤';
  const name=document.createElement('span');name.className='file-name';name.textContent=file.name;name.title=file.name;
  const remove=document.createElement('button');remove.type='button';remove.textContent='×';remove.setAttribute('aria-label','Remove '+file.name);remove.addEventListener('click',()=>{chip.remove();if(!tray.children.length)tray.classList.add('hidden')});
  chip.append(symbol,name,remove);tray.append(chip);
 });
 toast(files.length+' attachment'+(files.length===1?'':'s')+' added to preview');
 e.target.value='';
});
const themeToggle=$('#themeToggle');
if(localStorage.getItem('cgjk-theme')==='light')document.body.classList.add('light');
themeToggle.addEventListener('click',()=>{const light=document.body.classList.toggle('light');localStorage.setItem('cgjk-theme',light?'light':'dark');const sel=$('#themeSelect');if(sel)sel.value=light?'Light':'Dark'});
const themeSelectNow=$('#themeSelect');
if(themeSelectNow)themeSelectNow.value=document.body.classList.contains('light')?'Light':'Dark';

/* Timestamp metadata for each message in the visual prototype. */
const addMessageWithTimestamp=addMessage;
addMessage=function(text,who){
 const before=messages.children.length;
 addMessageWithTimestamp(text,who);
 const row=messages.children[before];
 if(!row||!row.classList.contains('message'))return;
 const stamp=document.createElement('div');
 stamp.className='message-timestamp '+(who==='user'?'timestamp-user':'timestamp-assistant');
 stamp.textContent=new Intl.DateTimeFormat(undefined,{hour:'numeric',minute:'2-digit'}).format(new Date());
 row.append(stamp);
};

/* Safe Markdown rendering for assistant preview messages. */
function escapeMarkup(value){return value.replace(/[&<>"]/g,ch=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[ch]));}
function renderRichText(source){
 const blocks=[];let text=source.replace(/\r\n/g,'\n');const tick=String.fromCharCode(96);
 const fence=tick+tick+tick;
 text=text.replace(new RegExp(fence+'([\\w+-]*)\\n([\\s\\S]*?)'+fence,'g'),(_,lang,code)=>{const token='@@CODEBLOCK'+blocks.length+'@@';blocks.push('<pre class="code-card"><div class="code-head"><span>'+escapeMarkup(lang||'Code')+'</span><button type="button" class="copy-code">Copy code</button></div><code>'+escapeMarkup(code.replace(/\\n$/,''))+'</code></pre>');return token;});
 text=escapeMarkup(text);
 text=text.replace(new RegExp(tick+'([^'+tick+'\\n]+)'+tick,'g'),'<code class="inline-code">$1</code>').replace(/\\*\\*([^*\\n]+)\\*\\*/g,'<strong>$1</strong>').replace(/\\*([^*\\n]+)\\*/g,'<em>$1</em>');
 text=text.replace(/\[([^\]]+)\]\((https?:\/\/[^\s)]+|mailto:[^\s)]+)\)/g,(_,label,url)=>'<a href="'+url+'" target="_blank" rel="noopener noreferrer">'+label+'</a>');
 const lines=text.split('\n'),out=[];let listType='';
 for(const line of lines){const token=line.match(/^@@CODEBLOCK(\\d+)@@$/);if(token){if(listType){out.push('</'+listType+'>');listType='';}out.push(blocks[+token[1]]);continue;}const heading=line.match(/^(#{1,3})\\s+(.+)$/),bullet=line.match(/^\\s*[-*]\\s+(.+)$/),numbered=line.match(/^\\s*\\d+[.)]\\s+(.+)$/);if(bullet||numbered){const type=bullet?'ul':'ol';if(listType!==type){if(listType)out.push('</'+listType+'>');out.push('<'+type+'>');listType=type;}out.push('<li>'+(bullet?bullet[1]:numbered[1])+'</li>');continue;}if(listType){out.push('</'+listType+'>');listType='';}if(heading)out.push('<h'+heading[1].length+'>'+heading[2]+'</h'+heading[1].length+'>');else if(line.trim())out.push('<p>'+line+'</p>');}
 if(listType)out.push('</'+listType+'>');return out.join('');
}
const previousRichAdd=addMessage;
addMessage=function(text,who){const before=messages.children.length;previousRichAdd(text,who);const bubble=messages.children[before]?.querySelector('.bubble');if(bubble)bubble.innerHTML=who==='assistant'?renderRichText(text):escapeMarkup(text).replace(/\n/g,'<br>');};
messages.addEventListener('click',e=>{const button=e.target.closest('.copy-code');if(!button)return;const code=button.closest('.code-card')?.querySelector('code')?.textContent||'';navigator.clipboard?.writeText(code);button.textContent='Copied';setTimeout(()=>button.textContent='Copy code',1500);});
const countEl=$('#composerCount');function updateComposerCount(){if(countEl)countEl.textContent=input.value.length?input.value.length+' chars':'';}input.addEventListener('input',updateComposerCount);updateComposerCount();
/* v1.5 — message-level edit and regenerate controls (local preview only). */
messages.addEventListener('click', event => {
 const button = event.target.closest('[data-message-action]');
 if (!button) return;
 const action = button.dataset.messageAction;
 const row = button.closest('.message');
 if (!row) return;
 const bubble = row.querySelector('.bubble');
 if (action === 'save' && row.classList.contains('assistant')) {
   const text = getMessagePlainText(bubble);
   if (!text) { toast('There is no response text to save'); return; }
   const key = 'chta-gjk-library-v1';
   let items = [];
   try {
     const stored = JSON.parse(localStorage.getItem(key) || '[]');
     if (Array.isArray(stored)) items = stored;
   } catch {}
   const title = text.split(/\\s+/).slice(0, 7).join(' ').slice(0, 76) || 'Saved response';
   const duplicate = items.some(item => item && item.body === text);
   if (duplicate) { toast('This response is already in your Library'); return; }
   items.push({
     id: globalThis.crypto?.randomUUID?.() || 'note-' + Date.now(),
     title: title + (text.length > title.length ? '…' : ''),
     body: text.slice(0, 6000),
     category: 'General',
     createdAt: new Date().toISOString()
   });
   try {
     localStorage.setItem(key, JSON.stringify(items));
     button.classList.add('active');
     button.textContent = '✓ Saved';
     button.disabled = true;
     toast('Response saved to your Library');
   } catch {
     toast('Could not save: browser storage may be full');
   }
 } else if (action === 'bookmark' && row.classList.contains('assistant')) {
   const text = getMessagePlainText(bubble);
   if (!text) { toast('There is no response text to bookmark'); return; }
   const key = 'chta-gjk-library-v1';
   let items = [];
   try {
     const stored = JSON.parse(localStorage.getItem(key) || '[]');
     if (Array.isArray(stored)) items = stored;
   } catch {}
   const bookmarkText = text.slice(0, 6000);
   const existingIndex = items.findIndex(item => item && item.category === 'Bookmarks' && item.body === bookmarkText);
   if (existingIndex >= 0) {
     items.splice(existingIndex, 1);
     try {
       localStorage.setItem(key, JSON.stringify(items));
       button.classList.remove('active');
       button.textContent = '☆ Bookmark';
       button.setAttribute('aria-pressed', 'false');
       toast('Bookmark removed from Library');
     } catch { toast('Could not update bookmark'); }
     return;
   }
   const title = text.split(/\\s+/).slice(0, 7).join(' ').slice(0, 76) || 'Bookmarked response';
   items.push({
     id: globalThis.crypto?.randomUUID?.() || 'bookmark-' + Date.now(),
     title: title + (text.length > title.length ? '…' : ''),
     body: bookmarkText,
     category: 'Bookmarks',
     createdAt: new Date().toISOString()
   });
   try {
     localStorage.setItem(key, JSON.stringify(items));
     button.classList.add('active');
     button.textContent = '★ Bookmarked';
     button.setAttribute('aria-pressed', 'true');
     toast('Response added to Bookmarks in your Library');
   } catch { toast('Could not bookmark: browser storage may be full'); }
 } else if (action === 'copy') {
   const text = getMessagePlainText(bubble);
   if (navigator.clipboard?.writeText) navigator.clipboard.writeText(text).then(()=>toast('Response copied')).catch(()=>toast('Clipboard permission unavailable'));
   else toast('Clipboard is unavailable in this browser');
 } else if (action === 'edit' && row.classList.contains('user')) {
   const edited = window.prompt('Edit your message', getMessagePlainText(bubble));
   if (edited === null || !edited.trim()) return;
   bubble.textContent = edited.trim();
   let next = row.nextElementSibling;
   while (next) { const remove = next; next = next.nextElementSibling; remove.remove(); }
   toast('Message updated. Send it again to continue.');
   input.value = edited.trim();
   input.focus();
   input.dispatchEvent(new Event('input', {bubbles:true}));
 } else if (action === 'regenerate' && row.classList.contains('assistant')) {
   const rows = [...messages.querySelectorAll('.message')];
   const index = rows.indexOf(row);
   const previousUser = rows.slice(0,index).reverse().find(item=>item.classList.contains('user'));
   if (!previousUser) { toast('No prompt found to regenerate from'); return; }
   let next = row;
   while (next) { const remove = next; next = next.nextElementSibling; remove.remove(); }
   input.value = previousUser.querySelector('.bubble')?.textContent || '';
   input.dispatchEvent(new Event('input', {bubbles:true}));
   input.focus();
   document.querySelector('#sendBtn')?.click();
   toast('Generating a fresh AI response…');
 } else if (action === 'helpful' || action === 'not-helpful') {
   const otherAction = action === 'helpful' ? 'not-helpful' : 'helpful';
   const otherButton = row.querySelector('[data-message-action="' + otherAction + '"]');
   const selected = !button.classList.contains('feedback-selected');
   button.classList.toggle('feedback-selected', selected);
   button.setAttribute('aria-pressed', String(selected));
   if (otherButton) {
     otherButton.classList.remove('feedback-selected');
     otherButton.setAttribute('aria-pressed', 'false');
   }
   toast(selected ? (action === 'helpful' ? 'Thanks for the feedback' : 'Feedback noted') : 'Feedback cleared');
 } else if (action === 'share') {
   const text = getMessagePlainText(bubble);
   if (navigator.share) navigator.share({title:'Chta GJK response',text}).catch(()=>{});
   else if (navigator.clipboard?.writeText) navigator.clipboard.writeText(text).then(()=>toast('Response copied to share'));
   else toast('Sharing is not available in this browser');
 }
});


/* v1.6 — select multiple messages for quick bulk actions. */
(() => {
 const selected = new Set();
 const toolbar = document.createElement('div');
 toolbar.className = 'message-bulk-toolbar';
 toolbar.hidden = true;
 toolbar.innerHTML = '<strong data-message-selection-count>0 selected</strong><button type="button" data-message-bulk="all">Select all</button><button type="button" data-message-bulk="copy">Copy</button><button type="button" data-message-bulk="save">Save to Library</button><button type="button" data-message-bulk="delete" class="danger">Delete</button><button type="button" data-message-bulk="clear">Cancel</button>';
 document.querySelector('#chatArea')?.append(toolbar);
 const update = () => {
   for (const row of [...selected]) if (!row.isConnected) selected.delete(row);
   toolbar.hidden = selected.size === 0;
   toolbar.querySelector('[data-message-selection-count]').textContent = selected.size + ' selected';
   document.querySelectorAll('#messages .message [data-message-action="bulk-select"]').forEach(button => {
     const active = selected.has(button.closest('.message'));
     button.textContent = active ? '✓ Selected' : 'Select';
     button.setAttribute('aria-pressed', String(active));
   });
 };
 messages.addEventListener('click', event => {
   const button = event.target.closest('[data-message-action="bulk-select"]');
   if (!button) return;
   event.preventDefault();
   event.stopPropagation();
   const row = button.closest('.message');
   if (!row) return;
   if (selected.has(row)) selected.delete(row); else selected.add(row);
   row.classList.toggle('message-bulk-selected', selected.has(row));
   update();
 });
 toolbar.addEventListener('click', async event => {
   const button = event.target.closest('[data-message-bulk]');
   if (!button || !selected.size) return;
   if (button.dataset.messageBulk === 'all') {
     messages.querySelectorAll('.message').forEach(row => { selected.add(row); row.classList.add('message-bulk-selected'); });
     update();
     return;
   }
   const rows = [...selected].filter(row => row.isConnected);
   const entries = rows.map(row => ({role:row.classList.contains('user')?'You':'Chta GJK',text:row.querySelector('.bubble')?.textContent || ''})).filter(item => item.text.trim());
   if (button.dataset.messageBulk === 'copy') {
     try { await navigator.clipboard.writeText(entries.map(item => item.role + ':\n' + item.text).join('\n\n')); toast(entries.length + ' messages copied'); }
     catch { toast('Could not copy selected messages'); }
     return;
   }
   if (button.dataset.messageBulk === 'save') {
     let items = [];
     try { const stored = JSON.parse(localStorage.getItem('chta-gjk-library-v1') || '[]'); if (Array.isArray(stored)) items = stored; } catch {}
     let added = 0;
     entries.forEach((entry,index) => {
       if (items.some(item => item && item.body === entry.text && item.category === 'Saved messages')) return;
       items.push({id:globalThis.crypto?.randomUUID?.() || 'note-' + Date.now() + '-' + index,title:(entry.role + ' · ' + entry.text.slice(0,55)).slice(0,80),body:entry.text,category:'Saved messages',createdAt:new Date().toISOString()});
       added++;
     });
     try { localStorage.setItem('chta-gjk-library-v1', JSON.stringify(items)); toast(added ? added + ' messages saved to Library' : 'Selected messages are already saved'); }
     catch { toast('Library storage is full'); }
     return;
   }
   if (button.dataset.messageBulk === 'delete') {
     if (!confirm('Delete ' + rows.length + ' selected message(s) from this conversation?')) return;
     rows.forEach(row => window.ChtaGJKTrash?.save(row));
     rows.forEach(row => row.remove());
     selected.clear();
     update();
     toast(rows.length + ' messages deleted');
     return;
   }
   if (button.dataset.messageBulk === 'clear') {
     rows.forEach(row => row.classList.remove('message-bulk-selected'));
     selected.clear();
     update();
   }
 });
 document.addEventListener('keydown', event => {
   if (event.key !== 'Escape' || !selected.size) return;
   selected.forEach(row => row.classList.remove('message-bulk-selected'));
   selected.clear();
   update();
 });
 const observer = new MutationObserver(update);
 observer.observe(messages, {childList:true,subtree:true});
})();
