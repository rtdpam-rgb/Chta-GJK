/* Chta GJK — message actions, accessible overflow menus and image-tool entry point. */
(() => {
  'use strict';
  const $ = (selector, root=document) => root.querySelector(selector);
  const messages = $('#messages');
  if (!messages) return;
  const toast = (message) => {
    const node = $('#toast');
    if (!node) return;
    node.textContent = message;
    node.classList.remove('hidden');
    clearTimeout(node._timer);
    node._timer = setTimeout(() => node.classList.add('hidden'), 2600);
  };
  const copyText = async (value) => {
    try {
      if (navigator.clipboard?.writeText) await navigator.clipboard.writeText(value);
      else {
        const area = document.createElement('textarea');
        area.value = value; area.style.position='fixed'; area.style.opacity='0';
        document.body.append(area); area.select();
        const ok = document.execCommand('copy'); area.remove();
        if (!ok) throw new Error('copy failed');
      }
      toast('Copied to clipboard');
    } catch (_) { toast('Clipboard permission is unavailable'); }
  };
  const speak = (button, value) => {
    if (!('speechSynthesis' in window)) { toast('Read aloud is not supported on this device'); return; }
    if (speechSynthesis.speaking) {
      speechSynthesis.cancel();
      document.querySelectorAll('[data-extra-action="speak"]').forEach(b => { b.textContent='🔊 Read aloud'; b.setAttribute('aria-label','Read aloud'); });
      if (button.dataset.speaking === 'true') { button.dataset.speaking='false'; return; }
    }
    const utterance = new SpeechSynthesisUtterance(value);
    utterance.rate = 1; utterance.pitch = 1;
    button.dataset.speaking='true'; button.textContent='■ Stop reading';
    utterance.onend = utterance.onerror = () => { button.dataset.speaking='false'; button.textContent='🔊 Read aloud'; };
    speechSynthesis.speak(utterance);
  };
  let openMenu = null;
  const closeMenu = () => { openMenu?.remove(); openMenu=null; };
  const addControls = (row) => {
    if (!row.classList.contains('assistant') || row.dataset.extraControls === 'true') return;
    const actions = row.querySelector('.message-actions');
    const bubble = row.querySelector('.bubble');
    if (!actions || !bubble) return;
    row.dataset.extraControls='true';
    const read = document.createElement('button');
    read.type='button'; read.dataset.extraAction='speak'; read.textContent='🔊 Read aloud';
    read.setAttribute('aria-label','Read response aloud');
    const more = document.createElement('button');
    more.type='button'; more.dataset.extraAction='more'; more.textContent='···';
    more.className='message-more'; more.setAttribute('aria-label','More response actions');
    actions.append(read,more);
  };
  const scan = () => messages.querySelectorAll('.message.assistant').forEach(addControls);
  new MutationObserver(scan).observe(messages,{childList:true,subtree:true});
  scan();

  messages.addEventListener('click', async (event) => {
    const button=event.target.closest('[data-extra-action]');
    if (!button) return;
    const row=button.closest('.message');
    const value=row?.querySelector('.bubble')?.innerText?.trim() || '';
    if (!value) return;
    if (button.dataset.extraAction==='speak') { speak(button,value); return; }
    if (button.dataset.extraAction==='more') {
      closeMenu();
      const menu=document.createElement('div');
      menu.className='response-overflow';
      menu.setAttribute('role','menu');
      const options=[
        ['Copy response',()=>copyText(value)],
        ['Read aloud',()=>speak(row.querySelector('[data-extra-action="speak"]'),value)],
        ['Share response',async()=>{try{if(navigator.share)await navigator.share({title:'Chta GJK response',text:value});else await copyText(value);}catch(_){}}],
        ['Save response',()=>{try{const saved=JSON.parse(localStorage.getItem('cgjk-saved-responses')||'[]');saved.unshift({text:value,savedAt:new Date().toISOString()});localStorage.setItem('cgjk-saved-responses',JSON.stringify(saved.slice(0,100)));toast('Response saved on this device');}catch(_){toast('Could not save this response');}}],
        ['Report response',()=>toast('Thanks — feedback reporting will be available with the connected service')]
      ];
      options.forEach(([label,action])=>{const item=document.createElement('button');item.type='button';item.role='menuitem';item.textContent=label;item.addEventListener('click',()=>{closeMenu();action();});menu.append(item);});
      document.body.append(menu); openMenu=menu;
      const rect=button.getBoundingClientRect();
      menu.style.top=Math.min(rect.bottom+6,window.innerHeight-menu.offsetHeight-12)+'px';
      menu.style.left=Math.max(12,Math.min(rect.left,window.innerWidth-menu.offsetWidth-12))+'px';
      setTimeout(()=>document.addEventListener('click',function outside(e){if(!menu.contains(e.target)){closeMenu();document.removeEventListener('click',outside);}}, {once:true}),0);
    }
  });
  document.addEventListener('keydown',e=>{if(e.key==='Escape')closeMenu();});
  window.addEventListener('scroll',closeMenu,true);

  // Add a visible image-generation entry without pretending an image model is connected.
  const attachMenu=$('#attachMenu');
  if (attachMenu && !$('#createImageAction')) {
    const item=document.createElement('button');
    item.type='button'; item.id='createImageAction';
    item.innerHTML='<span aria-hidden="true">✧</span><span>Create an image</span>';
    item.addEventListener('click',()=>{
      attachMenu.classList.add('hidden');
      const existing=$('#imageToolNotice'); if(existing) existing.remove();
      const notice=document.createElement('div');
      notice.id='imageToolNotice'; notice.className='image-tool-notice';
      notice.innerHTML='<strong>Image creation</strong><p>The image tool is not connected to an image-generation provider yet. This button is ready in the workspace, but it will not create a fake image. A secure image API connection is required to enable generation.</p><button type="button" class="image-notice-close">Got it</button>';
      const composer=$('.composer-wrap'); composer?.prepend(notice);
      notice.querySelector('button').addEventListener('click',()=>notice.remove());
    });
    attachMenu.append(item);
  }
  document.addEventListener('click',e=>{if(!e.target.closest('.response-overflow')&&!e.target.closest('[data-extra-action="more"]'))closeMenu();});
})();
