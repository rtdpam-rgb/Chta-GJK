/* Chta GJK v1.2 — portable local chat backups */
(() => {
  const hint = document.querySelector('.composer-hint');
  if (!hint) return;
  const controls = document.createElement('span');
  controls.className = 'backup-controls';
  controls.innerHTML = '<button type="button" id="exportChats" title="Download a backup of all local chats">Backup ↓</button><button type="button" id="importChats" title="Restore chats from a Chta GJK backup">Restore ↑</button><input id="backupFile" type="file" accept="application/json,.json" hidden>';
  hint.append(controls);
  const fileInput = controls.querySelector('#backupFile');
  const notify = message => {
    const toast = document.querySelector('#toast');
    if (toast) { toast.textContent = message; toast.classList.remove('hidden'); setTimeout(() => toast.classList.add('hidden'), 2600); }
  };
  controls.querySelector('#exportChats').addEventListener('click', () => {
    const api = window.ChtaGJKHistory;
    if (!api) { notify('Chat history is not ready yet'); return; }
    try {
      const data = api.exportData();
      const blob = new Blob([JSON.stringify(data, null, 2)], {type:'application/json'});
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = 'chta-gjk-backup-' + new Date().toISOString().slice(0,10) + '.json';
      document.body.append(link); link.click(); link.remove();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
      notify('Chat backup downloaded');
    } catch (_) { notify('Could not create backup'); }
  });
  controls.querySelector('#importChats').addEventListener('click', () => fileInput.click());
  fileInput.addEventListener('change', async () => {
    const file = fileInput.files?.[0];
    fileInput.value = '';
    if (!file) return;
    if (file.size > 5 * 1024 * 1024) { notify('Backup file is too large (5 MB maximum)'); return; }
    try {
      const payload = JSON.parse(await file.text());
      if (!window.ChtaGJKHistory) throw new Error('History manager unavailable');
      const api = window.ChtaGJKHistory;
      const preview = api.previewImportData(payload);
      if (!preview) throw new Error('This file is not a valid Chta GJK backup.');
      const details = [
        preview.importableChats + ' new chat(s)',
        preview.duplicateChats + ' duplicate(s) skipped',
        preview.newFolders + ' new folder(s)',
        preview.duplicateFolders + ' duplicate folder(s) skipped',
        preview.invalidFolders + ' invalid folder(s) skipped',
        preview.invalidChats + ' invalid chat(s) skipped'
      ];
      if (preview.limited) details.push('Only the first 500 chats can be imported');
      if (preview.folderLimitSkipped) details.push(preview.folderLimitSkipped + ' folder(s) skipped by the 100-folder limit');
      if (preview.chatsWithUnrestoredFolder) details.push(preview.chatsWithUnrestoredFolder + ' chat(s) will be restored without their original folder');
      if (preview.chatsWithTrimmedMessages) details.push(preview.chatsWithTrimmedMessages + ' chat(s) will have older or oversized messages shortened/omitted');
      if (preview.messageCharsWillBeTrimmed) details.push(preview.messageCharsWillBeTrimmed.toLocaleString() + ' message character(s) will not be restored due to safety limits');
      if (preview.profileIncluded) details.push('Profile preferences will also be restored');
      if (!preview.importableChats && !preview.newFolders && !preview.profileIncluded) { notify('No new chats, folders or valid profile preferences found in this backup'); return; }
      if (!window.confirm('Import preview\\n\\n' + details.join('\\n') + '\\n\\nContinue?')) return;
      const added = api.importData(payload);
      notify(added ? added + ' chat' + (added === 1 ? '' : 's') + ' restored' : preview.profileIncluded ? 'Profile preferences restored' : 'No new chats found in this backup');
    } catch (error) {
      notify(error.message || 'Could not read this backup file');
    }
  });
})();
