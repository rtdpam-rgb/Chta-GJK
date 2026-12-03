/* Chta GJK v1.21 — local folder creation and quick organization. */
(() => {
  'use strict';
  const button=document.querySelector('#createFolder');
  if(!button)return;
  button.addEventListener('click',()=>{
    const name=prompt('Name your chat folder (up to 32 characters):');
    if(name===null)return;
    const id=window.ChtaGJKHistory?.createFolder(name);
    const toast=document.querySelector('#toast');
    if(toast){toast.textContent=id?'Folder created. Move chats into it from the chat menu.':'Please enter a folder name.';toast.classList.remove('hidden');clearTimeout(toast._folderTimer);toast._folderTimer=setTimeout(()=>toast.classList.add('hidden'),2500);}
  });
})();
