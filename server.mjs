import http from 'node:http';
import { readFile, stat } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.dirname(fileURLToPath(import.meta.url));
const PORT = Number(process.env.PORT || 3000);
const MAX_BODY = 32 * 1024;
const MAX_MESSAGES = 20;
const MAX_MESSAGE_CHARS = 8000;
const WINDOW_MS = 60_000;
const RATE_LIMIT = 20;
const requests = new Map();

function loadEnvFile() {
  return readFile(path.join(ROOT, '.env'), 'utf8').then(contents => {
    for (const line of contents.split(/\r?\n/)) {
      const match = line.match(/^\s*([A-Za-z_][A-Za-z0-9_]*)\s*=\s*(.*?)\s*$/);
      if (!match || match[1] in process.env) continue;
      let value = match[2];
      if ((value.startsWith('"') && value.endsWith('"')) || (value.startsWith("'") && value.endsWith("'"))) value = value.slice(1, -1);
      process.env[match[1]] = value;
    }
  }).catch(() => {});
}

function sendJson(res, status, data) {
  res.writeHead(status, {
    'content-type': 'application/json; charset=utf-8',
    'cache-control': 'no-store',
    'x-content-type-options': 'nosniff'
  });
  res.end(JSON.stringify(data));
}

async function readJson(req) {
  let size = 0;
  const chunks = [];
  for await (const chunk of req) {
    size += chunk.length;
    if (size > MAX_BODY) throw Object.assign(new Error('Request body too large.'), { status: 413 });
    chunks.push(chunk);
  }
  try {
    return JSON.parse(Buffer.concat(chunks).toString('utf8'));
  } catch {
    throw Object.assign(new Error('Send a valid JSON request.'), { status: 400 });
  }
}

function validateMessages(payload) {
  if (!payload || !Array.isArray(payload.messages) || payload.messages.length === 0) {
    return { error: 'Add at least one message before sending.' };
  }
  const messages = payload.messages.slice(-MAX_MESSAGES);
  for (const message of messages) {
    if (!message || !['user', 'assistant'].includes(message.role) ||
        typeof message.content !== 'string' || !message.content.trim() ||
        message.content.length > MAX_MESSAGE_CHARS) {
      return { error: 'A message is invalid or too long.' };
    }
  }
  if (!messages.some(message => message.role === 'user')) return { error: 'A user message is required.' };
  return { messages };
}

function allowedRequest(req) {
  const origin = req.headers.origin;
  if (!origin) return true;
  try {
    const parsed = new URL(origin);
    return parsed.host === req.headers.host;
  } catch {
    return false;
  }
}

function rateLimited(req) {
  const ip = req.socket.remoteAddress || 'unknown';
  const now = Date.now();
  const record = requests.get(ip) || { start: now, count: 0 };
  if (now - record.start >= WINDOW_MS) {
    record.start = now;
    record.count = 0;
  }
  record.count += 1;
  requests.set(ip, record);
  return record.count > RATE_LIMIT;
}

async function handleChat(req, res) {
  if (!allowedRequest(req)) return sendJson(res, 403, { error: 'This request origin is not allowed.' });
  if (rateLimited(req)) return sendJson(res, 429, { error: 'Too many requests. Please wait a minute and try again.' });

  let payload;
  try {
    payload = await readJson(req);
  } catch (error) {
    return sendJson(res, error.status || 400, { error: error.message });
  }

  const validated = validateMessages(payload);
  if (validated.error) return sendJson(res, 400, { error: validated.error });

  const apiKey = process.env.AI_API_KEY;
  if (!apiKey) return sendJson(res, 503, { error: 'AI is not configured yet. Add AI_API_KEY to the server environment.' });

  const baseUrl = (process.env.AI_BASE_URL || 'https://api.openai.com/v1').replace(/\/+$/, '');
  let parsedBase;
  try {
    parsedBase = new URL(baseUrl);
  } catch {
    return sendJson(res, 500, { error: 'The AI provider URL is not configured correctly.' });
  }
  if (parsedBase.protocol !== 'https:' && !['localhost', '127.0.0.1'].includes(parsedBase.hostname)) {
    return sendJson(res, 500, { error: 'The AI provider URL must use HTTPS.' });
  }

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 45_000);
  try {
    const providerResponse = await fetch(baseUrl + '/chat/completions', {
      method: 'POST',
      headers: {
        authorization: 'Bearer ' + apiKey,
        'content-type': 'application/json'
      },
      body: JSON.stringify({
        model: process.env.AI_MODEL || 'gpt-4o-mini',
        messages: [
          { role: 'system', content: 'You are Chta GJK, a helpful, clear, and thoughtful AI assistant. Reply in the language used by the user when practical.' },
          ...validated.messages
        ],
        temperature: 0.7
      }),
      signal: controller.signal
    });

    const result = await providerResponse.json().catch(() => ({}));
    if (!providerResponse.ok) {
      const status = providerResponse.status === 429 ? 429 : 502;
      return sendJson(res, status, {
        error: providerResponse.status === 429
          ? 'The AI provider is busy or the account has reached its usage limit. Try again shortly.'
          : 'The AI provider could not complete the request. Check the server configuration and try again.'
      });
    }
    const reply = result.choices?.[0]?.message?.content;
    if (typeof reply !== 'string' || !reply.trim()) {
      return sendJson(res, 502, { error: 'The AI provider returned an empty response.' });
    }
    return sendJson(res, 200, { reply: reply.trim() });
  } catch (error) {
    const message = error.name === 'AbortError'
      ? 'The AI response took too long. Please try again.'
      : 'Could not reach the AI provider. Check your server connection.';
    return sendJson(res, 502, { error: message });
  } finally {
    clearTimeout(timeout);
  }
}

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.ico': 'image/x-icon'
};

async function serveStatic(req, res, pathname) {
  let decoded;
  try { decoded = decodeURIComponent(pathname); } catch { return sendJson(res, 400, { error: 'Invalid URL path.' }); }
  const requested = decoded === '/' ? '/index.html' : decoded;
  const filePath = path.resolve(ROOT, '.' + requested);
  if (!filePath.startsWith(ROOT + path.sep) && filePath !== ROOT) return sendJson(res, 403, { error: 'Forbidden.' });
  try {
    const info = await stat(filePath);
    if (!info.isFile()) return sendJson(res, 404, { error: 'Not found.' });
    const body = await readFile(filePath);
    res.writeHead(200, {
      'content-type': MIME[path.extname(filePath).toLowerCase()] || 'application/octet-stream',
      'x-content-type-options': 'nosniff',
      'cache-control': 'no-cache'
    });
    res.end(body);
  } catch {
    sendJson(res, 404, { error: 'Not found.' });
  }
}

export function createServer() {
  return http.createServer(async (req, res) => {
    const url = new URL(req.url || '/', 'http://' + (req.headers.host || 'localhost'));
    if (url.pathname === '/api/health' && req.method === 'GET') {
      return sendJson(res, 200, { ok: true, aiConfigured: Boolean(process.env.AI_API_KEY) });
    }
    if (url.pathname === '/api/chat') {
      if (req.method !== 'POST') {
        res.setHeader('allow', 'POST');
        return sendJson(res, 405, { error: 'Use POST for chat requests.' });
      }
      return handleChat(req, res);
    }
    if (url.pathname.startsWith('/api/')) return sendJson(res, 404, { error: 'API route not found.' });
    if (req.method !== 'GET' && req.method !== 'HEAD') {
      res.setHeader('allow', 'GET, HEAD');
      return sendJson(res, 405, { error: 'Method not allowed.' });
    }
    return serveStatic(req, res, url.pathname);
  });
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  await loadEnvFile();
  createServer().listen(PORT, () => {
    console.log('Chta GJK is running at http://localhost:' + PORT);
  });
}
