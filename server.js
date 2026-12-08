import 'dotenv/config';
import express from 'express';
import helmet from 'helmet';
import rateLimit from 'express-rate-limit';
import multer from 'multer';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { mkdir, writeFile } from 'node:fs/promises';
import crypto from 'node:crypto';
import Database from 'better-sqlite3';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PORT = Number(process.env.PORT || 3000);
const API_KEY = process.env.OPENAI_API_KEY;
const IMAGE_MODEL = process.env.OPENAI_IMAGE_MODEL || 'gpt-image-1';
const OUTPUT_DIR = path.resolve(process.env.IMAGE_OUTPUT_DIR || path.join(__dirname, 'storage', 'generated'));
const DB_PATH = path.resolve(process.env.DATABASE_PATH || path.join(__dirname, 'storage', 'chta-gjk.sqlite'));

if (!API_KEY) console.warn('OPENAI_API_KEY is not configured. Image API requests will return HTTP 503.');
await mkdir(OUTPUT_DIR, { recursive: true });
await mkdir(path.dirname(DB_PATH), { recursive: true });

const db = new Database(DB_PATH);
db.pragma('journal_mode = WAL');
db.exec(`
  CREATE TABLE IF NOT EXISTS generated_images (
    id TEXT PRIMARY KEY,
    prompt TEXT NOT NULL,
    operation TEXT NOT NULL CHECK(operation IN ('generate','edit')),
    filename TEXT NOT NULL,
    mime_type TEXT NOT NULL,
    created_at TEXT NOT NULL
  );
`);
const saveImage = db.prepare('INSERT INTO generated_images (id,prompt,operation,filename,mime_type,created_at) VALUES (?,?,?,?,?,?)');
const listImages = db.prepare('SELECT id,prompt,operation,filename,mime_type,created_at FROM generated_images ORDER BY created_at DESC LIMIT ?');

const app = express();
app.disable('x-powered-by');
app.use(helmet({ crossOriginResourcePolicy: { policy: 'same-site' } }));
app.use(express.json({ limit: '32kb' }));
app.use('/api/images', rateLimit({ windowMs: 60_000, limit: 8, standardHeaders: 'draft-7', legacyHeaders: false }));
app.use('/generated', express.static(OUTPUT_DIR, { maxAge: '7d', immutable: true, dotfiles: 'deny' }));
app.use(express.static(__dirname, { extensions: ['html'], dotfiles: 'deny', index: 'index.html' }));

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 10 * 1024 * 1024, files: 1 },
  fileFilter(_req, file, cb) {
    const allowed = new Set(['image/png', 'image/jpeg', 'image/webp']);
    cb(allowed.has(file.mimetype) ? null : new Error('Only PNG, JPEG, and WEBP images are accepted.'), allowed.has(file.mimetype));
  }
});

function validatePrompt(value) {
  if (typeof value !== 'string') return 'Prompt is required.';
  const prompt = value.trim();
  if (!prompt) return 'Prompt is required.';
  if (prompt.length > 4000) return 'Prompt must be 4,000 characters or fewer.';
  return null;
}

async function callImageAPI({ prompt, image }) {
  if (!API_KEY) {
    const error = new Error('Image generation is not configured. Add OPENAI_API_KEY to the server environment.');
    error.status = 503;
    throw error;
  }

  let response;
  if (image) {
    const form = new FormData();
    form.set('model', IMAGE_MODEL);
    form.set('prompt', prompt);
    form.set('size', '1024x1024');
    form.set('quality', 'high');
    form.set('output_format', 'png');
    form.set('image', new Blob([image.buffer], { type: image.mimetype }), image.originalname || 'upload.png');
    response = await fetch('https://api.openai.com/v1/images/edits', {
      method: 'POST',
      headers: { Authorization: `Bearer ${API_KEY}` },
      body: form,
      signal: AbortSignal.timeout(120_000)
    });
  } else {
    response = await fetch('https://api.openai.com/v1/images/generations', {
      method: 'POST',
      headers: { Authorization: `Bearer ${API_KEY}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        model: IMAGE_MODEL,
        prompt,
        size: '1024x1024',
        quality: 'high',
        output_format: 'png',
        n: 1
      }),
      signal: AbortSignal.timeout(120_000)
    });
  }

  const payload = await response.json().catch(() => ({}));
  if (!response.ok) {
    const message = payload?.error?.message || `Image provider returned HTTP ${response.status}.`;
    const error = new Error(message);
    error.status = response.status === 429 ? 429 : response.status >= 500 ? 502 : 400;
    throw error;
  }
  const encoded = payload?.data?.[0]?.b64_json;
  if (!encoded) {
    const error = new Error('The image provider returned no image data.');
    error.status = 502;
    throw error;
  }
  return Buffer.from(encoded, 'base64');
}

async function processImage(req, res, operation) {
  const promptError = validatePrompt(req.body?.prompt);
  if (promptError) return res.status(400).json({ error: promptError });
  if (operation === 'edit' && !req.file) return res.status(400).json({ error: 'Choose an image to edit.' });

  try {
    const prompt = req.body.prompt.trim();
    const bytes = await callImageAPI({ prompt, image: req.file });
    const id = crypto.randomUUID();
    const filename = `${id}.png`;
    await writeFile(path.join(OUTPUT_DIR, filename), bytes, { flag: 'wx', mode: 0o600 });
    const createdAt = new Date().toISOString();
    saveImage.run(id, prompt, operation, filename, 'image/png', createdAt);
    return res.status(201).json({
      id,
      image_url: `/generated/${filename}`,
      caption: prompt,
      operation,
      created_at: createdAt,
      size: bytes.length
    });
  } catch (error) {
    const status = Number.isInteger(error.status) ? error.status : 502;
    console.error(`[${operation}] image request failed:`, error.message);
    return res.status(status).json({ error: error.message || 'Image processing failed.' });
  }
}

app.post('/api/images/generate', (req, res) => processImage(req, res, 'generate'));
app.post('/api/images/edit', upload.single('image'), (req, res) => processImage(req, res, 'edit'));
app.get('/api/images', (_req, res) => {
  const items = listImages.all(50).map(row => ({ ...row, image_url: `/generated/${row.filename}` }));
  res.json({ images: items });
});
app.get('/api/health', (_req, res) => res.json({ ok: true, image_provider_configured: Boolean(API_KEY) }));

app.use((error, _req, res, _next) => {
  if (error instanceof multer.MulterError) {
    const message = error.code === 'LIMIT_FILE_SIZE' ? 'Image must be 10 MB or smaller.' : error.message;
    return res.status(400).json({ error: message });
  }
  console.error('Request error:', error.message);
  return res.status(400).json({ error: error.message || 'Invalid request.' });
});

app.listen(PORT, () => console.log(`Chta GJK server listening on port ${PORT}`));
