/* Mobile app navigation and overflow menu */
(()=>{const $=s=>document.querySelector(s);const sidebar=$('#sidebar'),overlay=$('#overlay');
 const open=()=>{sidebar?.classList.add('open');overlay?.classList.remove('hidden');overlay?.classList.add('mobile-overlay')};
 const close=()=>{sidebar?.classList.remove('open');if(document.querySelectorAll('.modal:not(.hidden),.search-modal:not(.hidden)').length===0){overlay?.classList.add('hidden');overlay?.classList.remove('mobile-overlay')}};
 $('#openSidebar')?.addEventListener('click',open);$('#closeSidebar')?.addEventListener('click',close);
 overlay?.addEventListener('click',close);
 document.querySelectorAll('.mobile-bottom-nav [data-mobile-action]').forEach(btn=>btn.addEventListener('click',()=>{
  document.querySelectorAll('.mobile-bottom-nav button').forEach(x=>x.classList.remove('active'));btn.classList.add('active');
  const action=btn.dataset.mobileAction;
  if(action==='home'){close();$('#newChat')?.click();return}
  if(action==='history'){open();return}
  if(action==='explore'){document.querySelector('[data-panel="gpts"]')?.click();close();return}
  if(action==='settings'){document.querySelector('#settingsOpen')?.click();return}
 }));
 document.querySelectorAll('.sidebar [data-panel]').forEach(btn=>btn.addEventListener('click',close));
 document.querySelector('#profileOpen')?.addEventListener('click',close);
})();