/* Local profile preferences. No account or server sync is implied. */
(() => {
 'use strict';
 const KEY='cgjk-profile-v1';
 const $=id=>document.getElementById(id);
 const form=$('profileForm');
 if(!form)return;
 let profile={name:'Jay Shree Ram',about:''};
 try{profile={...profile,...JSON.parse(localStorage.getItem(KEY)||'{}')}}catch{}
 const nameInput=$('profileNameInput'),aboutInput=$('profileAboutInput');
 function paint(){
  const name=profile.name||'Jay Shree Ram';
  $('profileDisplayName').textContent=name;
  $('profileAvatar').textContent=Array.from(name.trim())[0]?.toUpperCase()||'J';
  document.querySelectorAll('.profile-copy b').forEach(el=>el.textContent=name);
  document.querySelectorAll('.user-avatar').forEach(el=>el.textContent=Array.from(name.trim())[0]?.toUpperCase()||'J');
  if(nameInput)nameInput.value=name;
  if(aboutInput)aboutInput.value=profile.about||'';
 }
 form.addEventListener('submit',event=>{
  event.preventDefault();
  const name=nameInput.value.trim();
  if(!name){nameInput.focus();return;}
  profile={name,about:aboutInput.value.trim()};
  try{localStorage.setItem(KEY,JSON.stringify(profile));paint();window.toast?.('Profile saved on this browser');}
  catch{window.toast?.('Could not save profile in this browser');}
 });
 document.querySelectorAll('[data-profile-action]').forEach(button=>button.addEventListener('click',()=>{
  const action=button.dataset.profileAction;
  if(action==='personalization'){document.getElementById('profileModal').classList.add('hidden');document.getElementById('settingsModal').classList.remove('hidden');document.querySelector('[data-tab="personalization"]')?.click();}
  if(action==='privacy')window.toast?.('Privacy details: profile and chat history stay in this browser.');
 }));
 paint();
})();
