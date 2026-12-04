import { normalizeBackupSchedule, getNextBackupReminderAt, shouldShowBackupReminder } from './backup-schedule-utils.mjs';

/* Chta GJK v3.26 — local backup reminders.
 * Best-effort browser reminders: Chta GJK must remain open.
 * Passphrases are never stored; reminders open the existing encrypted-backup flow.
 */
(() => {
  const KEY = 'chta-gjk-backup-schedule-v1';
  const hint = document.querySelector('.composer-hint');
  if (!hint || document.querySelector('#backupScheduler')) return;

  const root = document.createElement('span');
  root.className = 'backup-scheduler';
  root.id = 'backupScheduler';
  root.innerHTML = '<button type="button" id="backupScheduleToggle" aria-expanded="false">⏱ Backup schedule</button><section id="backupSchedulePanel" hidden aria-label="Backup reminder schedule"><label>Frequency<select id="backupScheduleFrequency"><option value="daily">Daily</option><option value="weekly">Weekly</option></select></label><label>Time<input id="backupScheduleTime" type="time" value="20:00"></label><label id="backupScheduleDayWrap">Day<select id="backupScheduleDay"><option value="1">Monday</option><option value="2">Tuesday</option><option value="3">Wednesday</option><option value="4">Thursday</option><option value="5">Friday</option><option value="6">Saturday</option><option value="0">Sunday</option></select></label><label class="backup-schedule-enabled"><input id="backupScheduleEnabled" type="checkbox"> Enable reminders</label><p id="backupScheduleStatus" role="status" aria-live="polite"></p><small>Reminders work only while Chta GJK is open. Your passphrase is never saved. Use Encrypted Backup when reminded.</small><button type="button" id="backupScheduleSave">Save schedule</button></section>';
  hint.append(root);

  const $ = selector => root.querySelector(selector);
  const panel = $('#backupSchedulePanel');
  const status = $('#backupScheduleStatus');
  let settings = load();
  let timer = null;

  function load() {
    try {
      return normalizeBackupSchedule(JSON.parse(localStorage.getItem(KEY) || 'null'));
    } catch (_) {
      return normalizeBackupSchedule(null);
    }
  }

  function persist() {
    try {
      localStorage.setItem(KEY, JSON.stringify(settings));
      return true;
    } catch (_) {
      status.textContent = 'Could not save settings. Browser storage may be unavailable.';
      return false;
    }
  }

  function updateForm() {
    $('#backupScheduleFrequency').value = settings.frequency;
    $('#backupScheduleTime').value = settings.time;
    $('#backupScheduleDay').value = String(settings.day);
    $('#backupScheduleEnabled').checked = settings.enabled;
    $('#backupScheduleDayWrap').hidden = settings.frequency !== 'weekly';
    updateStatus();
  }

  function updateStatus() {
    if (!settings.enabled) {
      status.textContent = 'Reminders are off.';
      return;
    }
    const next = getNextBackupReminderAt(settings, new Date());
    status.textContent = 'Next reminder: ' + next.toLocaleString([], {weekday:'short', month:'short', day:'numeric', hour:'numeric', minute:'2-digit'});
  }

  function openEncryptedBackup() {
    const button = document.querySelector('#exportEncrypted');
    if (button) {
      button.click();
      return;
    }
    status.textContent = 'Open Backup → Encrypted Backup to create a protected copy.';
    window.alert('Time to create your encrypted Chta GJK backup. Open Backup → Encrypted Backup.');
  }

  function deliverReminder() {
    const dueAt = settings.frequency === 'daily'
      ? getNextBackupReminderAt({...settings, time: settings.time}, new Date(Date.now() - 24 * 60 * 60 * 1000)).getTime()
      : null;
    settings.lastReminderAt = dueAt && dueAt <= Date.now() ? dueAt : Date.now();
    persist();
    const message = 'It is time to create your encrypted Chta GJK backup.';
    if ('Notification' in window && Notification.permission === 'granted') {
      try {
        const notification = new Notification('Chta GJK backup reminder', {body: message, tag: 'chta-gjk-backup-reminder'});
        notification.onclick = () => {
          window.focus();
          openEncryptedBackup();
          notification.close();
        };
      } catch (_) {
        window.alert(message);
      }
    } else {
      window.alert(message);
    }
    updateStatus();
  }

  function checkReminder() {
    settings = load();
    if (!shouldShowBackupReminder(settings, new Date())) {
      updateStatus();
      return;
    }
    deliverReminder();
  }

  function startTimer() {
    if (timer) window.clearInterval(timer);
    timer = window.setInterval(checkReminder, 30 * 1000);
    checkReminder();
  }

  $('#backupScheduleToggle').addEventListener('click', () => {
    panel.hidden = !panel.hidden;
    $('#backupScheduleToggle').setAttribute('aria-expanded', String(!panel.hidden));
    if (!panel.hidden) updateForm();
  });

  $('#backupScheduleFrequency').addEventListener('change', event => {
    $('#backupScheduleDayWrap').hidden = event.target.value !== 'weekly';
  });

  $('#backupScheduleSave').addEventListener('click', () => {
    const next = normalizeBackupSchedule({
      enabled: $('#backupScheduleEnabled').checked,
      frequency: $('#backupScheduleFrequency').value,
      time: $('#backupScheduleTime').value,
      day: Number($('#backupScheduleDay').value),
      lastReminderAt: settings.lastReminderAt
    });
    const changed = next.frequency !== settings.frequency || next.time !== settings.time || next.day !== settings.day;
    if (changed) next.lastReminderAt = 0;
    settings = next;
    if (!persist()) return;
    updateForm();
    startTimer();
    status.textContent = settings.enabled ? 'Backup reminder schedule saved.' : 'Backup reminders turned off.';
  });

  window.addEventListener('focus', checkReminder);
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible') checkReminder();
  });
  updateForm();
  startTimer();
})();
