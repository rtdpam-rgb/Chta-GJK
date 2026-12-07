/* Chta GJK — visible composer controls (local UI preview only) */
(()=> {
 const footer=document.querySelector('.composer-wrap');
 const composer=document.querySelector('.composer');
 const input=document.querySelector('#promptInput');
 const send=document.querySelector('#sendBtn');
 if(!footer||!composer||!input||!send)return;
 const row=document.createElement('div');
 row.className='composer-tools-row';
 row.setAttribute('aria-label','Message tools');
 row.innerHTML='<span class="tool-label">Quick tools</span>'+
  '<button class="composer-tool" type="button" data-mode="search" aria-pressed="false"><span class="tool-glyph">⌕</span>Search</button>'+
  '<button class="composer-tool" type="button" data-mode="study" aria-pressed="false"><span class="tool-glyph">▤</span>Study</button>'+
  '<button class="composer-tool" type="button" data-mode="write" aria-pressed="false"><span class="tool-glyph">✎</span>Write</button>'+
  '<button class="composer-tool" type="button" data-mode="image" aria-pressed="false"><span class="tool-glyph">▧</span>Create image</button>';
 composer.insertAdjacentElement('beforebegin',row);
 const state=document.createElement('div');state.className='composer-state';state.setAttribute('aria-live','polite');
 composer.insertAdjacentElement('afterend',state);
 const modes={
  search:{placeholder:'Search the web or ask a question…',note:'Search mode selected · visual preview only'},
  study:{placeholder:'What would you like to learn or practise?',note:'Study mode selected · visual preview only'},
  write:{placeholder:'Describe what you want to write…',note:'Writing mode selected · visual preview only'},
  image:{placeholder:'Describe an image you want to create…',note:'Image tool selected · image provider is not connected'}
 };
 let active='';
 function setMode(mode){
  active=active===mode?'':mode;
  row.querySelectorAll('[data-mode]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.mode===active)));
  input.placeholder=modes[active]?.placeholder||'Message Chta GJK';
  state.textContent=modes[active]?.note||'';
  input.focus();
 }
 row.addEventListener('click',e=>{
  const button=e.target.closest('[data-mode]');if(!button)return;
  const mode=button.dataset.mode;
  if(mode==='image'&&active!=='image'){
   setMode(mode);
   const picker=document.querySelector('#fileInput');if(picker){picker.accept='image/*';picker.click();}
  }else setMode(mode);
 });
 const count=document.querySelector('#composerCount');
 function sync(){
  const length=input.value.length;
  if(count)count.textContent=length.toLocaleString();
  send.disabled=!input.value.trim();
  send.setAttribute('aria-disabled',String(send.disabled));
 }
 input.addEventListener('input',sync);sync();
 const oldNew=document.querySelector('#newChat');
 oldNew?.addEventListener('click',()=>{setMode('');state.textContent='';sync();},{capture:true});
 document.addEventListener('keydown',e=>{
  if(e.key==='Escape'&&active){setMode('');state.textContent='';}
 });
})();
