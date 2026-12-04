/* Chta GJK v3.26 — local backup reminders.
 * Browser timers are best-effort: the app must be open for reminders to fire.
 * Passphrases are never stored. A reminder opens the existing encrypted-export flow.
 */
(() => {
  const KEY = 'chta-gjk-backup-schedule-v1';
  const hint = document.querySelector('.composer-hint');
  if (!hint || document.querySelector('#backupScheduler')) return;

  const root = document.createElement('span');
  root.className = 'backup-scheduler';
  root.id = 'backupScheduler';
  root.innerHTML = '<button type="button" id="backupScheduleToggle" aria-expanded="false">⏱ Backup schedule</button><section id="backupSchedulePanel" hidden aria-label="Backup reminder schedule"><label>Frequency <select id="backupScheduleFrequency"><option value="daily">Daily</option><option value="weekly">Weekly</option></select></label><label>Time <input id="backupScheduleTime" type="time" value="20:00"></label><label id="backupScheduleDayWrap">Day <select id="backupScheduleDay"><option value="1">Monday</option><option value="2">Tuesday</option><option value="3">Wednesday</option><option value="4">Thursday</option><option value="5">Friday</option><option value="6">Saturday</option><option value="0">Sunday</option></select></label><label class="backup-schedule-enabled"><input id="backupScheduleEnabled" type="checkbox"> Enable reminders</label><p id="backupScheduleStatus" role="status" aria-live="polite"></p><small>Reminders run only while Chta GJK is open. Your passphrase is never saved. Use Encrypted Backup when reminded.</small><button type="button" id="backupScheduleSave">Save schedule</button></section>';
  hint.append(root);

  const $ = selector => root.querySelector(selector);
  const panel = $('#backupSchedulePanel');
  const status = $('#backupScheduleStatus');
  const defaults = {enabled:false,frequency:'weekly',time:'20:00',day:1,lastReminderAt:0};
  let settings = load();
  let timer = 0;

  function load() {
    try {
      const value = JSON.parse(localStorage.getItem(KEY) || 'null');
      if (!value || typeof value !== 'object') return {...defaults};
      return {
        ...defaults,
        enabled: value.enabled === true,
        frequency: value.frequency === 'daily' ? 'daily' : 'weekly',
        time: /^([01]\\d|2[0-3]):[0-5]\\d$/.test(value.time) ? value.time : defaults.time,
        day: Number.isInteger(value.day) && value.day >= 0 && value.day <= 6 ? value.day : defaults.day,
        lastReminderAt: Number.isFinite(value.lastReminderAt) ? value.lastReminderAt : 0
      };
    } catch (_) { return {...defaults}; }
  }

  function render() {
    $('#backupScheduleFrequency').value = settings.frequency;
    $('#backupScheduleTime').value = settings.time;
    $('#backupScheduleDay').value = String(settings.day);
    $('#backupScheduleEnabled').checked = settings.enabled;
    $('#backupScheduleDayWrap').hidden = settings.frequency !== 'weekly';
    status.textContent = settings.enabled ? 'Reminder enabled · ' + settings.frequency + ' at ' + settings.time : 'Reminders are off';
  }

  function nextOccurrence(from = new Date()) {
    const [hours, minutes] = settings.time.split(':').map(Number);
    const next = new Date(from);
    next.setHours(hours, minutes, 0, 0);
    if (settings.frequency === 'weekly') {
      let delta = (settings.day - next.getDay() + 7) % 7;
      if (delta === 0 && next <= from) delta = 7;
      next.setDate(next.getDate() + delta);
    } else if (next <= from) next.setDate(next.getDate() + 1);
    return next;
  }

  function showReminder() {
    settings.lastReminderAt = Date.now();
    try { localStorage.setItem(KEY, JSON.stringify(settings)); } catch (_) {}
    const message = 'It is time to create your encrypted Chta GJK backup.';
    status.textContent = message;
    const encryptedButton = document.querySelector('#exportEncrypted');
    if (typeof Notification !== 'undefined' && Notification.permission === 'granted') {
      const notice = new Notification('Chta GJK backup reminder', {body:message, tag:'chta-gjk-backup-reminder'});
      notice.onclick = () => { window.focus(); encryptedButton?.click(); notice.close(); };
    } else {
      window.alert(message + '\\n\\nChoose “Encrypted Backup” in the toolbar to create it.');
      encryptedButton?.focus();
    }
    arm();
  }

  function checkDue() {
    if (!settings.enabled) return;
    const now = new Date();
    const [hours, minutes] = settings.time.split(':').map(Number);
    const due = now.getHours() === hours && now.getMinutes() === minutes;
    const dayMatches = settings.frequency === 'daily' || now.getDay() === settings.day;
    const alreadyShownToday = new Date(settings.lastReminderAt).toDateString() === now.toDateString();
    if (due && dayMatches && !alreadyShownToday) showReminder();
  }

  function arm() {
    clearInterval(timer);
    if (settings.enabled) timer = window.setInterval(checkDue, 20_000);
  }

  $('#backupScheduleToggle').addEventListener('click', () => {
    panel.hidden = !panel.hidden;
    $('#backupScheduleToggle').setAttribute('aria-expanded', String(!panel.hidden));
  });
  $('#backupScheduleFrequency').addEventListener('change', event => {
    settings.frequency = event.target.value;
    $('#backupScheduleDayWrap').hidden = settings.frequency !== 'weekly';
  });
  $('#backupScheduleSave').addEventListener('click', async () => {
    settings.frequency = $('#backupScheduleFrequency').value;
    settings.time = $('#backupScheduleTime').value;
    settings.day = Number($('#backupScheduleDay').value);
    settings.enabled = $('#backupScheduleEnabled').checked;
    if (!/^([01]\\d|2[0-3]):[0-5]\\d$/.test(settings.time)) {
      status.textContent = 'Choose a valid reminder time.';
      return;
    }
    if (settings.enabled && typeof Notification !== 'undefined' && Notification.permission === 'default') {
      try { await Notification.requestPermission(); } catch (_) {}
    }
    try { localStorage.setItem(KEY, JSON.stringify(settings)); }
    catch (_) { status.textContent = 'Could not save this schedule in local storage.'; return; }
    render();
    arm();
    if (settings.enabled) status.textContent += ' · Next: ' + nextOccurrence().toLocaleString();
  });

  document.addEventListener('visibilitychange', () => { if (!document.hidden) checkDue(); });
  window.addEventListener('focus', checkDue);
  render();
  arm();
})();