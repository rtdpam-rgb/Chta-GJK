/* Chta GJK mobile navigation and keyboard-safe viewport sizing */
(()=>{const $=s=>document.querySelector(s);const sidebar=$('#sidebar'),overlay=$('#overlay'),area=$('#chatArea'),input=$('#promptInput');
 const setViewport=()=>{const vv=window.visualViewport;const h=vv?.height||window.innerHeight;document.documentElement.style.setProperty('--app-height',Math.round(h)+'px');const keyboard=!!input&&document.activeElement===input&&((window.innerHeight-h)>120);document.body.classList.toggle('keyboard-open',keyboard)};
 setViewport();window.addEventListener('resize',setViewport);window.visualViewport?.addEventListener('resize',setViewport);window.visualViewport?.addEventListener('scroll',setViewport);
 input?.addEventListener('focus',()=>{setTimeout(setViewport,80);setTimeout(()=>{if(area)area.scrollTo({top:area.scrollHeight,behavior:'smooth'})},220)});
 input?.addEventListener('blur',()=>setTimeout(setViewport,120));
 const open=()=>{sidebar?.classList.add('open');overlay?.classList.remove('hidden');overlay?.classList.add('mobile-overlay')};
 const close=()=>{sidebar?.classList.remove('open');if(document.querySelectorAll('.modal:not(.hidden),.search-modal:not(.hidden)').length===0){overlay?.classList.add('hidden');overlay?.classList.remove('mobile-overlay')}};
 $('#openSidebar')?.addEventListener('click',open);$('#closeSidebar')?.addEventListener('click',close);
 overlay?.addEventListener('click',()=>{sidebar?.classList.remove('open');overlay.classList.add('hidden');overlay.classList.remove('mobile-overlay')});
 document.querySelectorAll('.mobile-bottom-nav [data-mobile-action]').forEach(btn=>btn.addEventListener('click',()=>{
  document.querySelectorAll('.mobile-bottom-nav button').forEach(x=>x.classList.remove('active'));btn.classList.add('active');
  const action=btn.dataset.mobileAction;
  if(action==='home'){close();$('#newChat')?.click();area?.scrollTo({top:0,behavior:'smooth'});return}
  if(action==='history'){open();$('#historyList')?.scrollIntoView({block:'nearest'});return}
  if(action==='explore'){document.querySelector('[data-panel="gpts"]')?.click();close();return}
  if(action==='settings'){$('#settingsOpen')?.click();return}
 }));
 document.querySelectorAll('.sidebar [data-panel]').forEach(btn=>btn.addEventListener('click',close));
 $('#profileOpen')?.addEventListener('click',close);
 document.querySelectorAll('.suggestion').forEach(btn=>btn.addEventListener('click',()=>{const prompt=btn.dataset.prompt||'';if(input){input.value=prompt;input.dispatchEvent(new Event('input',{bubbles:true}));input.focus();input.setSelectionRange(input.value.length,input.value.length)}}));
})();
