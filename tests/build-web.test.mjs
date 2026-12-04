import test from 'node:test';
import assert from 'node:assert/strict';
import { access, mkdtemp, readFile, rm } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { buildWeb } from '../scripts/build-web.mjs';

test('web bundle contains every local script referenced by the app shell', async () => {
  const output = await mkdtemp(path.join(os.tmpdir(), 'chta-gjk-web-build-'));

  try {
    await buildWeb(output);
    const html = await readFile(path.join(output, 'index.html'), 'utf8');
    const scriptPaths = [...html.matchAll(/<script\b[^>]*\bsrc=["']([^"']+)["']/gi)]
      .map(match => match[1])
      .filter(src => !/^(?:[a-z]+:|\/\/|#)/i.test(src))
      .map(src => src.split(/[?#]/, 1)[0].replace(/^\.\//, ''));

    assert.ok(scriptPaths.length > 0, 'the app shell should reference local scripts');

    for (const scriptPath of scriptPaths) {
      await assert.doesNotReject(
        () => access(path.join(output, scriptPath)),
        'expected bundled script to exist: ' + scriptPath
      );
    }
  } finally {
    await rm(output, { recursive: true, force: true });
  }
});

test('web bundle contains every local file listed in the offline app shell', async () => {
  const output = await mkdtemp(path.join(os.tmpdir(), 'chta-gjk-offline-build-'));

  try {
    await buildWeb(output);
    const worker = await readFile(path.join(output, 'service-worker.js'), 'utf8');
    const appShellBlock = worker.match(/const APP_SHELL = \[([\s\S]*?)\];/);

    assert.ok(appShellBlock, 'service worker should declare APP_SHELL');

    const shellPaths = [...appShellBlock[1].matchAll(/['"]\.\/([^'"]+)['"]/g)]
      .map(match => match[1]);

    for (const shellPath of shellPaths) {
      await assert.doesNotReject(
        () => access(path.join(output, shellPath)),
        'expected offline shell asset to exist: ' + shellPath
      );
    }
  } finally {
    await rm(output, { recursive: true, force: true });
  }
});



test('web bundle contains local HTML and manifest assets', async () => {
  const output = await mkdtemp(path.join(os.tmpdir(), 'chta-gjk-static-assets-'));

  try {
    await buildWeb(output);
    const html = await readFile(path.join(output, 'index.html'), 'utf8');
    const manifest = JSON.parse(await readFile(path.join(output, 'manifest.webmanifest'), 'utf8'));
    const htmlPaths = [...html.matchAll(/\b(?:src|href)=["']([^"']+)["']/gi)]
      .map(match => match[1])
      .filter(asset => !/^(?:[a-z]+:|\/\/|#|data:|javascript:)/i.test(asset))
      .map(asset => asset.split(/[?#]/, 1)[0].replace(/^\.\//, '').replace(/^\//, ''));
    const manifestPaths = (manifest.icons || [])
      .map(icon => icon.src)
      .filter(asset => typeof asset === 'string' && !/^(?:[a-z]+:|\/\/|data:)/i.test(asset))
      .map(asset => asset.split(/[?#]/, 1)[0].replace(/^\.\//, '').replace(/^\//, ''));

    assert.ok(htmlPaths.includes('styles.css'), 'app shell should link its stylesheet');
    assert.ok(manifestPaths.length > 0, 'manifest should declare at least one local icon');

    for (const assetPath of [...new Set([...htmlPaths, ...manifestPaths])]) {
      await assert.doesNotReject(
        () => access(path.join(output, assetPath)),
        'expected bundled static asset to exist: ' + assetPath
      );
    }
  } finally {
    await rm(output, { recursive: true, force: true });
  }
});

test('build rejects destructive output paths inside the source repository', async () => {
  const { fileURLToPath } = await import('node:url');
  const repositoryRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
  const nestedOutput = path.join(repositoryRoot, 'tests', '.unsafe-build-output');

  await assert.rejects(
    () => buildWeb(repositoryRoot),
    /Build output must be the www directory or an external temporary directory/
  );
  await assert.rejects(
    () => buildWeb(nestedOutput),
    /Build output must be the www directory or an external temporary directory/
  );
});


test('package, HTML shell, and service worker cache versions stay in sync', async () => {
  const repositoryRoot = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');
  const packageJson = JSON.parse(await readFile(path.join(repositoryRoot, 'package.json'), 'utf8'));
  const html = await readFile(path.join(repositoryRoot, 'index.html'), 'utf8');
  const worker = await readFile(path.join(repositoryRoot, 'service-worker.js'), 'utf8');
  const cacheVersion = 'chta-gjk-shell-v' + packageJson.version;

  assert.ok(
    html.includes(cacheVersion),
    'HTML app shell should advertise the package version cache: ' + cacheVersion
  );
  assert.match(
    worker,
    new RegExp('const CACHE_NAME = [\\'\\"]' + cacheVersion.replace(/[.*+?^${}()|[\\]\\\\]/g, '\\\\$&') + '[\\'\\"]'),
    'service worker cache name should match package version ' + packageJson.version
  );
});
