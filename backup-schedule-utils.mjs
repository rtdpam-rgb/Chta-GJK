const DEFAULTS = Object.freeze({
  enabled: false,
  frequency: 'weekly',
  time: '20:00',
  day: 1,
  lastReminderAt: 0
});

export function normalizeBackupSchedule(value) {
  const source = value && typeof value === 'object' && !Array.isArray(value) ? value : {};
  return {
    enabled: source.enabled === true,
    frequency: source.frequency === 'daily' ? 'daily' : 'weekly',
    time: typeof source.time === 'string' && /^(?:[01]\d|2[0-3]):[0-5]\d$/.test(source.time) ? source.time : DEFAULTS.time,
    day: Number.isInteger(source.day) && source.day >= 0 && source.day <= 6 ? source.day : DEFAULTS.day,
    lastReminderAt: Number.isFinite(source.lastReminderAt) && source.lastReminderAt >= 0 ? source.lastReminderAt : 0
  };
}

function occurrenceOn(date, schedule) {
  const [hours, minutes] = schedule.time.split(':').map(Number);
  const occurrence = new Date(date);
  occurrence.setHours(hours, minutes, 0, 0);
  return occurrence;
}

export function getNextBackupReminderAt(value, from = new Date()) {
  const schedule = normalizeBackupSchedule(value);
  const next = occurrenceOn(from, schedule);
  if (schedule.frequency === 'daily') {
    if (next <= from) next.setDate(next.getDate() + 1);
  } else {
    let delta = (schedule.day - next.getDay() + 7) % 7;
    if (delta === 0 && next <= from) delta = 7;
    next.setDate(next.getDate() + delta);
  }
  return next;
}

export function getDueBackupReminderAt(value, now = new Date()) {
  const schedule = normalizeBackupSchedule(value);
  const due = occurrenceOn(now, schedule);
  if (due > now) due.setDate(due.getDate() - (schedule.frequency === 'daily' ? 1 : 7));
  if (schedule.frequency === 'weekly') {
    const delta = (due.getDay() - schedule.day + 7) % 7;
    due.setDate(due.getDate() - delta);
  }
  return due;
}

export function shouldShowBackupReminder(value, now = new Date()) {
  const schedule = normalizeBackupSchedule(value);
  if (!schedule.enabled) return false;
  const dueAt = getDueBackupReminderAt(schedule, now);
  if (dueAt.getTime() > now.getTime()) return false;
  if (schedule.lastReminderAt === 0) {
    return dueAt.getFullYear() === now.getFullYear()
      && dueAt.getMonth() === now.getMonth()
      && dueAt.getDate() === now.getDate();
  }
  return dueAt.getTime() > schedule.lastReminderAt;
}
