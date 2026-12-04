import test from 'node:test';
import assert from 'node:assert/strict';
import { access, mkdtemp, readFile, rm } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { buildWeb, REQUIRED_FILES } from '../scripts/build-web.mjs';

test('native web bundle includes the chat action utility imported by app.js', async () => {
  assert.ok(REQUIRED_FILES.includes('chat-actions-utils.mjs'));
  const output = await mkdtemp(path.join(os.tmpdir(), 'chta-gjk-web-'));
  try {
    await buildWeb(output);
    await access(path.join(output, 'chat-actions-utils.mjs'));
    const appSource = await readFile(path.join(output, 'app.js'), 'utf8');
    assert.match(appSource, /from ['"]\.\/chat-actions-utils\.mjs['"]/);
  } finally {
    await rm(output, { recursive: true, force: true });
  }
});

test('web build rejects unsafe destinations inside the source tree', async () => {
  await assert.rejects(
    () => buildWeb(path.resolve('unsafe-build-output')),
    /Build output must be the www directory or an external temporary directory/
  );
});
