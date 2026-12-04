import test from 'node:test';
import assert from 'node:assert/strict';
import { access, mkdtemp, readFile, rm } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { buildWeb, REQUIRED_FILES } from '../scripts/build-web.mjs';

test('native web bundle contains every local script and static module dependency', async () => {
  const output = await mkdtemp(path.join(os.tmpdir(), 'chta-gjk-web-'));
  try {
    await buildWeb(output);
    const html = await readFile(path.join(output, 'index.html'), 'utf8');
    const scriptFiles = [...html.matchAll(/<script\b[^>]*\bsrc=["']([^"']+)["']/gi)]
      .map(match => match[1])
      .filter(src => !/^(?:https?:|data:|\/\/)/i.test(src))
      .map(src => src.split(/[?#]/, 1)[0].replace(/^\.\//, ''));
    for (const file of scriptFiles) {
      assert.ok(REQUIRED_FILES.includes(file), `index.html script is missing from bundle list: ${file}`);
      await access(path.join(output, file));
    }

    const serviceWorker = await readFile(path.join(output, 'service-worker.js'), 'utf8');
    const shellMatch = serviceWorker.match(/const APP_SHELL = \[([\s\S]*?)\];/);
    assert.ok(shellMatch, 'service worker must declare its app shell');
    const shellFiles = [...shellMatch[1].matchAll(/['"](\.\/[^'"]+)['"]/g)]
      .map(match => match[1].replace(/^\.\//, ''))
      .filter(Boolean);
    for (const file of shellFiles) {
      await access(path.join(output, file));
    }
    assert.ok(shellFiles.includes('chat-actions-utils.mjs'), 'service worker must precache the chat action history utility');

    for (const file of REQUIRED_FILES.filter(name => /\.(?:m?js)$/.test(name))) {
      const source = await readFile(path.join(output, file), 'utf8');
      const imports = [...source.matchAll(/(?:\bfrom\s*|\bimport\s*)["'](\.\/[^"']+)["']/g)]
        .map(match => path.posix.normalize(path.posix.join(path.posix.dirname(file), match[1])));
      for (const dependency of imports) {
        assert.ok(REQUIRED_FILES.includes(dependency), `${file} imports a file missing from bundle list: ${dependency}`);
        await access(path.join(output, dependency));
      }
    }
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
