/* Chta GJK — composer tool chips and design-level interaction states. */
(() => {
 'use strict';
 const composerWrap=document.querySelector('.composer-wrap');
 const composer=document.querySelector('.composer');
 const input=document.querySelector('#promptInput');
 const hint=document.querySelector('#responseTools');
 if(!composerWrap||!composer||!input)return;
 if(!document.querySelector('.composer-quick-tools')){
  const tools=document.createElement('div');
  tools.className='composer-quick-tools';
  tools.setAttribute('aria-label','Quick tools');
  tools.innerHTML=[
   ['search','⌕','Search','Search mode'],
   ['study','✧','Study','Study mode'],
   ['write','✎','Write','Writing mode'],
   ['image','▧','Create image','Image tool']
  ].map(([id,icon,label,title])=>'<button type="button" class="quick-tool" data-tool="'+id+'" aria-pressed="false" title="'+title+'"><span class="tool-symbol" aria-hidden="true">'+icon+'</span>'+label+'</button>').join('');
  composerWrap.insertBefore(tools,composer);
  const status=document.createElement('span');
  status.className='mode-status';
  status.id='toolModeStatus';
  status.setAttribute('aria-live','polite');
  const hintRow=document.querySelector('.composer-hint');
  if(hintRow)hintRow.append(status);
  tools.addEventListener('click',event=>{
   const button=event.target.closest('[data-tool]');
   if(!button)return;
   const mode=button.dataset.tool;
   if(mode==='image'){
    document.querySelector('#attachMenu')?.classList.remove('hidden');
    const action=document.querySelector('#createImageAction');
    if(action){action.click();}
    else if(hint)hint.textContent='Image tool preview · provider not connected';
    status.textContent='Image tool preview';
    return;
   }
   const wasActive=button.getAttribute('aria-pressed')==='true';
   tools.querySelectorAll('[data-tool]').forEach(item=>item.setAttribute('aria-pressed','false'));
   if(!wasActive)button.setAttribute('aria-pressed','true');
   const active=wasActive?'':mode;
   const labels={search:'Search mode selected · connection required',study:'Study mode selected',write:'Writing mode selected'};
   const placeholders={search:'Ask a question to search the web...',study:'What would you like to learn step by step?',write:'What would you like to write today?'};
   if(active){
    input.placeholder=placeholders[active];
    status.textContent=labels[active]+' · interface preview';
   }else{
    input.placeholder='Message Chta GJK...';
    status.textContent='';
   }
  });
 }
 // The mobile file picker should request the camera when the user chooses that option.
 const camera=document.querySelector('#cameraPick');
 if(camera)camera.addEventListener('click',()=>{
  const picker=document.querySelector('#fileInput');
  if(picker){picker.setAttribute('capture','environment');}
 },{capture:true});
 const picker=document.querySelector('#fileInput');
 picker?.addEventListener('change',()=>picker.removeAttribute('capture'));
})();
