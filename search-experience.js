/* Chta GJK v1.22 — searchable conversation filters and favorites. */
(() => {
  'use strict';
  const $=s=>document.querySelector(s),input=$('#searchInput'),results=$('#searchResults'),filters=$('#searchFilters');
  if(!input||!results||!filters)return;
  let filter='all',timer=0;
  const escape=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const stamp=n=>new Date(n||Date.now()).toLocaleDateString(undefined,{month:'short',day:'numeric',year:'numeric'});
  function render(){
    const q=input.value.trim(),api=window.ChtaGJKHistory;
    if(!api){results.textContent='Chat history is not ready yet.';return;}
    if(!q&&filter==='all'){results.innerHTML='<div class="search-empty">Type to search your conversations, or choose a filter.</div>';return;}
    let rows=q?api.search(q):api.listChats().map(c=>({...c,snippet:'',pinned:false,favorite:false,archived:false}));
    if(filter==='favorite')rows=rows.filter(x=>x.favorite);
    if(filter==='pinned')rows=rows.filter(x=>x.pinned);
    if(filter==='archived')rows=rows.filter(x=>x.archived);
    if(!q&&filter==='archived')rows=api.listArchived().map(x=>({...x,archived:true}));
    if(!q&&filter==='favorite')rows=api.listFavorites().map(x=>({...x,favorite:true}));
    if(!q&&filter==='pinned')rows=rows.filter(x=>x.pinned);
    if(!rows.length){results.innerHTML='<div class="search-empty">No matching conversations found.</div>';return;}
    results.replaceChildren();
    rows.slice(0,80).forEach(row=>{
      const wrap=document.createElement('div');wrap.className='search-result-row';
      const btn=document.createElement('button');btn.type='button';btn.className='search-result';btn.dataset.openSearchChat=row.id;
      const title=document.createElement('strong');title.textContent=row.title||'New chat';
      const snippet=document.createElement('span');snippet.className='search-snippet';snippet.textContent=row.snippet||'Open conversation';
      const meta=document.createElement('small');meta.textContent=[row.archived?'Archived':null,row.favorite?'★ Favorite':null,row.pinned?'Pinned':null,row.tag?'#'+row.tag:null,stamp(row.updated)].filter(Boolean).join(' · ');
      btn.append(title,snippet,meta);wrap.append(btn);
      if(row.archived){const restore=document.createElement('button');restore.type='button';restore.className='archive-restore';restore.dataset.restoreSearchChat=row.id;restore.textContent='Restore';wrap.append(restore);}
      results.append(wrap);
    });
  }
  input.addEventListener('input',()=>{clearTimeout(timer);timer=setTimeout(render,90)});
  filters.addEventListener('click',e=>{const b=e.target.closest('[data-search-filter]');if(!b)return;filter=b.dataset.searchFilter;filters.querySelectorAll('button').forEach(x=>x.classList.toggle('active',x===b));render()});
  results.addEventListener('click',e=>{
    const restore=e.target.closest('[data-restore-search-chat]');
    if(restore){window.ChtaGJKHistory?.restoreArchived(restore.dataset.restoreSearchChat);render();return;}
    const open=e.target.closest('[data-open-search-chat]');
    if(open){window.ChtaGJKHistory?.selectChat(open.dataset.openSearchChat);$('#searchModal')?.classList.add('hidden');$('#overlay')?.classList.add('hidden');}
  });
  document.addEventListener('click',e=>{if(e.target.closest('#searchOpen')||e.target.closest('#historyFilter'))setTimeout(render,0)});
  document.addEventListener('keydown',e=>{if(e.key==='Escape')return;if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='f'){e.preventDefault();$('#searchOpen')?.click();setTimeout(()=>input.focus(),0)}});
  filters.querySelector('[data-search-filter="favorite"]')?.setAttribute('aria-label','Show favorite conversations');
  render();
})();
