/* Chta GJK mobile navigation, keyboard and chat scrolling */
(()=>{const $=s=>document.querySelector(s);const sidebar=$('#sidebar'),overlay=$('#overlay'),area=$('#chatArea'),input=$('#promptInput');
 const setViewport=()=>{const vv=window.visualViewport;const h=vv?.height||window.innerHeight;document.documentElement.style.setProperty('--app-height',window.innerHeight+'px');const focused=document.activeElement===input&&((window.innerHeight-h)>120);document.body.classList.toggle('keyboard-open',focused)};
 setViewport();window.addEventListener('resize',setViewport);window.visualViewport?.addEventListener('resize',setViewport);window.visualViewport?.addEventListener('scroll',setViewport);
 input?.addEventListener('focus',()=>{setTimeout(setViewport,80);setTimeout(()=>area?.scrollTo({top:area.scrollHeight,behavior:'smooth'}),180)});
 input?.addEventListener('blur',()=>setTimeout(setViewport,100));
 const open=()=>{sidebar?.classList.add('open');overlay?.classList.remove('hidden');overlay?.classList.add('mobile-overlay')};
 const close=()=>{sidebar?.classList.remove('open');if(document.querySelectorAll('.modal:not(.hidden),.search-modal:not(.hidden)').length===0){overlay?.classList.add('hidden');overlay?.classList.remove('mobile-overlay')}};
 $('#openSidebar')?.addEventListener('click',open);$('#closeSidebar')?.addEventListener('click',close);
 document.querySelectorAll('.mobile-bottom-nav [data-mobile-action]').forEach(btn=>btn.addEventListener('click',()=>{
  document.querySelectorAll('.mobile-bottom-nav button').forEach(x=>x.classList.remove('active'));btn.classList.add('active');
  const action=btn.dataset.mobileAction;
  if(action==='home'){close();$('#newChat')?.click();return}
  if(action==='history'){open();return}
  if(action==='explore'){document.querySelector('[data-panel="gpts"]')?.click();close();return}
  if(action==='settings'){document.querySelector('#settingsOpen')?.click();return}
 }));
 document.querySelectorAll('.sidebar [data-panel]').forEach(btn=>btn.addEventListener('click',close));
 $('#profileOpen')?.addEventListener('click',close);
 document.querySelectorAll('.suggestion').forEach(btn=>btn.addEventListener('click',()=>{setTimeout(()=>{input?.focus();input?.setSelectionRange(input.value.length,input.value.length)},0)}));
})();
