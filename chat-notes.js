/* Chta GJK v1.25 — per-conversation private notes. */
(()=>{'use strict';
const $=s=>document.querySelector(s),modal=$('#chatNotesModal'),input=$('#chatNotesInput'),history=()=>window.ChtaGJKHistory;
if(!modal||!input)return;
let activeId='',timer=null,loading=false;
const status=t=>{const el=$('#chatNotesStatus');if(el)el.textContent=t};
const updateCount=()=>{$('#chatNotesLength').textContent=input.value.length+' / 5000'};
function save(){if(loading||!activeId)return;const ok=history()?.setChatNotes(activeId,input.value);status(ok?'Saved locally':'Could not save notes');updateCount()}
function load(){activeId=history()?.getActiveChatId()||'';loading=true;input.value=activeId?(history()?.getChatNotes(activeId)||''):'';loading=false;status(activeId?'Saved locally':'Create or select a chat to add notes');input.disabled=!activeId;updateCount()}
function open(){load();modal.classList.remove('hidden');$('#overlay')?.classList.remove('hidden');input.focus()}
function close(){clearTimeout(timer);save();modal.classList.add('hidden');if(!document.querySelector('.modal:not(.hidden)')&&!document.querySelector('#gjkWorkspace:not(.hidden)'))$('#overlay')?.classList.add('hidden')}
$('#openChatNotes')?.addEventListener('click',open);$('#closeChatNotes')?.addEventListener('click',close);
input.addEventListener('input',()=>{updateCount();status('Saving…');clearTimeout(timer);timer=setTimeout(save,300)});
$('#overlay')?.addEventListener('click',()=>{if(!modal.classList.contains('hidden'))close()});
document.addEventListener('keydown',e=>{if(e.key==='Escape'&&!modal.classList.contains('hidden'))close()});
document.addEventListener('click',e=>{if(e.target.closest('.history-item[data-chat-id]')&&!modal.classList.contains('hidden')){clearTimeout(timer);save();setTimeout(load,0)}});
})();
