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

test('chat endpoint forwards saved language and response-style preferences safely', async () => {
  const originalKey = process.env.AI_API_KEY;
  const originalBase = process.env.AI_BASE_URL;
  const originalModel = process.env.AI_MODEL;
  const originalFetch = globalThis.fetch;
  let providerPayload;
  process.env.AI_API_KEY = 'test-only-secret';
  process.env.AI_BASE_URL = 'https://provider.example/v1';
  process.env.AI_MODEL = 'test-model';
  globalThis.fetch = async (url, options) => {
    if (String(url).startsWith('https://provider.example/')) {
      providerPayload = JSON.parse(options.body);
      return new Response(JSON.stringify({ choices: [{ message: { content: 'नमस्ते! यह एक परीक्षण उत्तर है।' } }] }), {
        status: 200,
        headers: { 'content-type': 'application/json' }
      });
    }
    return originalFetch(url, options);
  };
  try {
    await withServer(async base => {
      const response = await originalFetch(base + '/api/chat', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({
          messages: [{ role: 'user', content: 'नमस्ते' }],
          preferences: { language: 'हिन्दी', style: 'Concise' }
        })
      });
      assert.equal(response.status, 200);
      assert.match((await response.json()).reply, /नमस्ते/);
      assert.equal(providerPayload.model, 'test-model');
      assert.match(providerPayload.messages[0].content, /Prefer Hindi/);
      assert.match(providerPayload.messages[0].content, /concise and direct/);
      assert.equal(providerPayload.messages[1].content, 'नमस्ते');
    });
  } finally {
    globalThis.fetch = originalFetch;
    if (originalKey === undefined) delete process.env.AI_API_KEY; else process.env.AI_API_KEY = originalKey;
    if (originalBase === undefined) delete process.env.AI_BASE_URL; else process.env.AI_BASE_URL = originalBase;
    if (originalModel === undefined) delete process.env.AI_MODEL; else process.env.AI_MODEL = originalModel;
  }
});

test('chat endpoint rejects malformed JSON', async () => {
  await withServer(async base => {
    const response = await fetch(base + '/api/chat', { method:'POST', headers:{'content-type':'application/json'}, body:'{"messages":' });
    assert.equal(response.status, 400);
    assert.match((await response.json()).error, /valid JSON/i);
  });
});

test('chat endpoint rejects request bodies above the size limit', async () => {
  await withServer(async base => {
    const response = await fetch(base + '/api/chat', { method:'POST', headers:{'content-type':'application/json'}, body:JSON.stringify({messages:[{role:'user',content:'x'.repeat(40_000)}]}) });
    assert.equal(response.status, 413);
    assert.match((await response.json()).error, /too large/i);
  });
});

test('chat endpoint requires at least one user message', async () => {
  await withServer(async base => {
    const response = await fetch(base + '/api/chat', { method:'POST', headers:{'content-type':'application/json'}, body:JSON.stringify({messages:[{role:'assistant',content:'Only an assistant message'}]}) });
    assert.equal(response.status, 400);
    assert.match((await response.json()).error, /user message/i);
  });
});

test('chat endpoint returns a safe error when the AI provider fails', async () => {
  const originalKey = process.env.AI_API_KEY;
  const originalBase = process.env.AI_BASE_URL;
  const originalFetch = globalThis.fetch;
  process.env.AI_API_KEY = 'test-only-secret';
  process.env.AI_BASE_URL = 'https://provider.example/v1';
  globalThis.fetch = async (url) => {
    if (String(url).startsWith('https://provider.example/')) {
      return new Response(JSON.stringify({ error: { message: 'private provider diagnostic' } }), {
        status: 500,
        headers: { 'content-type': 'application/json' }
      });
    }
    return originalFetch(url);
  };
  try {
    await withServer(async base => {
      const response = await originalFetch(base + '/api/chat', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ messages: [{ role: 'user', content: 'Hello' }] })
      });
      assert.equal(response.status, 502);
      const body = await response.json();
      assert.match(body.error, /provider could not complete/i);
      assert.equal(JSON.stringify(body).includes('private provider diagnostic'), false);
    });
  } finally {
    globalThis.fetch = originalFetch;
    if (originalKey === undefined) delete process.env.AI_API_KEY; else process.env.AI_API_KEY = originalKey;
    if (originalBase === undefined) delete process.env.AI_BASE_URL; else process.env.AI_BASE_URL = originalBase;
  }
});


test('static server serves the PWA manifest with its required MIME type', async () => {
  await withServer(async base => {
    const response = await fetch(base + '/manifest.webmanifest');
    assert.equal(response.status, 200);
    assert.match(response.headers.get('content-type'), /application\/manifest\+json/);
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
    const serviceWorker = await response.text();
    assert.match(serviceWorker, /chta-gjk-shell-v3\.13\.0/);
    assert.match(serviceWorker, /settings-polish\.js/);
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
    const response = await fetch(base + '/api/chat', {
      method: 'OPTIONS',
      headers: { origin: 'capacitor://localhost', 'access-control-request-method': 'POST', 'access-control-request-headers': 'content-type' }
    });
    assert.equal(response.status, 204);
    assert.equal(response.headers.get('access-control-allow-origin'), 'capacitor://localhost');
    assert.match(response.headers.get('access-control-allow-methods'), /POST/);
    assert.match(response.headers.get('access-control-allow-headers'), /content-type/);
  });
});

test('API preflight rejects an unconfigured external app origin', async () => {
  await withServer(async base => {
    const response = await fetch(base + '/api/chat', { method: 'OPTIONS', headers: { origin: 'https://untrusted.example' } });
    assert.equal(response.status, 403);
  });
});


test('Android Capacitor HTTPS WebView origin is allowed for health checks', async () => {
  await withServer(async base => {
    const response = await fetch(base + '/api/health', { headers: { origin: 'https://localhost' } });
    assert.equal(response.status, 200);
    assert.equal(response.headers.get('access-control-allow-origin'), 'https://localhost');
  });
});


test('static server HEAD requests return headers without a response body', async () => {
  await withServer(async base => {
    const response = await fetch(base + '/', { method: 'HEAD' });
    assert.equal(response.status, 200);
    assert.match(response.headers.get('content-type'), /text\/html/);
    assert.ok(Number(response.headers.get('content-length')) > 0);
    assert.equal(await response.text(), '');
  });
});


test('streaming chat endpoint returns server-sent events from provider deltas', async () => {
  const originalKey = process.env.AI_API_KEY;
  const originalBase = process.env.AI_BASE_URL;
  const originalFetch = globalThis.fetch;
  process.env.AI_API_KEY = 'test-only-secret';
  process.env.AI_BASE_URL = 'https://provider.example/v1';
  let providerPayload;
  globalThis.fetch = async (url, options) => {
    if (String(url).startsWith('https://provider.example/')) {
      providerPayload = JSON.parse(options.body);
      const encoder = new TextEncoder();
      const chunks = [
        'data: {"choices":[{"delta":{"content":"Hello "}}]}\n\n',
        'data: {"choices":[{"delta":{"content":"world"}}]}\n\n',
        'data: {"choices":[{"delta":{"content":"!"}}]}'
      ];
      return new Response(new ReadableStream({
        start(controller) {
          for (const chunk of chunks) controller.enqueue(encoder.encode(chunk));
          controller.close();
        }
      }), { status: 200, headers: { 'content-type': 'text/event-stream' } });
    }
    return originalFetch(url, options);
  };
  try {
    await withServer(async base => {
      const response = await originalFetch(base + '/api/chat/stream', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ messages: [{ role: 'user', content: 'Say hello' }] })
      });
      assert.equal(response.status, 200);
      assert.match(response.headers.get('content-type'), /text\/event-stream/);
      const body = await response.text();
      assert.match(body, /"delta":"Hello "/);
      assert.match(body, /"delta":"world"/);
      assert.match(body, /"delta":"!"/);
      assert.match(body, /"done":true/);
      assert.equal(providerPayload.stream, true);
    });
  } finally {
    globalThis.fetch = originalFetch;
    if (originalKey === undefined) delete process.env.AI_API_KEY; else process.env.AI_API_KEY = originalKey;
    if (originalBase === undefined) delete process.env.AI_BASE_URL; else process.env.AI_BASE_URL = originalBase;
  }
});

test('streaming chat endpoint explains missing server-side key safely', async () => {
  const original = process.env.AI_API_KEY;
  delete process.env.AI_API_KEY;
  try {
    await withServer(async base => {
      const response = await fetch(base + '/api/chat/stream', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ messages: [{ role: 'user', content: 'Hello' }] })
      });
      assert.equal(response.status, 503);
      assert.match((await response.json()).error, /AI_API_KEY/);
    });
  } finally {
    if (original !== undefined) process.env.AI_API_KEY = original;
  }
});

test('chat endpoint forwards bounded custom assistant instructions to the system prompt', async () => {
 const key=process.env.AI_API_KEY,baseUrl=process.env.AI_BASE_URL,oldFetch=globalThis.fetch;let sent;
 process.env.AI_API_KEY='test-only-secret';process.env.AI_BASE_URL='https://provider.example/v1';
 globalThis.fetch=async(url,options)=>{if(String(url).startsWith('https://provider.example/')){sent=JSON.parse(options.body);return new Response(JSON.stringify({choices:[{message:{content:'Ready.'}}]}),{status:200,headers:{'content-type':'application/json'}})}return oldFetch(url,options)};
 try{await withServer(async base=>{const r=await oldFetch(base+'/api/chat',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({messages:[{role:'user',content:'Teach me'}],preferences:{assistantInstructions:'Use short examples.'}})});assert.equal(r.status,200);assert.match(sent.messages[0].content,/Use short examples/)});}
 finally{globalThis.fetch=oldFetch;if(key===undefined)delete process.env.AI_API_KEY;else process.env.AI_API_KEY=key;if(baseUrl===undefined)delete process.env.AI_BASE_URL;else process.env.AI_BASE_URL=baseUrl}
});

test('static server serves profile modules with cross-tab synchronization hooks', async () => {
  await withServer(async base => {
    const [settingsResponse, accountResponse] = await Promise.all([
      fetch(base + '/settings-polish.js'),
      fetch(base + '/account.js')
    ]);
    assert.equal(settingsResponse.status, 200);
    assert.equal(accountResponse.status, 200);
    assert.match(settingsResponse.headers.get('content-type'), /javascript/);
    assert.match(accountResponse.headers.get('content-type'), /javascript/);
    const [settingsScript, accountScript] = await Promise.all([
      settingsResponse.text(),
      accountResponse.text()
    ]);
    assert.match(settingsScript, /addEventListener\('storage'/);
    assert.match(accountScript, /addEventListener\('storage'/);
    assert.match(accountScript, /chta-profile-updated/);
  });
});

test('Settings Center uses a compact touch-friendly mobile navigation layout', async () => {
  await withServer(async base => {
    const response = await fetch(base + '/styles.css');
    assert.equal(response.status, 200);
    const stylesheet = await response.text();
    assert.match(stylesheet, /@media\s*\(max-width:\s*600px\)/);
    assert.match(stylesheet, /#settingsModal \.settings-nav\{[^}]*overflow-x:auto/s);
    assert.match(stylesheet, /#settingsModal \.settings-layout\{[^}]*grid-template-columns:minmax\(0,1fr\)/s);
  });
});

test('appearance preferences listen for cross-tab theme and accent changes', async () => {
  await withServer(async base => {
    const response = await fetch(base + '/app.js');
    assert.equal(response.status, 200);
    const script = await response.text();
    assert.match(script, /addEventListener\('storage'/);
    assert.match(script, /event\.key === 'chta-gjk-theme-v1'/);
    assert.match(script, /event\.key === 'chta-gjk-accent-v1'/);
    assert.match(script, /applyTheme\(localStorage\.getItem\('chta-gjk-theme-v1'\)/);
    assert.match(script, /applyAccent\(localStorage\.getItem\('chta-gjk-accent-v1'\)/);
  });
});


test('local chat autosave status is announced accessibly', async () => {
  await withServer(async base => {
    const response = await fetch(base + '/persistence.js');
    assert.equal(response.status, 200);
    const script = await response.text();
    assert.match(script, /status\.setAttribute\('role', 'status'\)/);
    assert.match(script, /status\.setAttribute\('aria-live', 'polite'\)/);
    assert.match(script, /Saved just now/);
    assert.match(script, /Browser storage full/);
  });
});
