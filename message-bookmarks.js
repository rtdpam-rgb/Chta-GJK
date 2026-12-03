/* Chta GJK v1.23 — private, browser-local message bookmarks. */
(() => {
  'use strict';
  const KEY='chta-gjk-message-bookmarks-v1';
  const $=s=>document.querySelector(s),messages=$('#messages'),modal=$('#bookmarksModal'),list=$('#bookmarkList');
  if(!messages||!modal||!list)return;
  let saved=[];try{const v=JSON.parse(localStorage.getItem(KEY)||'[]');if(Array.isArray(v))saved=v.filter(x=>x&&typeof x.id==='string'&&typeof x.text==='string').slice(0,500)}catch(_){}
  const persist=()=>{try{localStorage.setItem(KEY,JSON.stringify(saved))}catch(_){toast('Browser storage is full. Some saved items may not persist.')}};
  const toast=t=>{const el=$('#toast');if(el){el.textContent=t;el.classList.remove('hidden');clearTimeout(el._bookmarkTimer);el._bookmarkTimer=setTimeout(()=>el.classList.add('hidden'),2200)}};
  const esc=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const hash=s=>{let h=2166136261;for(let i=0;i<s.length;i++){h^=s.charCodeAt(i);h=Math.imul(h,16777619)}return(h>>>0).toString(36)};
  const details=row=>{const bubble=row.querySelector('.bubble');return bubble?{text:bubble.textContent.trim(),role:row.classList.contains('user')?'user':'assistant'}:null};
  const idFor=(d)=>hash(d.role+'|'+d.text);
  function decorate(row){if(!row.classList.contains('message'))return;const d=details(row);if(!d||!d.text)return;const id=idFor(d);const actions=row.querySelector('.message-actions');if(!actions||actions.querySelector('[data-bookmark-message]'))return;const b=document.createElement('button');b.type='button';b.dataset.bookmarkMessage=id;b.title='Save message';b.setAttribute('aria-label','Save message');b.textContent=saved.some(x=>x.id===id)?'★ Saved':'☆ Save';b.className='bookmark-message-action';actions.append(b)}
  const scan=()=>messages.querySelectorAll('.message').forEach(decorate);
  scan();new MutationObserver(scan).observe(messages,{childList:true,subtree:true});
  messages.addEventListener('click',e=>{const b=e.target.closest('[data-bookmark-message]');if(!b)return;const row=b.closest('.message'),d=row&&details(row);if(!d)return;const id=idFor(d),at=saved.findIndex(x=>x.id===id);if(at>=0){saved.splice(at,1);toast('Removed from saved messages')}else{saved.unshift({id,text:d.text,role:d.role,title:d.text.slice(0,90),savedAt:Date.now()});saved=saved.slice(0,500);toast('Message saved')}persist();b.textContent=saved.some(x=>x.id===id)?'★ Saved':'☆ Save';b.title=saved.some(x=>x.id===id)?'Remove saved message':'Save message';render()});
  function render(){const q=($('#bookmarkSearch')?.value||'').trim().toLowerCase();const rows=saved.filter(x=>!q||x.text.toLowerCase().includes(q));$('#bookmarkCount').textContent=saved.length+' saved';list.replaceChildren();if(!rows.length){const empty=document.createElement('div');empty.className='bookmark-empty';empty.textContent=saved.length?'No saved messages match your search.':'No saved messages yet. Use the bookmark button below a message.';list.append(empty);return}rows.forEach(item=>{const card=document.createElement('article');card.className='bookmark-card';const role=document.createElement('small');role.textContent=item.role==='user'?'YOUR MESSAGE':'CHTA GJK RESPONSE';const body=document.createElement('p');body.textContent=item.text;const meta=document.createElement('div');meta.className='bookmark-card-actions';const date=document.createElement('span');date.textContent=new Date(item.savedAt||Date.now()).toLocaleDateString();const copy=document.createElement('button');copy.type='button';copy.textContent='Copy';copy.addEventListener('click',async()=>{try{await navigator.clipboard.writeText(item.text);toast('Copied to clipboard')}catch(_){toast('Clipboard access is unavailable')}});const remove=document.createElement('button');remove.type='button';remove.textContent='Remove';remove.addEventListener('click',()=>{saved=saved.filter(x=>x.id!==item.id);persist();scan();render()});meta.append(date,copy,remove);card.append(role,body,meta);list.append(card)})}
  const open=()=>{render();modal.classList.remove('hidden');$('#overlay')?.classList.remove('hidden');$('#bookmarkSearch')?.focus()};
  const close=()=>{modal.classList.add('hidden');$('#overlay')?.classList.add('hidden')};
  $('#openBookmarks')?.addEventListener('click',open);$('#closeBookmarks')?.addEventListener('click',close);$('#bookmarkSearch')?.addEventListener('input',render);
  $('#overlay')?.addEventListener('click',()=>{if(!modal.classList.contains('hidden'))close()});
  document.addEventListener('keydown',e=>{if(e.key==='Escape'&&!modal.classList.contains('hidden'))close()});
})();
