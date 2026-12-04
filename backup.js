/* Chta GJK v1.2 — portable local chat backups */
(() => {
  const hint = document.querySelector('.composer-hint');
  if (!hint) return;
  const controls = document.createElement('span');
  controls.className = 'backup-controls';
  controls.innerHTML = '<button type="button" id="exportChats" title="Download a backup of all local chats">Backup ↓</button><button type="button" id="importChats" title="Restore chats from a Chta GJK backup">Restore ↑</button><button type="button" id="restoreAutoBackup" title="Restore the latest automatic local snapshot">Auto Restore</button><button type="button" id="restoreIndexedDB" title="Recover a verified IndexedDB snapshot">Storage Recover</button><button type="button" id="storageHealth" title="Check recovery snapshot integrity">Storage Health</button><button type="button" id="storageRepair" title="Remove damaged or repeated recovery snapshots">Storage Repair</button><button type="button" id="recoveryHistory" title="Browse and restore an older verified snapshot">Recovery History</button><button type="button" id="recoveryMonitor" title="Check recovery storage automatically">Recovery Monitor</button><input id="backupFile" type="file" accept="application/json,.json" hidden>';
  hint.append(controls);
  const fileInput = controls.querySelector('#backupFile');
  const notify = message => {
    const toast = document.querySelector('#toast');
    if (toast) { toast.textContent = message; toast.classList.remove('hidden'); setTimeout(() => toast.classList.add('hidden'), 2600); }
  };
  const monitorButton = controls.querySelector('#recoveryMonitor');
  let lastMonitorState = '';
  let monitorRunning = false;
  async function runRecoveryMonitor(showHealthy = false) {
    const api = window.ChtaGJKHistory;
    if (!api || monitorRunning) return;
    monitorRunning = true;
    try {
      const result = await api.runRecoveryMonitor();
      if (!result) return;
      const state = result.level + ':' + result.title;
      monitorButton.dataset.state = result.level;
      monitorButton.title = result.title + ' — ' + result.message + ' ' + result.recommendation;
      monitorButton.setAttribute('aria-label', monitorButton.title);
      if (result.level === 'critical' && state !== lastMonitorState) notify('Recovery Monitor: ' + result.message);
      else if (showHealthy && result.level === 'healthy') notify('Recovery Monitor: ' + result.message);
      lastMonitorState = state;
    } catch (_) {
      monitorButton.dataset.state = 'critical';
      monitorButton.title = 'Recovery Monitor could not complete its check.';
    } finally { monitorRunning = false; }
  }
  monitorButton.addEventListener('click', () => runRecoveryMonitor(true));
  runRecoveryMonitor(false);
  const recoveryMonitorTimer = setInterval(() => {
    if (document.visibilityState === 'visible') runRecoveryMonitor(false);
  }, 60_000);
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible') runRecoveryMonitor(false);
  });
  window.addEventListener('pagehide', () => clearInterval(recoveryMonitorTimer), {once:true});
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
  controls.querySelector('#restoreAutoBackup').addEventListener('click', () => {
    const api = window.ChtaGJKHistory;
    if (!api) { notify('Chat history is not ready yet'); return; }
    const snapshots = api.listAutoBackups();
    const latest = snapshots[snapshots.length - 1];
    if (!latest) { notify('No automatic backup is available yet'); return; }
    const date = new Date(latest.createdAt).toLocaleString();
    if (!window.confirm('Restore latest automatic backup?\n\nCreated: ' + date + '\nChats: ' + latest.chatCount + '\n\nYour current chat list will be replaced. A safety snapshot will be kept first.')) return;
    const restored = api.restoreLatestAutoBackup();
    notify(restored ? restored + ' chat(s) restored from automatic backup' : 'Automatic backup could not be restored');
  });
  controls.querySelector('#restoreIndexedDB').addEventListener('click', async () => {
    const api = window.ChtaGJKHistory;
    if (!api) { notify('Chat history is not ready yet'); return; }
    const snapshots = await api.listRecoverySnapshots();
    const latest = snapshots[0];
    if (!latest) { notify('No verified Storage Recovery snapshot is available'); return; }
    if (!window.confirm('Recover from IndexedDB snapshot?\\n\\nCreated: ' + new Date(latest.createdAt).toLocaleString() + '\\nChats: ' + latest.chatCount + '\\n\\nCurrent chats will be replaced. A safety backup will be kept first.')) return;
    const restored = await api.restoreFromIndexedDB();
    notify(restored ? restored + ' chat(s) recovered from Storage Recovery' : 'Storage Recovery could not restore this snapshot');
  });
  controls.querySelector('#storageHealth').addEventListener('click', async () => {
    const api = window.ChtaGJKHistory;
    if (!api) { notify('Chat history is not ready yet'); return; }
    const health = await api.getStorageHealth();
    if (!health.available) { notify('Recovery storage is not available in this browser'); return; }
    const message = health.corruptedSnapshots
      ? `Storage check: ${health.verifiedSnapshots} verified, ${health.corruptedSnapshots} corrupted, ${health.duplicateSnapshots} duplicate snapshot(s).`
      : `Storage check passed: ${health.verifiedSnapshots} verified snapshot(s), no corruption detected.`;
    notify(message);
  });
  controls.querySelector('#storageRepair').addEventListener('click', async () => {
    const api = window.ChtaGJKHistory;
    if (!api) { notify('Chat history is not ready yet'); return; }
    const health = await api.getStorageHealth();
    if (!health.available) { notify('Recovery storage is not available in this browser'); return; }
    if (!health.corruptedSnapshots && !health.duplicateSnapshots && health.totalSnapshots <= 5) {
      notify('Storage is already healthy; no repair is needed'); return;
    }
    if (!window.confirm('Repair recovery storage?\n\nThis removes corrupted, duplicate and excess recovery snapshots. Your chat list and verified unique snapshots are kept.')) return;
    const report = await api.repairRecoveryStorage();
    if (!report.available) { notify('Storage repair could not be completed'); return; }
    notify('Storage repaired: ' + report.removed + ' snapshot(s) removed; ' + report.keepIds.length + ' kept');
  });
  controls.querySelector('#recoveryHistory').addEventListener('click', async () => {
    const api = window.ChtaGJKHistory;
    if (!api) { notify('Chat history is not ready yet'); return; }
    const snapshots = await api.listRecoverySnapshots();
    if (!snapshots.length) { notify('No verified recovery history is available'); return; }
    const [qualityResults, recommendation, timeline] = await Promise.all([
      Promise.all(snapshots.map(snapshot => api.assessRecoverySnapshotQuality(snapshot.id))),
      api.recommendRecoverySnapshot(),
      api.getRecoverySnapshotTimeline()
    ]);
    const timelineById = new Map(timeline.map(item => [item.id, item]));
    const recommendedIndex = recommendation?.recommended
      ? snapshots.findIndex(snapshot => snapshot.id === recommendation.recommended.id) : -1;
    const options = snapshots.map((snapshot, index) => {
      const quality = qualityResults[index];
      const rating = quality ? quality.score + '/100 · ' + quality.label : 'Quality unavailable';
      const badge = index === recommendedIndex ? ' ★ RECOMMENDED' : '';
      const change = timelineById.get(snapshot.id)?.changes;
      const delta = change
        ? ' · Δ chats +' + change.addedChats + '/-' + change.removedChats + ', messages ' + (change.messageDelta >= 0 ? '+' : '') + change.messageDelta + ', folders Δ ' + (change.folderDelta >= 0 ? '+' : '') + change.folderDelta
        : ' · baseline';
      return (index + 1) + '. ' + new Date(snapshot.createdAt).toLocaleString() + ' — ' + snapshot.chatCount + ' chat(s) — ' + rating + delta + badge;
    });
    const recommendationNote = recommendedIndex >= 0
      ? 'Suggested recovery point: option ' + (recommendedIndex + 1) + ' (ranked by quality, freshness and overlap with current chats). This is guidance only; nothing is restored automatically.\n\n'
      : 'No safe recommendation could be calculated; review the verified snapshots manually.\n\n';
    const choice = window.prompt('Verified Recovery History\n\n' + recommendationNote + options.join('\n') + '\n\nEnter the number to restore (Cancel to keep current chats):', String(recommendedIndex >= 0 ? recommendedIndex + 1 : 1));
    if (choice === null) return;
    const selectedIndex = Number.parseInt(choice, 10) - 1;
    if (!Number.isInteger(selectedIndex) || selectedIndex < 0 || selectedIndex >= snapshots.length) {
      notify('Invalid recovery history selection'); return;
    }
    const selected = snapshots[selectedIndex];
    const preview = await api.previewRecoverySnapshot(selected.id);
    if (!preview) { notify('Could not prepare a safe restore preview'); return; }
    const summary = [
      'Current chats: ' + preview.currentChats,
      'Snapshot chats: ' + preview.recoveryChats,
      'Shared chat IDs: ' + preview.sharedChats,
      'Only in current: ' + preview.onlyInCurrent,
      'Only in snapshot: ' + preview.onlyInRecovery,
      'Folders: ' + preview.currentFolders + ' current / ' + preview.recoveryFolders + ' in snapshot',
      'Messages: ' + preview.currentMessages + ' current / ' + preview.recoveryMessages + ' in snapshot'
    ].join('\n');
    const protection = preview.protection || {};
    const ageWarning = protection.requiresTypedConfirmation
      ? '\n\nWARNING: This is an older snapshot. Restoring it may replace newer chats saved in a later recovery snapshot.'
      : '';
    if (!window.confirm('Recovery Preview\n\nSnapshot date: ' + new Date(selected.createdAt).toLocaleString() +
      '\n\n' + summary + ageWarning + '\n\nRestoring replaces your current chats and folders. A safety snapshot will be kept first. Continue?')) return;
    let confirmOlder = false;
    if (protection.requiresTypedConfirmation) {
      const phrase = window.prompt('This snapshot is older than the latest verified recovery snapshot. To continue, type RESTORE exactly. Cancel keeps your current chats.');
      if (phrase !== 'RESTORE') { notify('Older snapshot restore cancelled'); return; }
      confirmOlder = true;
    }
    const restoreButton = controls.querySelector('#recoveryHistory');
    if (restoreButton?.disabled) return;
    if (restoreButton) restoreButton.disabled = true;
    let restored = 0;
    try { restored = await api.restoreRecoverySnapshot(selected.id, {confirmOlder}); }
    finally { if (restoreButton) restoreButton.disabled = false; }
    notify(restored ? restored + ' chat(s) restored from Recovery History' : 'Selected snapshot could not be restored');
  });
  fileInput.addEventListener('change', async () => {
    const file = fileInput.files?.[0];
    fileInput.value = '';
    if (!file) return;
    if (file.size > 5 * 1024 * 1024) { notify('Backup file is too large (5 MB maximum)'); return; }
    try {
      const payload = JSON.parse(await file.text());
      if (!window.ChtaGJKHistory) throw new Error('History manager unavailable');
      const api = window.ChtaGJKHistory;
      const metadata = api.inspectImportData(payload);
      if (!metadata) throw new Error('This file is not a valid Chta GJK backup or its version is unsupported.');
      const preview = api.previewImportData(payload);
      if (!preview) throw new Error('This file is not a valid Chta GJK backup.');
      const details = [
        metadata.kind + (metadata.version ? ' (v' + metadata.version + ')' : ''),
        metadata.exportedAt ? 'Created: ' + new Date(metadata.exportedAt).toLocaleString() : 'Created date: unavailable',
        metadata.chatCount + ' chat(s) in file',
        metadata.folderCount + ' folder(s) in file',
        preview.importableChats + ' new chat(s)',
        preview.duplicateChats + ' duplicate(s) skipped',
        preview.newFolders + ' new folder(s)',
        preview.invalidChats + ' invalid chat(s) skipped'
      ];
      if (preview.limited) details.push('Only the first 500 chats can be imported');
      if (!preview.importableChats && !preview.newFolders) { notify('No new chats or folders found in this backup'); return; }
      if (!window.confirm('Import preview\n\n' + details.join('\n') + '\n\nContinue?')) return;
      const added = api.importData(payload);
      notify(added ? added + ' chat' + (added === 1 ? '' : 's') + ' restored' : 'No new chats found in this backup');
    } catch (error) {
      notify(error.message || 'Could not read this backup file');
    }
  });
})();
