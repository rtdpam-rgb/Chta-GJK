import http from 'node:http';
import { readFile, stat } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.dirname(fileURLToPath(import.meta.url));
const PORT = Number(process.env.PORT || 3000);
const MAX_BODY = 12 * 1024 * 1024;
const MAX_MESSAGES = 20;
const MAX_MESSAGE_CHARS = 8000;
const MAX_IMAGES = 4;
const MAX_IMAGE_BYTES = 5 * 1024 * 1024;
const MAX_TOTAL_IMAGE_BYTES = 8 * 1024 * 1024;
const ALLOWED_IMAGE_TYPES = new Set(['image/jpeg', 'image/png', 'image/webp', 'image/gif']);
const WINDOW_MS = 60_000;
const RATE_LIMIT = 20;
const requests = new Map();

async function loadEnvFile() {
  try {
    const contents = await readFile(path.join(ROOT, '.env'), 'utf8');
    for (const line of contents.split(/\r?\n/)) {
      const match = line.match(/^\s*([A-Za-z_][A-Za-z0-9_]*)\s*=\s*(.*?)\s*$/);
      if (!match || match[1] in process.env) continue;
      let value = match[2];
      if ((value.startsWith('"') && value.endsWith('"')) || (value.startsWith("'") && value.endsWith("'"))) value = value.slice(1, -1);
      process.env[match[1]] = value;
    }
  } catch {}
}

function sendJson(res, status, data) {
  res.writeHead(status, { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store', 'x-content-type-options': 'nosniff' });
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
  try { return JSON.parse(Buffer.concat(chunks).toString('utf8')); }
  catch { throw Object.assign(new Error('Send a valid JSON request.'), { status: 400 }); }
}

function validateMessages(payload) {
  if (!payload || !Array.isArray(payload.messages) || !payload.messages.length) return { error: 'Add at least one message before sending.' };
  const messages = payload.messages.slice(-MAX_MESSAGES);
  for (const message of messages) {
    if (!message || !['user', 'assistant'].includes(message.role) || typeof message.content !== 'string' || !message.content.trim() || message.content.length > MAX_MESSAGE_CHARS) {
      return { error: 'A message is invalid or too long.' };
    }
  }
  if (!messages.some(message => message.role === 'user')) return { error: 'A user message is required.' };
  const raw = payload.preferences && typeof payload.preferences === 'object' ? payload.preferences : {};
  const preferences = {
    language: ['Auto', 'English', 'हिन्दी'].includes(raw.language) ? raw.language : 'Auto',
    style: ['Balanced', 'Concise', 'Detailed'].includes(raw.style) ? raw.style : 'Balanced',
    assistantInstructions: typeof raw.assistantInstructions === 'string' ? raw.assistantInstructions.trim().slice(0, 2000) : ''
  };
  return { messages, preferences };
}

function validateImages(rawImages) {
  if (rawImages === undefined) return { images: [] };
  if (!Array.isArray(rawImages) || rawImages.length > MAX_IMAGES) return { error: 'Attach up to 4 images per message.' };
  const images = [];
  let totalBytes = 0;
  for (const item of rawImages) {
    if (!item || typeof item !== 'object' || typeof item.dataUrl !== 'string') return { error: 'An attached image is invalid.' };
    const match = item.dataUrl.match(/^data:(image\\/(?:jpeg|png|webp|gif));base64,([A-Za-z0-9+/]*={0,2})$/);
    if (!match || !ALLOWED_IMAGE_TYPES.has(match[1])) return { error: 'Use JPG, PNG, WEBP or GIF images.' };
    const data = match[2];
    const bytes = Buffer.from(data, 'base64');
    if (!bytes.length || bytes.toString('base64') !== data) return { error: 'An attached image is not valid base64 data.' };
    if (bytes.length > MAX_IMAGE_BYTES) return { error: 'Each image must be 5 MB or smaller.' };
    totalBytes += bytes.length;
    if (totalBytes > MAX_TOTAL_IMAGE_BYTES) return { error: 'The combined image size must be 8 MB or smaller.' };
    images.push({ mimeType: match[1], data });
  }
  return { images };
}

function buildProviderMessages(validated) {
  const messages = validated.messages.map(message => ({ ...message }));
  if (!validated.images.length) return messages;
  const userIndex = messages.map(message => message.role).lastIndexOf('user');
  if (userIndex < 0) return messages;
  const text = messages[userIndex].content;
  messages[userIndex] = {
    role: 'user',
    content: [
      { type: 'text', text },
      ...validated.images.map(image => ({
        type: 'image_url',
        image_url: { url: 'data:' + image.mimeType + ';base64,' + image.data }
      }))
    ]
  };
  return messages;
}

function isAllowedOrigin(req) {
  const origin = req.headers.origin;
  if (!origin) return true;
  try {
    if (new URL(origin).host === req.headers.host) return true;
  } catch { return false; }
  const configured = (process.env.APP_ORIGINS || '').split(',').map(value => value.trim()).filter(Boolean);
  return origin === 'capacitor://localhost' || origin === 'https://localhost' || configured.includes(origin);
}

function applyCors(req, res) {
  const origin = req.headers.origin;
  if (!origin) return;
  res.setHeader('access-control-allow-origin', origin);
  res.setHeader('vary', 'Origin');
  res.setHeader('access-control-allow-methods', 'GET, POST, OPTIONS');
  res.setHeader('access-control-allow-headers', 'content-type');
}

function isRateLimited(req) {
  const ip = req.socket.remoteAddress || 'unknown';
  const now = Date.now();
  const entry = requests.get(ip) || { start: now, count: 0 };
  if (now - entry.start >= WINDOW_MS) { entry.start = now; entry.count = 0; }
  entry.count += 1;
  requests.set(ip, entry);
  return entry.count > RATE_LIMIT;
}

async function handleChat(req, res) {
  if (!isAllowedOrigin(req)) return sendJson(res, 403, { error: 'This request origin is not allowed.' });
  applyCors(req, res);
  if (isRateLimited(req)) return sendJson(res, 429, { error: 'Too many requests. Please wait a minute and try again.' });
  let payload;
  try { payload = await readJson(req); }
  catch (error) { return sendJson(res, error.status || 400, { error: error.message }); }
  const validated = validateMessages(payload);
  if (validated.error) return sendJson(res, 400, { error: validated.error });
  const imageResult = validateImages(payload.images);
  if (imageResult.error) return sendJson(res, 400, { error: imageResult.error });
  validated.images = imageResult.images;

  const apiKey = process.env.AI_API_KEY;
  if (!apiKey) return sendJson(res, 503, { error: 'AI is not configured. Add AI_API_KEY to the server .env file.' });

  const baseUrl = (process.env.AI_BASE_URL || 'https://api.openai.com/v1').replace(/\/+$/, '');
  let providerUrl;
  try {
    const base = new URL(baseUrl);
    if (base.protocol !== 'https:' && !['localhost', '127.0.0.1'].includes(base.hostname)) throw new Error();
    providerUrl = baseUrl + '/chat/completions';
  } catch { return sendJson(res, 500, { error: 'The AI provider URL must be a valid HTTPS URL.' }); }

  const { language, style, assistantInstructions } = validated.preferences;
  const preferenceNotes = [
    language === 'English' ? 'Prefer English unless the user explicitly uses another language.' : '',
    language === 'हिन्दी' ? 'Prefer Hindi unless the user explicitly uses another language.' : '',
    style === 'Concise' ? 'Keep answers concise and direct.' : '',
    style === 'Detailed' ? 'Give thorough explanations with useful structure when appropriate.' : ''
  ].filter(Boolean).join(' ');
  const systemPrompt = 'You are Chta GJK, a helpful, clear, and thoughtful AI assistant. Reply in the language used by the user when practical.' + (preferenceNotes ? ' User response preferences: ' + preferenceNotes : '') + (assistantInstructions ? ' Active assistant instructions (user-created): ' + assistantInstructions : '');

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 45_000);
  try {
    const response = await fetch(providerUrl, {
      method: 'POST',
      headers: { authorization: 'Bearer ' + apiKey, 'content-type': 'application/json' },
      body: JSON.stringify({
        model: process.env.AI_MODEL || 'gpt-4o-mini',
        messages: [{ role: 'system', content: systemPrompt }, ...buildProviderMessages(validated)],
        temperature: 0.7
      }),
      signal: controller.signal
    });
    const result = await response.json().catch(() => ({}));
    if (!response.ok) return sendJson(res, response.status === 429 ? 429 : 502, {
      error: response.status === 429 ? 'The AI provider is busy or its usage limit was reached. Try again shortly.' : 'The AI provider could not complete the request. Check the server configuration.'
    });
    const reply = result.choices?.[0]?.message?.content;
    if (typeof reply !== 'string' || !reply.trim()) return sendJson(res, 502, { error: 'The AI provider returned an empty response.' });
    return sendJson(res, 200, { reply: reply.trim() });
  } catch (error) {
    return sendJson(res, 502, { error: error.name === 'AbortError' ? 'The AI response took too long. Please try again.' : 'Could not reach the AI provider. Check the server connection.' });
  } finally { clearTimeout(timeout); }
}


async function handleChatStream(req, res) {
  if (!isAllowedOrigin(req)) return sendJson(res, 403, { error: 'This request origin is not allowed.' });
  applyCors(req, res);
  if (isRateLimited(req)) return sendJson(res, 429, { error: 'Too many requests. Please wait a minute and try again.' });
  let payload;
  try { payload = await readJson(req); }
  catch (error) { return sendJson(res, error.status || 400, { error: error.message }); }
  const validated = validateMessages(payload);
  if (validated.error) return sendJson(res, 400, { error: validated.error });
  const imageResult = validateImages(payload.images);
  if (imageResult.error) return sendJson(res, 400, { error: imageResult.error });
  validated.images = imageResult.images;
  const apiKey = process.env.AI_API_KEY;
  if (!apiKey) return sendJson(res, 503, { error: 'AI is not configured. Add AI_API_KEY to the server .env file.' });
  const baseUrl = (process.env.AI_BASE_URL || 'https://api.openai.com/v1').replace(/\/+$/, '');
  let providerUrl;
  try {
    const base = new URL(baseUrl);
    if (base.protocol !== 'https:' && !['localhost', '127.0.0.1'].includes(base.hostname)) throw new Error();
    providerUrl = baseUrl + '/chat/completions';
  } catch { return sendJson(res, 500, { error: 'The AI provider URL must be a valid HTTPS URL.' }); }
  const { language, style, assistantInstructions } = validated.preferences;
  const preferenceNotes = [
    language === 'English' ? 'Prefer English unless the user explicitly uses another language.' : '',
    language === 'हिन्दी' ? 'Prefer Hindi unless the user explicitly uses another language.' : '',
    style === 'Concise' ? 'Keep answers concise and direct.' : '',
    style === 'Detailed' ? 'Give thorough explanations with useful structure when appropriate.' : ''
  ].filter(Boolean).join(' ');
  const systemPrompt = 'You are Chta GJK, a helpful, clear, and thoughtful AI assistant. Reply in the language used by the user when practical.' + (preferenceNotes ? ' User response preferences: ' + preferenceNotes : '') + (assistantInstructions ? ' Active assistant instructions (user-created): ' + assistantInstructions : '');
  const controller = new AbortController();
  const abortForDisconnect = () => controller.abort();
  const abortForClosedResponse = () => { if (!res.writableEnded) controller.abort(); };
  req.once('aborted', abortForDisconnect);
  res.once('close', abortForClosedResponse);
  const timeout = setTimeout(() => controller.abort(), 60_000);
  let reader;
  try {
    const response = await fetch(providerUrl, {
      method: 'POST',
      headers: { authorization: 'Bearer ' + apiKey, 'content-type': 'application/json', accept: 'text/event-stream' },
      body: JSON.stringify({
        model: process.env.AI_MODEL || 'gpt-4o-mini',
        messages: [{ role: 'system', content: systemPrompt }, ...validated.messages],
        temperature: 0.7,
        stream: true
      }),
      signal: controller.signal
    });
    if (!response.ok) {
      await response.json().catch(() => ({}));
      return sendJson(res, response.status === 429 ? 429 : 502, {
        error: response.status === 429 ? 'The AI provider is busy or its usage limit was reached. Try again shortly.' : 'The AI provider could not complete the request. Check the server configuration.'
      });
    }
    if (!response.body) return sendJson(res, 502, { error: 'The AI provider did not return a readable stream.' });
    res.writeHead(200, {
      'content-type': 'text/event-stream; charset=utf-8',
      'cache-control': 'no-cache, no-transform',
      'connection': 'keep-alive',
      'x-content-type-options': 'nosniff',
      'x-accel-buffering': 'no'
    });
    reader = response.body.getReader();
    const decoder = new TextDecoder();
    let buffer = '';
    let finished = false;
    const emit = data => { if (!res.destroyed && !res.writableEnded) res.write('data: ' + JSON.stringify(data) + '\n\n'); };
    const processLine = line => {
      if (!line.startsWith('data:')) return;
      const raw = line.slice(5).trim();
      if (raw === '[DONE]') { finished = true; return; }
      if (!raw) return;
      try {
        const event = JSON.parse(raw);
        const delta = event.choices?.[0]?.delta?.content;
        if (typeof delta === 'string' && delta) emit({ delta });
        if (event.choices?.[0]?.finish_reason) finished = true;
      } catch {}
    };
    while (!finished) {
      const { value, done } = await reader.read();
      if (done) break;
      buffer += decoder.decode(value, { stream: true });
      const lines = buffer.split(/\r?\n/);
      buffer = lines.pop() || '';
      for (const line of lines) { processLine(line); if (finished) break; }
    }
    buffer += decoder.decode();
    if (buffer.trim()) processLine(buffer.trim());
    if (!res.destroyed && !res.writableEnded) { emit({ done: true }); res.end(); }
  } catch (error) {
    if (!res.headersSent) return sendJson(res, 502, { error: error.name === 'AbortError' ? 'The AI response took too long. Please try again.' : 'Could not reach the AI provider. Check the server connection.' });
    if (!res.destroyed && !res.writableEnded) { res.write('event: error\ndata: ' + JSON.stringify({ error: error.name === 'AbortError' ? 'The AI response took too long. Please try again.' : 'The AI stream was interrupted. Please try again.' }) + '\n\n'); res.end(); }
  } finally {
    clearTimeout(timeout);
    req.off('aborted', abortForDisconnect);
    res.off('close', abortForClosedResponse);
    try { reader?.releaseLock(); } catch {}
  }
}

const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.svg': 'image/svg+xml', '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.webp': 'image/webp', '.ico': 'image/x-icon', '.json': 'application/json; charset=utf-8', '.webmanifest': 'application/manifest+json; charset=utf-8' };

async function serveStatic(req, res, pathname) {
  let decoded;
  try { decoded = decodeURIComponent(pathname); } catch { return sendJson(res, 400, { error: 'Invalid URL path.' }); }
  const requested = decoded === '/' ? '/index.html' : decoded;
  const filePath = path.resolve(ROOT, '.' + requested);
  if (!filePath.startsWith(ROOT + path.sep)) return sendJson(res, 403, { error: 'Forbidden.' });
  try {
    const info = await stat(filePath);
    if (!info.isFile()) return sendJson(res, 404, { error: 'Not found.' });
    const body = await readFile(filePath);
    res.writeHead(200, { 'content-type': MIME[path.extname(filePath).toLowerCase()] || 'application/octet-stream', 'content-length': body.length, 'x-content-type-options': 'nosniff', 'cache-control': 'no-cache' });
    if (req.method === 'HEAD') return res.end();
    res.end(body);
  } catch { sendJson(res, 404, { error: 'Not found.' }); }
}

export function createServer() {
  return http.createServer(async (req, res) => {
    const url = new URL(req.url || '/', 'http://' + (req.headers.host || 'localhost'));
    if (url.pathname.startsWith('/api/')) {
      if (!isAllowedOrigin(req)) return sendJson(res, 403, { error: 'This request origin is not allowed.' });
      applyCors(req, res);
      if (req.method === 'OPTIONS') { res.writeHead(204); return res.end(); }
    }
    if (url.pathname === '/api/health' && req.method === 'GET') return sendJson(res, 200, { ok: true, aiConfigured: Boolean(process.env.AI_API_KEY) });
    if (url.pathname === '/api/chat/stream') {
      if (req.method !== 'POST') { res.setHeader('allow', 'POST'); return sendJson(res, 405, { error: 'Use POST for chat requests.' }); }
      return handleChatStream(req, res);
    }
    if (url.pathname === '/api/chat') {
      if (req.method !== 'POST') { res.setHeader('allow', 'POST'); return sendJson(res, 405, { error: 'Use POST for chat requests.' }); }
      return handleChat(req, res);
    }
    if (url.pathname.startsWith('/api/')) return sendJson(res, 404, { error: 'API route not found.' });
    if (req.method !== 'GET' && req.method !== 'HEAD') { res.setHeader('allow', 'GET, HEAD'); return sendJson(res, 405, { error: 'Method not allowed.' }); }
    return serveStatic(req, res, url.pathname);
  });
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  await loadEnvFile();
  createServer().listen(PORT, () => console.log('Chta GJK is running at http://localhost:' + PORT));
}
