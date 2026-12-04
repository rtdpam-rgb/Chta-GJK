import test from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from '../server.mjs';

async function withServer(run) {
  const server = createServer();
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  const address = server.address();
  try { await run(`http://127.0.0.1:${address.port}`); }
  finally { await new Promise((resolve, reject) => server.close(error => error ? reject(error) : resolve())); }
}

test('static app responses include baseline browser security headers', async () => {
  await withServer(async base => {
    const response = await fetch(base + '/');
    assert.equal(response.status, 200);
    assert.equal(response.headers.get('x-content-type-options'), 'nosniff');
    assert.equal(response.headers.get('x-frame-options'), 'DENY');
    assert.equal(response.headers.get('referrer-policy'), 'strict-origin-when-cross-origin');
    assert.equal(response.headers.get('x-permitted-cross-domain-policies'), 'none');
  });
});

test('JSON API responses include baseline browser security headers', async () => {
  await withServer(async base => {
    const response = await fetch(base + '/api/health');
    assert.equal(response.status, 200);
    assert.equal(response.headers.get('x-frame-options'), 'DENY');
    assert.equal(response.headers.get('referrer-policy'), 'strict-origin-when-cross-origin');
    assert.equal(response.headers.get('cache-control'), 'no-store');
  });
});

test('unapproved cross-origin API requests remain blocked', async () => {
  await withServer(async base => {
    const response = await fetch(base + '/api/health', { headers: { origin: 'https://untrusted.example' } });
    assert.equal(response.status, 403);
    assert.match((await response.json()).error, /origin is not allowed/i);
    assert.equal(response.headers.get('x-frame-options'), 'DENY');
  });
});

test('static routes reject methods other than GET and HEAD', async () => {
  await withServer(async base => {
    const response = await fetch(base + '/', { method: 'POST' });
    assert.equal(response.status, 405);
    assert.equal(response.headers.get('allow'), 'GET, HEAD');
    assert.equal(response.headers.get('x-content-type-options'), 'nosniff');
  });
});
