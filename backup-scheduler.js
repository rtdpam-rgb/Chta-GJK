import { normalizeBackupSchedule, getNextBackupReminderAt, shouldShowBackupReminder } from './backup-schedule-utils.mjs';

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
  let settings = load();
  let timer = 0;

  function load() {
    try { return normalizeBackupSchedule(JSON.parse(localStorage.getItem(KEY) || 'null')); }
    catch (_) { return normalizeBackupSchedule(null); }
  }
;