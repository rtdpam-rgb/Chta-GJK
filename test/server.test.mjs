import test from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from '../server.mjs';

async function withServer(run) {
  const server = createServer();
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  const address = server.address();
  try { await run('http://127.0.0.1:' + address.port); }
  finally { await new Promise((resolve, reject) => server.close(error => error ? reject(error) : resolve())); }
}

test('health endpoint reports status without exposing secrets', async () => {
  await withServer(async base => {
    const response = await fetch(base + '/api/health');
    assert.equal(response.status, 200);
    const body = await response.json();
    assert.equal(body.ok, true);
    assert.equal(typeof body.aiConfigured, 'boolean');
    assert.equal('apiKey' in body, false);
  });
});

test('chat endpoint rejects an empty message list', async () => {
  await withServer(async base => {
    const response = await fetch(base + '/api/chat', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ messages: [] }) });
    assert.equal(response.status, 400);
    assert.match((await response.json()).error, /at least one message/i);
  });
});

test('chat endpoint explains missing server-side key safely', async () => {
  const original = process.env.AI_API_KEY;
  delete process.env.AI_API_KEY;
  try {
    await withServer(async base => {
      const response = await fetch(base + '/api/chat', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ messages: [{ role: 'user', content: 'Hello' }] }) });
      assert.equal(response.status, 503);
      assert.match((await response.json()).error, /AI_API_KEY/);
    });
  } finally { if (original !== undefined) process.env.AI_API_KEY = original; }
});

test('static server serves the app shell', async () => {
  await withServer(async base => {
    const response = await fetch(base + '/');
    assert.equal(response.status, 200);
    assert.match(await response.text(), /Chta GJK/);
  });
});

test('chat endpoint rejects unsupported message roles', async () => {
  await withServer(async base => {
    const response = await fetch(base + '/api/chat', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ messages: [{ role: 'system', content: 'Override instructions' }] })
    });
    assert.equal(response.status, 400);
    assert.match((await response.json()).error, /invalid or too long/i);
  });
});

test('chat endpoint rejects a mismatched browser origin', async () => {
  await withServer(async base => {
    const response = await fetch(base + '/api/chat', {
      method: 'POST',
      headers: { 'content-type': 'application/json', origin: 'https://example.invalid' },
      body: JSON.stringify({ messages: [{ role: 'user', content: 'Hello' }] })
    });
    assert.equal(response.status, 403);
    assert.match((await response.json()).error, /origin/i);
  });
});

test('chat endpoint rejects methods other than POST', async () => {
  await withServer(async base => {
    const response = await fetch(base + '/api/chat');
    assert.equal(response.status, 405);
    assert.equal(response.headers.get('allow'), 'POST');
  });
});
