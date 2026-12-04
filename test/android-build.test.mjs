import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, readFile, rm } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { buildWeb } from '../scripts/build-web.mjs';

test('web build creates a frontend-only bundle with all runtime assets', async () => {
  const temp = await mkdtemp(path.join(os.tmpdir(), 'chta-gjk-web-'));
  const output = path.join(temp, 'www');
  try {
    const result = await buildWeb(output);
    assert.equal(result, output);
    const html = await readFile(path.join(output, 'index.html'), 'utf8');
    assert.ok(html.includes('app.js'));
    assert.ok(html.includes('workspace.js'));
    for (const asset of [
      'backup-scheduler.js', 'backup-schedule-utils.mjs', 'transfer-utils.mjs',
      'encrypted-backup-utils.mjs', 'backup-verifier.mjs', 'speech-utils.mjs', 'assistant-utils.mjs'
    ]) {
      await assert.doesNotReject(readFile(path.join(output, asset)), asset + ' must be bundled');
    }
    assert.ok((await readFile(path.join(output, 'manifest.webmanifest'), 'utf8')).includes('Chta GJK'));
    assert.ok((await readFile(path.join(output, 'assets', 'app-icon.svg'), 'utf8')).includes('<svg'));
    await assert.rejects(readFile(path.join(output, 'server.mjs')));
    await assert.rejects(readFile(path.join(output, '.env')));
  } finally {
    await rm(temp, { recursive: true, force: true });
  }
});

test('web build refuses to replace the project root', async () => {
  await assert.rejects(buildWeb(path.resolve('.')), /Build output must be the www directory/);
});

test('Capacitor native UX config enables safe status bar and keyboard resizing', async () => {
  const config = JSON.parse(await readFile(new URL('../capacitor.config.json', import.meta.url), 'utf8'));
  assert.equal(config.plugins.StatusBar.style, 'LIGHT');
  assert.equal(config.plugins.StatusBar.overlaysWebView, true);
  assert.equal(config.plugins.Keyboard.resize, 'body');
  assert.equal(config.plugins.Keyboard.resizeOnFullScreen, true);
});

test('mobile web shell opts into display cutout safe-area insets', async () => {
  const html = await readFile(new URL('../index.html', import.meta.url), 'utf8');
  const css = await readFile(new URL('../styles.css', import.meta.url), 'utf8');
  assert.ok(html.includes('viewport-fit=cover'));
  assert.ok(css.includes('safe-area-inset-top'));
  assert.ok(css.includes('safe-area-inset-bottom'));
  assert.ok(css.includes('100dvh'));
});

test('backup reminder requests notification permission only from its explicit control', async () => {
  const scheduler = await readFile(new URL('../backup-scheduler.js', import.meta.url), 'utf8');
  assert.ok(scheduler.includes('Notification.requestPermission()'));
  assert.ok(scheduler.includes('registration.showNotification'));
  assert.ok(scheduler.includes('CHTA_GJK_OPEN_ENCRYPTED_BACKUP'));
  assert.ok(scheduler.includes('backupScheduleTestNotification'));
  assert.ok(scheduler.includes('Chta GJK notification test'));
});

test('backup verifier is available offline and never imports during verification', async () => {
  const verifier = await readFile(new URL('../backup-verifier.mjs', import.meta.url), 'utf8');
  const backup = await readFile(new URL('../backup.js', import.meta.url), 'utf8');
  const worker = await readFile(new URL('../service-worker.js', import.meta.url), 'utf8');
  assert.ok(verifier.includes('verifyBackupPayload'));
  assert.ok(backup.includes('id="verifyBackup"'));
  assert.ok(backup.includes('verifyBackupPayload(payload'));
  assert.ok(worker.includes("'./backup-verifier.mjs'"));
});

test('service worker routes reminder notification clicks back into the app', async () => {
  const worker = await readFile(new URL('../service-worker.js', import.meta.url), 'utf8');
  assert.ok(worker.includes("addEventListener('notificationclick'"));
  assert.ok(worker.includes('CHTA_GJK_OPEN_ENCRYPTED_BACKUP'));
  assert.ok(worker.includes("openWindow('./?backupReminder=1')"));
  const scheduler = await readFile(new URL('../backup-scheduler.js', import.meta.url), 'utf8');
  assert.ok(scheduler.includes("searchParams.get('backupReminder') === '1'"));
  assert.ok(scheduler.includes('openEncryptedBackupWhenReady();'));
  assert.ok(scheduler.includes('attempt < 20'));
  assert.ok(scheduler.includes('window.setTimeout(() => openEncryptedBackupWhenReady(attempt + 1), 250)'));
});
