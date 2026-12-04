import test from 'node:test';
import assert from 'node:assert/strict';
import {
  normalizeBackupSchedule,
  getNextBackupReminderAt,
  getDueBackupReminderAt,
  shouldShowBackupReminder
} from '../backup-schedule-utils.mjs';

test('normalizes invalid or untrusted schedule values safely', () => {
  assert.deepEqual(normalizeBackupSchedule({enabled:1,frequency:'monthly',time:'99:99',day:9,lastReminderAt:-1}), {
    enabled:false, frequency:'weekly', time:'20:00', day:1, lastReminderAt:0
  });
});

test('computes the next daily reminder today when its time is still ahead', () => {
  const from = new Date(2026, 11, 4, 8, 30);
  const next = getNextBackupReminderAt({frequency:'daily',time:'09:15'}, from);
  assert.equal(next.getFullYear(), 2026);
  assert.equal(next.getMonth(), 11);
  assert.equal(next.getDate(), 4);
  assert.equal(next.getHours(), 9);
  assert.equal(next.getMinutes(), 15);
});

test('moves a daily reminder to tomorrow after its time has passed', () => {
  const from = new Date(2026, 11, 4, 9, 16);
  const next = getNextBackupReminderAt({frequency:'daily',time:'09:15'}, from);
  assert.equal(next.getDate(), 5);
  assert.equal(next.getHours(), 9);
  assert.equal(next.getMinutes(), 15);
});

test('computes weekly reminders and rolls forward when today has passed', () => {
  const friday = new Date(2026, 11, 4, 10, 0);
  const next = getNextBackupReminderAt({frequency:'weekly',day:1,time:'09:00'}, friday);
  assert.equal(next.getDay(), 1);
  assert.equal(next.getDate(), 7);
  assert.equal(next.getHours(), 9);
});

test('recognizes missed reminders after app resume, without repeating a delivered reminder', () => {
  const now = new Date(2026, 11, 4, 10, 0);
  const schedule = {enabled:true,frequency:'daily',time:'09:00',lastReminderAt:0};
  const due = getDueBackupReminderAt(schedule, now);
  assert.equal(due.getDate(), 4);
  assert.equal(shouldShowBackupReminder(schedule, now), true);
  assert.equal(shouldShowBackupReminder({...schedule,lastReminderAt:due.getTime()}, now), false);
});

test('recognizes a weekly reminder due earlier this week after the app resumes', () => {
  const tuesday = new Date(2026, 11, 8, 10, 0);
  const schedule = {enabled:true,frequency:'weekly',day:1,time:'09:00',lastReminderAt:0};
  const due = getDueBackupReminderAt(schedule, tuesday);
  assert.equal(due.getDay(), 1);
  assert.equal(due.getDate(), 7);
  assert.equal(due.getHours(), 9);
  assert.equal(shouldShowBackupReminder(schedule, tuesday), true);
  assert.equal(shouldShowBackupReminder({...schedule,lastReminderAt:due.getTime()}, tuesday), false);
});

test('does not treat a weekly reminder as due before its scheduled time', () => {
  const mondayMorning = new Date(2026, 11, 7, 8, 59);
  const schedule = {enabled:true,frequency:'weekly',day:1,time:'09:00',lastReminderAt:0};
  assert.equal(shouldShowBackupReminder(schedule, mondayMorning), false);
});

test('does not show disabled or not-yet-due reminders', () => {
  const now = new Date(2026, 11, 4, 8, 0);
  assert.equal(shouldShowBackupReminder({enabled:false,frequency:'daily',time:'09:00'}, now), false);
  assert.equal(shouldShowBackupReminder({enabled:true,frequency:'daily',time:'09:00'}, now), false);
});

test('a never-triggered schedule does not report an old occurrence as due', () => {
  const beforeFirstReminder = new Date(2026, 11, 4, 8, 0);
  assert.equal(shouldShowBackupReminder({enabled:true,frequency:'daily',time:'09:00',lastReminderAt:0}, beforeFirstReminder), false);
});

test('a newly enabled schedule records its activation baseline before the first reminder', () => {
  const enabledAt = new Date(2026, 11, 4, 8, 0);
  const schedule = {enabled:true,frequency:'daily',time:'09:00',lastReminderAt:enabledAt.getTime()};
  assert.equal(shouldShowBackupReminder(schedule, new Date(2026, 11, 4, 8, 59)), false);
  assert.equal(shouldShowBackupReminder(schedule, new Date(2026, 11, 4, 9, 1)), true);
});
