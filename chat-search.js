/* Chta GJK — search across locally saved conversations and messages. */
(() => {
  'use strict';
  const trigger=document.querySelector('#searchOpen');
  if(!trigger)return;
  const dialog=document.createElement('section');
  dialog.className='chat-search-dialog';dialog.hidden=true;dialog.setAttribute('role','dialog');dialog.setAttribute('aria-modal','true');dialog.setAttribute('aria-labelledby','chatSearchTitle');
  dialog.innerHTML='<div class="chat-search-card"><header><div><h2 id="chatSearchTitle">Search conversations</h2><p>Find words and phrases across your saved chats.</p></div><button type="button" data-search-close aria-label="Close search">×</button></header><label class="chat-search-input-wrap"><span>⌕</span><input type="search" id="chatSearchInput" placeholder="Search messages and chat titles…" autocomplete="off" aria-label="Search conversations"></label><div class="chat-search-filters"><label><input type="checkbox" id="chatSearchArchived"> Include archived chats</label><span id="chatSearchCount" aria-live="polite">Type to search</span></div><div class="chat-search-results" id="chatSearchResults" aria-live="polite"></div><footer><kbd>Esc</kbd><span>to close</span><kbd>Enter</kbd><span>to open first result</span></footer></div>';
  document.body.append(dialog);
  const input=dialog.querySelector('#chatSearchInput'),results=dialog.querySelector('#chatSearchResults'),count=dialog.querySelector('#chatSearchCount'),archived=dialog.querySelector('#chatSearchArchived');
  let matches=[];
  const escape=value=>String(value??'').replace(/[&<>"']/g,ch=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[ch]));
  function render(){
    const query=input.value.trim();results.replaceChildren();matches=[];
    if(!query){count.textContent='Type to search';const hint=document.createElement('p');hint.className='chat-search-empty';hint.textContent='Search by a chat title, a word, or a phrase from a message.';results.append(hint);return;}
    const history=window.ChtaGJKHistory;
    if(!history?.search){count.textContent='Chat history is still loading';return;}
    matches=history.search(query).filter(item=>archived.checked||!item.archived);
    count.textContent=matches.length+' result'+(matches.length===1?'':'s');
    if(!matches.length){const empty=document.createElement('p');empty.className='chat-search-empty';empty.textContent='No matching conversations. Try another word or include archived chats.';results.append(empty);return;}
    matches.slice(0,80).forEach((item,index)=>{
      const button=document.createElement('button');button.type='button';button.className='chat-search-result';button.dataset.searchIndex=String(index);
      const title=document.createElement('strong');title.textContent=item.title;
      const snippet=document.createElement('p');snippet.textContent=item.snippet||'No message preview available';
      const meta=document.createElement('small');meta.textContent=[item.archived?'Archived':'Chat',item.matchCount?item.matchCount+' matching message'+(item.matchCount===1?'':'s'):'Title or tag match',new Date(item.updated||Date.now()).toLocaleDateString()].join(' · ');
      button.append(title,snippet,meta);results.append(button);
    });
  }
  function open(){dialog.hidden=false;input.value='';archived.checked=false;render();input.focus();}
  function close(){dialog.hidden=true;trigger.focus();}
  trigger.addEventListener('click',open);
  dialog.addEventListener('click',event=>{
    if(event.target===dialog||event.target.closest('[data-search-close]')){close();return;}
    const button=event.target.closest('[data-search-index]');if(!button)return;
    const item=matches[Number(button.dataset.searchIndex)];if(!item)return;
    if(window.ChtaGJKHistory?.selectChat(item.id,item.matchedMessageIndex)){close();document.querySelector('#sidebar')?.classList.remove('open');}
  });
  input.addEventListener('input',render);archived.addEventListener('change',render);
  dialog.addEventListener('keydown',event=>{
    if(event.key==='Escape'){event.preventDefault();close();}
    if(event.key==='Enter'&&!event.isComposing){const first=results.querySelector('[data-search-index]');if(first){event.preventDefault();first.click();}}
  });
  document.addEventListener('keydown',event=>{
    if(dialog.hidden&&(event.ctrlKey||event.metaKey)&&event.key.toLowerCase()==='f'&& !/input|textarea/i.test(document.activeElement?.tagName||'')){event.preventDefault();open();}
  });
})();
