import test from 'node:test';
import assert from 'node:assert/strict';
import { startServer } from '../server.js';

async function withServer(run) {
  const server = await startServer({ port: 0, host: '127.0.0.1' });
  const address = server.address();
  const base = `http://127.0.0.1:${address.port}`;
  try { await run(base); } finally { await new Promise(resolve => server.close(resolve)); }
}

test('static server serves the PWA manifest with its required MIME type', async () => {
  await withServer(async base => {
    const response = await fetch(base + '/manifest.webmanifest');
    assert.equal(response.status, 200);
    assert.match(response.headers.get('content-type'), /application\\/manifest\\+json/);
    const manifest = await response.json();
    assert.equal(manifest.display, 'standalone');
    assert.ok(manifest.icons.some(icon => icon.src === 'assets/app-icon.svg'));
  });
});

test('static server serves the offline service worker as JavaScript', async () => {
  await withServer(async base => {
    const response = await fetch(base + '/service-worker.js');
    assert.equal(response.status, 200);
    assert.match(response.headers.get('content-type'), /javascript/);
    assert.match(await response.text(), /chta-gjk-shell-v3\\.5\\.0/);
  });
});


test('Android Capacitor origin can call the health endpoint with CORS headers', async () => {
  await withServer(async base => {
    const response = await fetch(base + '/api/health', { headers: { origin: 'capacitor://localhost' } });
    assert.equal(response.status, 200);
    assert.equal(response.headers.get('access-control-allow-origin'), 'capacitor://localhost');
    assert.equal((await response.json()).ok, true);
  });
});

test('API preflight permits the Android app origin and requested JSON headers', async () => {
  await withServer(async base => {
    const response = await fetch(base + '/api/health', {
      method: 'OPTIONS',
      headers: { origin: 'capacitor://localhost', 'access-control-request-method': 'POST', 'access-control-request-headers': 'content-type' }
    });
    assert.equal(response.status, 204);
    assert.equal(response.headers.get('access-control-allow-origin'), 'capacitor://localhost');
    assert.match(response.headers.get('access-control-allow-headers'), /content-type/i);
  });
});

test('API preflight rejects an unconfigured external app origin', async () => {
  await withServer(async base => {
    const response = await fetch(base + '/api/health', {
      method: 'OPTIONS',
      headers: { origin: 'https://untrusted.example', 'access-control-request-method': 'POST' }
    });
    assert.equal(response.headers.get('access-control-allow-origin'), null);
  });
});

test('Android Capacitor HTTPS WebView origin is allowed for health checks', async () => {
  await withServer(async base => {
    const response = await fetch(base + '/api/health', { headers: { origin: 'https://localhost' } });
    assert.equal(response.status, 200);
    assert.equal(response.headers.get('access-control-allow-origin'), 'https://localhost');
  });
});
