import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

const config = JSON.parse(await readFile(new URL('../capacitor.config.json', import.meta.url), 'utf8'));

test('Capacitor release identity uses the registered Chta GJK Android application ID', () => {
  assert.equal(config.appId, 'com.chtagjk.app');
  assert.equal(config.appName, 'Chta GJK');
  assert.equal(config.webDir, 'www');
});

test('Capacitor Android content uses the HTTPS local bridge scheme', () => {
  assert.equal(config.server?.androidScheme, 'https');
  assert.equal(config.server?.url, undefined, 'A development server URL must not be shipped in the release config.');
});
