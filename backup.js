/* Chta GJK v1.3 — portable local chat backups and device transfer packs */
(() => {
  const hint = document.querySelector('.composer-hint');
  if (!hint) return;
  const controls = document.createElement('span');
  controls.className = 'backup-controls';
  controls.innerHTML = '<button type="button" id="exportChats" title="Download a backup of all local chats">Backup ↓</button><button type="button" id="importChats" title="Restore chats from a Chta GJK backup">Restore ↑</button><button type="button" id="showAutoBackups" title="Browse, download, restore, and delete local snapshots">Backup History</button><button type="button" id="deviceTransfer" title="Create a verified file to move chats to another device">Export Transfer ⇄</button><button type="button" id="importTransfer" title="Import a transfer pack received from another device">Import Transfer ↑</button><button type="button" id="exportEncrypted" title="Encrypt a backup with a passphrase">Encrypted Backup 🔒</button><button type="button" id="importEncrypted" title="Decrypt and restore a protected backup">Import Encrypted 🔓</button><button type="button" id="verifyBackup" title="Check a backup file without importing it">Verify Backup ✓</button><input id="verifyBackupFile" type="file" accept="application/json,.json" hidden><input id="encryptedBackupFile" type="file" accept="application/json,.json" hidden><div id="autoBackupHistory" class="auto-backup-history" hidden></div><input id="backupFile" type="file" accept="application/json,.json" hidden><input id="transferFile" type="file" accept="application/json,.json" hidden>';
  hint.append(controls);
  const fileInput = controls.querySelector('#backupFile');
  const transferInput = controls.querySelector('#transferFile');
  const encryptedInput = controls.querySelector('#encryptedBackupFile');
  const notify = message => {
    const toast = document.querySelector('#toast');
    if (toast) { toast.textContent = message; toast.classList.remove('hidden'); setTimeout(() => toast.classList.add('hidden'), 2600); }
  };
  const downloadJson = (data, filename) => {
    const url = URL.createObjectURL(new Blob([JSON.stringify(data, null, 2)], {type:'application/json;charset=utf-8'}));
    const link = document.createElement('a'); link.href = url; link.download = filename;
    document.body.append(link); link.click(); link.remove(); setTimeout(() => URL.revokeObjectURL(url), 1000);
  };
  controls.querySelector('#exportChats').addEventListener('click', () => {
    const api = window.ChtaGJKHistory;
    if (!api) { notify('Chat history is not ready yet'); return; }
    try { downloadJson(api.exportData(), 'chta-gjk-backup-' + new Date().toISOString().slice(0,10) + '.json'); notify('Chat backup downloaded'); }
    catch (_) { notify('Could not create backup'); }
  });
  controls.querySelector('#importChats').addEventListener('click', () => fileInput.click());
  const historyPanel = controls.querySelector('#autoBackupHistory');
  const formatSize = bytes => bytes < 1024 ? bytes + ' B' : (bytes / 1024).toFixed(1) + ' KB';
  function refreshAutoBackupHistory() {
    const api = window.ChtaGJKHistory;
    historyPanel.replaceChildren();
    const snapshots = api?.listAutoBackups() || [];
    if (!snapshots.length) { const empty=document.createElement('p'); empty.textContent='No automatic snapshots yet.'; historyPanel.append(empty); return; }
    snapshots.forEach(snapshot => {
      const row=document.createElement('div'); row.className='auto-backup-row';
      const details=document.createElement('span');
      details.textContent=new Date(snapshot.createdAt).toLocaleString()+' · '+snapshot.chatCount+' chats · '+snapshot.folderCount+' folders · '+formatSize(snapshot.size);
      const actions=document.createElement('span'); actions.className='auto-backup-actions';
      const restore=document.createElement('button'); restore.type='button'; restore.textContent='Restore';
      restore.addEventListener('click',()=>{
        if(!window.confirm('Restore this snapshot?\n\n'+details.textContent+'\n\nYour current chat list will be replaced. A safety snapshot will be kept first.'))return;
        const count=api.restoreAutoBackup(snapshot.id);
        notify(count?count+' chat(s) restored':'Snapshot could not be restored'); refreshAutoBackupHistory();
      });
      const download=document.createElement('button'); download.type='button'; download.textContent='Download';
      download.addEventListener('click',()=>{
        const data=api.getAutoBackupData(snapshot.id); if(!data){notify('Snapshot is unavailable');return;}
        downloadJson(data,'chta-gjk-auto-backup-'+new Date(snapshot.createdAt).toISOString().replace(/[:.]/g,'-')+'.json'); notify('Snapshot downloaded');
      });
      const remove=document.createElement('button'); remove.type='button'; remove.textContent='Delete';
      remove.addEventListener('click',()=>{
        if(!window.confirm('Delete this automatic snapshot? This cannot be undone.'))return;
        notify(api.deleteAutoBackup(snapshot.id)?'Snapshot deleted':'Could not delete snapshot');refreshAutoBackupHistory();
      });
      actions.append(restore,download,remove);row.append(details,actions);historyPanel.append(row);
    });
  }
  controls.querySelector('#showAutoBackups').addEventListener('click',()=>{
    historyPanel.hidden=!historyPanel.hidden;
    if(!historyPanel.hidden)refreshAutoBackupHistory();
  });
  async function importPayload(payload, label='backup') {
    const api=window.ChtaGJKHistory;
    if(!api)throw new Error('Chat history is not ready yet');
    const metadata=api.inspectImportData(payload);
    if(!metadata)throw new Error('This file is not a valid Chta GJK backup or its version is unsupported.');
    const preview=api.previewImportData(payload);
    if(!preview)throw new Error('This file is not a valid Chta GJK backup.');
    const details=[
      metadata.kind+(metadata.version?' (v'+metadata.version+')':''),
      metadata.exportedAt?'Created: '+new Date(metadata.exportedAt).toLocaleString():'Created date: unavailable',
      metadata.chatCount+' chat(s) in file',metadata.folderCount+' folder(s) in file',
      preview.importableChats+' new chat(s)',preview.duplicateChats+' duplicate(s) skipped',
      preview.newFolders+' new folder(s)',preview.invalidChats+' invalid chat(s) skipped'
    ];
    if(preview.limited)details.push('Only the first 500 chats can be imported');
    if(!preview.importableChats&&!preview.newFolders){notify('No new chats or folders found in this '+label);return;}
    if(!window.confirm('Import preview\n\n'+details.join('\n')+'\n\nContinue?'))return;
    const added=api.importData(payload);
    notify(added?added+' chat'+(added===1?'':'s')+' restored':'No new chats found in this backup');
  }
  fileInput.addEventListener('change', async () => {
    const file=fileInput.files?.[0]; fileInput.value=''; if(!file)return;
    if(file.size>5*1024*1024){notify('Backup file is too large (5 MB maximum)');return;}
    try { await importPayload(JSON.parse(await file.text())); }
    catch(error){notify(error.message||'Could not read this backup file');}
  });
  controls.querySelector('#deviceTransfer').addEventListener('click', async () => {
    const api=window.ChtaGJKHistory;
    if(!api){notify('Chat history is not ready yet');return;}
    try {
      const {createTransferPack}=await import('./transfer-utils.mjs');
      const pack=await createTransferPack(api.exportData());
      downloadJson(pack,'chta-gjk-device-transfer-'+new Date().toISOString().slice(0,10)+'.json');
      notify('Verified transfer pack downloaded. Move this file to your other device.');
    } catch(error) { notify(error.message||'Could not create transfer pack'); }
  });
  transferInput.addEventListener('change', async () => {
    const file=transferInput.files?.[0]; transferInput.value=''; if(!file)return;
    if(file.size>5*1024*1024){notify('Transfer file is too large (5 MB maximum)');return;}
    try {
      const {inspectTransferPack}=await import('./transfer-utils.mjs');
      const pack=JSON.parse(await file.text());
      if(!await inspectTransferPack(pack))throw new Error('Transfer pack failed its integrity check or uses an unsupported version.');
      await importPayload(pack.backup,'transfer pack');
    } catch(error) { notify(error.message||'Could not read this transfer pack'); }
  });
  controls.querySelector('#importTransfer').addEventListener('click', () => transferInput.click());

  controls.querySelector('#exportEncrypted').addEventListener('click', async () => {
    const api=window.ChtaGJKHistory;
    if(!api){notify('Chat history is not ready yet');return;}
    const passphrase=window.prompt('Create an encryption passphrase (at least 8 characters). Keep it safe — it cannot be recovered.');
    if(passphrase===null)return;
    const confirmation=window.prompt('Enter the same passphrase again to confirm.');
    if(confirmation===null)return;
    if(passphrase!==confirmation){notify('Passphrases do not match');return;}
    try {
      const {encryptBackup}=await import('./encrypted-backup-utils.mjs');
      const envelope=await encryptBackup(api.exportData(),passphrase);
      downloadJson(envelope,'chta-gjk-encrypted-backup-'+new Date().toISOString().slice(0,10)+'.json');
      notify('Encrypted backup downloaded. Remember your passphrase.');
    } catch(error) { notify(error.message||'Could not encrypt backup'); }
  });
  controls.querySelector('#importEncrypted').addEventListener('click',()=>encryptedInput.click());
  encryptedInput.addEventListener('change',async()=>{
    const file=encryptedInput.files?.[0];encryptedInput.value='';if(!file)return;
    if(file.size>5*1024*1024){notify('Encrypted backup is too large (5 MB maximum)');return;}
    const passphrase=window.prompt('Enter the passphrase for this encrypted backup.');
    if(passphrase===null)return;
    try {
      const {decryptBackup}=await import('./encrypted-backup-utils.mjs');
      const backup=await decryptBackup(JSON.parse(await file.text()),passphrase);
      await importPayload(backup,'encrypted backup');
    } catch(error) { notify(error.message||'Could not decrypt backup'); }
  });

  const verifyInput=controls.querySelector('#verifyBackupFile');
  controls.querySelector('#verifyBackup').addEventListener('click',()=>verifyInput.click());
  verifyInput.addEventListener('change',async()=>{
    const file=verifyInput.files?.[0];verifyInput.value='';if(!file)return;
    if(file.size>5*1024*1024){notify('Backup file is too large (5 MB maximum)');return;}
    const api=window.ChtaGJKHistory;
    if(!api){notify('Chat history is not ready yet');return;}
    try {
      const payload=JSON.parse(await file.text());
      let passphrase;
      if(payload?.format==='chta-gjk-encrypted-backup') {
        passphrase=window.prompt('Enter the passphrase to verify this encrypted backup. The file will not be imported.');
        if(passphrase===null)return;
      }
      const [{verifyBackupPayload},{inspectTransferPack},{decryptBackup}]=await Promise.all([
        import('./backup-verifier.mjs'),
        import('./transfer-utils.mjs'),
        import('./encrypted-backup-utils.mjs')
      ]);
      const result=await verifyBackupPayload(payload,{
        inspectImportData:api.inspectImportData,
        inspectTransferPack,
        decryptBackup,
        passphrase
      });
      if(!result.valid) {
        notify(result.requiresPassphrase?'A passphrase is required to verify this encrypted backup.':'Backup verification failed: '+result.reason);
        return;
      }
      const meta=result.metadata;
      notify('Backup verified ✓ '+result.type+' · '+meta.chatCount+' chats · '+meta.folderCount+' folders');
    } catch(error) { notify(error.message||'Could not verify this backup file'); }
  });
})();
