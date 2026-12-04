/* Chta GJK — local history of user-message edits. */
import { keepDialogFocus } from './dialog-utils.mjs';
import { isRelevantStorageEvent, removeItemAfterSuccessfulWrite } from './storage-utils.mjs';

(() => {
  'use strict';
  const KEY = 'chta-gjk-message-versions-v1';
  const messages = document.querySelector('#messages');
  const trigger = document.querySelector('#messageVersionsOpen');
  if (!messages || !trigger) return;
  const read = () => { try { const value = JSON.parse(localStorage.getItem(KEY) || '[]'); return Array.isArray(value) ? value : []; } catch { return []; } };
  const write = items => { try { localStorage.setItem(KEY, JSON.stringify(items.slice(-300))); return true; } catch { notify('Version history storage is full'); return false; } };
  function notify(message) { const toast = document.querySelector('#toast'); if (!toast) return; toast.textContent = message; toast.classList.remove('hidden'); clearTimeout(notify.timer); notify.timer = setTimeout(() => toast.classList.add('hidden'), 2500); }
  const dialog = document.createElement('section');
  dialog.className = 'message-versions-dialog'; dialog.hidden = true; dialog.setAttribute('role','dialog'); dialog.setAttribute('aria-modal','true'); dialog.setAttribute('aria-labelledby','messageVersionsTitle');
  dialog.innerHTML = '<div class="message-versions-card"><header><div><h2 id="messageVersionsTitle">Message version history</h2><p>Previous versions of your edited messages are saved on this device.</p><label class="message-archive-search-label" for="messageVersionsSearch">Search saved versions</label><input id="messageVersionsSearch" class="message-archive-search" type="search" placeholder="Search message text…" autocomplete="off"></div><button type="button" data-version-close aria-label="Close version history">×</button></header><div class="message-versions-list" aria-live="polite"></div><footer><button type="button" data-version-clear class="version-clear">Clear history</button><button type="button" data-version-close>Close</button></footer></div>';
  document.body.append(dialog);
  const list = dialog.querySelector('.message-versions-list');
  const search = dialog.querySelector('#messageVersionsSearch');
  function count() { const n=read().length; trigger.dataset.versionCount=String(n); trigger.title='Message versions ('+n+')'; trigger.setAttribute('aria-label','Message version history, '+n+' saved versions'); }
  function render() {
    const items=read();
    const query=search.value.trim().toLocaleLowerCase();
    const filtered=items.filter(item=>!query||(String(item.text||'')+' '+String(item.savedAt||'')).toLocaleLowerCase().includes(query));
    list.replaceChildren();
    if(!items.length){const empty=document.createElement('p');empty.className='message-versions-empty';empty.textContent='No edited message versions yet. Edit a message to save its previous version here.';list.append(empty);}
    else if(!filtered.length){const empty=document.createElement('p');empty.className='message-versions-empty';empty.textContent='No saved versions match your search.';list.append(empty);}
    filtered.slice().reverse().forEach(item=>{
      const card=document.createElement('article');card.className='message-version-item';
      const body=document.createElement('p');body.textContent=item.text;
      const meta=document.createElement('small');meta.textContent='Saved '+new Date(item.savedAt).toLocaleString();
      const restore=document.createElement('button');restore.type='button';restore.textContent='Restore as message';restore.dataset.versionRestore=item.id;
      const remove=document.createElement('button');remove.type='button';remove.textContent='Remove';remove.dataset.versionRemove=item.id;
      const copy=document.createElement('button');copy.type='button';copy.textContent='Copy';copy.dataset.versionCopy=item.id;
      const actions=document.createElement('div');actions.className='message-version-actions';actions.append(copy,restore,remove);
      card.append(body,meta,actions);list.append(card);
    });
    count();
  }
  function open(){render();dialog.hidden=false;search.focus();}
  function close(){dialog.hidden=true;trigger.focus();}
  trigger.addEventListener('click',open);
  search.addEventListener('input',render);
  dialog.addEventListener('click',async event=>{
    if(event.target===dialog||event.target.closest('[data-version-close]')){close();return;}
    if(event.target.closest('[data-version-clear]')){if(read().length&&window.confirm('Clear all saved message versions?')){write([]);render();notify('Version history cleared');}return;}
    const button=event.target.closest('[data-version-restore],[data-version-remove],[data-version-copy]');if(!button)return;
    const id=button.dataset.versionRestore||button.dataset.versionRemove||button.dataset.versionCopy;
    const items=read(),index=items.findIndex(item=>item.id===id);if(index<0)return;
    const item=items[index];
    if(button.dataset.versionCopy){try{await navigator.clipboard.writeText(item.text);notify('Version copied');}catch{notify('Could not copy this version');}return;}
    if(!removeItemAfterSuccessfulWrite(items,index,write))return;
    if(button.dataset.versionRestore){
      const row=document.createElement('div');row.className='message user';
      const bubble=document.createElement('div');bubble.className='bubble';bubble.textContent=item.text;row.append(bubble);
      const actions=document.createElement('div');actions.className='message-actions';
      [['edit','Edit'],['copy','Copy'],['delete','Delete']].forEach(([action,label])=>{const b=document.createElement('button');b.type='button';b.dataset.messageAction=action;b.textContent=label;actions.append(b);});
      row.append(actions);messages.insertBefore(row,messages.children[Math.min(item.position,messages.children.length)]||null);
      notify('Previous version restored as a message');
    } else notify('Saved version removed');
    render();
  });
  document.addEventListener('keydown',event=>keepDialogFocus(event,dialog,close));
  window.ChtaGJKVersions={save(row){const text=row.querySelector('.bubble')?.textContent||'';if(!text.trim())return;const items=read();items.push({id:globalThis.crypto?.randomUUID?.()||'version-'+Date.now()+'-'+Math.random().toString(36).slice(2),text,position:Array.prototype.indexOf.call(messages.children,row),savedAt:new Date().toISOString()});if(write(items)){count();notify('Previous message version saved');}},refresh(){count();if(!dialog.hidden)render();}};
  window.addEventListener('storage', event => {
    if (!isRelevantStorageEvent(event, KEY)) return;
    count();
    if (!dialog.hidden) render();
  });
  count();
})();
