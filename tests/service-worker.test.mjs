import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import vm from 'node:vm';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const repositoryRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

async function runNavigationFetch(fetchImpl, cachedResponse = undefined) {
  const listeners = new Map();
  const cachedWrites = [];
  const self = {
    location: { origin: 'https://app.example' },
    addEventListener(type, handler) {
      listeners.set(type, handler);
    }
  };
  const caches = {
    open: async () => ({
      put: async (...args) => cachedWrites.push(args)
    }),
    match: async () => cachedResponse
  };
  const source = await readFile(path.join(repositoryRoot, 'service-worker.js'), 'utf8');

  vm.runInNewContext(source, {
    self,
    caches,
    URL,
    Response,
    fetch: fetchImpl
  });

  let responsePromise;
  listeners.get('fetch')({
    request: {
      method: 'GET',
      url: 'https://app.example/some-route',
      mode: 'navigate'
    },
    respondWith(promise) {
      responsePromise = promise;
    }
  });

  const response = await responsePromise;
  await new Promise(resolve => setImmediate(resolve));
  return { response, cachedWrites };
}

test('service worker does not cache unsuccessful navigation responses', async () => {
  const { response, cachedWrites } = await runNavigationFetch(
    async () => new Response('temporary server error', { status: 503 })
  );

  assert.equal(response.status, 503);
  assert.equal(cachedWrites.length, 0, 'failed navigation responses must not replace the offline app shell');
});

test('service worker caches successful navigation responses', async () => {
  const { response, cachedWrites } = await runNavigationFetch(
    async () => new Response('<main>Fresh app shell</main>', { status: 200 })
  );

  assert.equal(response.status, 200);
  assert.equal(cachedWrites.length, 1, 'successful navigation should refresh the offline app shell');
  assert.equal(cachedWrites[0][0], './index.html');
});


test('service worker serves the last cached app shell when navigation is offline', async () => {
  const cachedShell = new Response('<main>Cached app shell</main>', { status: 200 });
  const { response, cachedWrites } = await runNavigationFetch(
    async () => { throw new TypeError('Network unavailable'); },
    cachedShell
  );

  assert.equal(await response.text(), '<main>Cached app shell</main>');
  assert.equal(cachedWrites.length, 0, 'offline fallback must not write to the cache');
});
