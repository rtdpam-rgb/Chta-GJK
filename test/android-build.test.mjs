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
    assert.match(html, /app\.js/);
    assert.match(html, /workspace\.js/);
    assert.match(await readFile(path.join(output, 'manifest.webmanifest'), 'utf8'), /Chta GJK/);
    assert.match(await readFile(path.join(output, 'assets', 'app-icon.svg'), 'utf8'), /<svg/);
    await assert.rejects(readFile(path.join(output, 'server.mjs')));
    await assert.rejects(readFile(path.join(output, '.env')));
  } finally {
    await rm(temp, { recursive: true, force: true });
  }
});

test('web build refuses to replace the project root', async () => {
  await assert.rejects(buildWeb(path.resolve('.')), /Build output must be the www directory/);
});
