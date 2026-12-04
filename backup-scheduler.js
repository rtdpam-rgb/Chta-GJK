import { normalizeBackupSchedule, getNextBackupReminderAt, getDueBackupReminderAt, shouldShowBackupReminder } from './backup-schedule-utils.mjs';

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
  root.innerHTML = '<button type="button" id="backupScheduleToggle" aria-expanded="false">⏱ Backup schedule</button><section id="backupSchedulePanel" hidden aria-label="Backup reminder schedule"><label>Frequency<select id="backupScheduleFrequency"><option value="daily">Daily</option><option value="weekly">Weekly</option></select></label><label>Time<input id="backupScheduleTime" type="time" value="20:00"></label><label id="backupScheduleDayWrap">Day<select id="backupScheduleDay"><option value="1">Monday</option><option value="2">Tuesday</option><option value="3">Wednesday</option><option value="4">Thursday</option><option value="5">Friday</option><option value="6">Saturday</option><option value="0">Sunday</option></select></label><label class="backup-schedule-enabled"><input id="backupScheduleEnabled" type="checkbox"> Enable reminders</label><p id="backupScheduleStatus" role="status" aria-live="polite"></p><button type="button" id="backupScheduleNotifications">Enable device notifications</button><button type="button" id="backupScheduleTestNotification" disabled>Send test notification</button><small>Reminders work only while Chta GJK is open. Your passphrase is never saved. Use Encrypted Backup when reminded.</small><button type="button" id="backupScheduleSave">Save schedule</button></section>';
  hint.append(root);

  const $ = selector => root.querySelector(selector);
  const panel = $('#backupSchedulePanel');
  const status = $('#backupScheduleStatus');
  const notificationButton = $('#backupScheduleNotifications');
  const testNotificationButton = $('#backupScheduleTestNotification');
  let settings = load();
  let timer = null;

  function load() {
    try { return normalizeBackupSchedule(JSON.parse(localStorage.getItem(KEY) || 'null')); }
    catch (_) { return normalizeBackupSchedule(null); }
  }

  function persist() {
    try { localStorage.setItem(KEY, JSON.stringify(settings)); return true; }
    catch (_) { status.textContent = 'Could not save settings. Browser storage may be unavailable.'; return false; }
  }

  function updateNotificationControl() {
    const supported = 'Notification' in window && window.isSecureContext;
    notificationButton.hidden = !supported;
    if (!supported) return;
    notificationButton.textContent = Notification.permission === 'granted'
      ? 'Device notifications enabled'
      : Notification.permission === 'denied' ? 'Notifications blocked in browser settings' : 'Enable device notifications';
    notificationButton.disabled = Notification.permission !== 'default';
    testNotificationButton.disabled = Notification.permission !== 'granted';
    testNotificationButton.textContent = Notification.permission === 'granted' ? 'Send test notification' : 'Enable notifications to test';
  }

  function updateForm() {
    $('#backupScheduleFrequency').value = settings.frequency;
    $('#backupScheduleTime').value = settings.time;
    $('#backupScheduleDay').value = String(settings.day);
    $('#backupScheduleEnabled').checked = settings.enabled;
    $('#backupScheduleDayWrap').hidden = settings.frequency !== 'weekly';
    updateNotificationControl();
    updateStatus();
  }

  function updateStatus() {
    if (!settings.enabled) { status.textContent = 'Reminders are off.'; return; }
    const next = getNextBackupReminderAt(settings, new Date());
    status.textContent = 'Next reminder: ' + next.toLocaleString([], {weekday:'short', month:'short', day:'numeric', hour:'numeric', minute:'2-digit'});
  }

  function openEncryptedBackup() {
    const button = document.querySelector('#exportEncrypted');
    if (button) { button.click(); return; }
    status.textContent = 'Open Backup → Encrypted Backup to create a protected copy.';
    window.alert('Time to create your encrypted Chta GJK backup. Open Backup → Encrypted Backup.');
  }

  function openEncryptedBackupWhenReady(attempt = 0) {
    const button = document.querySelector('#exportEncrypted');
    if (button) { button.click(); return; }
    if (attempt < 20) {
      window.setTimeout(() => openEncryptedBackupWhenReady(attempt + 1), 250);
      return;
    }
    openEncryptedBackup();
  }

  async function showDeviceNotification(message, title = 'Chta GJK backup reminder', tag = 'chta-gjk-backup-reminder') {
    if (!('Notification' in window) || Notification.permission !== 'granted') return false;
    try {
      if ('serviceWorker' in navigator) {
        const registration = await navigator.serviceWorker.ready;
        if (registration.showNotification) {
          await registration.showNotification(title, {
            body: message, tag,
            icon: './assets/app-icon.svg', badge: './assets/brand-mark.svg',
            data: {action:'open-encrypted-backup'}
          });
          return true;
        }
      }
      const notification = new Notification(title, {body:message,tag});
      notification.onclick = () => { window.focus(); openEncryptedBackup(); notification.close(); };
      return true;
    } catch (_) { return false; }
  }

  async function deliverReminder() {
    settings.lastReminderAt = getDueBackupReminderAt(settings, new Date()).getTime();
    persist();
    const message = 'It is time to create your encrypted Chta GJK backup.';
    if (!await showDeviceNotification(message)) window.alert(message);
    updateStatus();
  }

  function checkReminder() {
    settings = load();
    if (!shouldShowBackupReminder(settings, new Date())) { updateStatus(); return; }
    void deliverReminder();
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

  notificationButton.addEventListener('click', async () => {
    if (!('Notification' in window) || !window.isSecureContext) {
      status.textContent = 'Device notifications are not supported in this browser context.';
      return;
    }
    try {
      const permission = await Notification.requestPermission();
      updateNotificationControl();
      status.textContent = permission === 'granted' ? 'Device notifications enabled.'
        : permission === 'denied' ? 'Notifications were blocked. You can change this in browser or app settings.'
        : 'Notification permission was not changed.';
    } catch (_) { status.textContent = 'Could not request notification permission in this browser.'; }
  });

  testNotificationButton.addEventListener('click', async () => {
    if (!('Notification' in window) || Notification.permission !== 'granted') {
      status.textContent = 'Enable device notifications first, then send a test.';
      updateNotificationControl();
      return;
    }
    const delivered = await showDeviceNotification(
      'Notifications are working. Tap this to open Encrypted Backup.',
      'Chta GJK notification test',
      'chta-gjk-backup-test'
    );
    status.textContent = delivered ? 'Test notification sent. Tap it to open Encrypted Backup.' : 'Could not send a test notification. Check your device notification settings.';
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
    if (changed || (next.enabled && !settings.enabled)) next.lastReminderAt = Date.now();
    settings = next;
    if (!persist()) return;
    updateForm();
    startTimer();
    status.textContent = settings.enabled ? 'Backup reminder schedule saved.' : 'Backup reminders turned off.';
  });

  if ('serviceWorker' in navigator) {
    navigator.serviceWorker.addEventListener('message', event => {
      if (event.data?.type === 'CHTA_GJK_OPEN_ENCRYPTED_BACKUP') openEncryptedBackup();
    });
  }
  window.addEventListener('focus', checkReminder);
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible') checkReminder();
  });
  updateForm();
  startTimer();

  // A notification can be tapped when no app window exists. The service worker
  // launches this URL and we open the encrypted-backup flow after the UI loads.
  const launchUrl = new URL(window.location.href);
  if (launchUrl.searchParams.get('backupReminder') === '1') {
    launchUrl.searchParams.delete('backupReminder');
    window.history.replaceState({}, '', launchUrl.pathname + launchUrl.search + launchUrl.hash);
    openEncryptedBackupWhenReady();
  }
})();
