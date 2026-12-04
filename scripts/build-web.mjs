import { cp, mkdir, rm } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const REQUIRED_FILES = [
  'index.html',
  'styles.css',
  'app.js',
  'message-reactions.js',
  'speech-input.js',
  'speech-utils.mjs',
  'reaction-utils.mjs',
  'message-undo.js',
  'message-trash.js',
  'message-versions.js',
  'enhancements.js',
  'shortcuts.js',
  'persistence.js',
  'backup.js',
  'backup-verifier.mjs',
  'backup-scheduler.js',
  'backup-schedule-utils.mjs',
  'attachments.js',
  'attachment-utils.mjs',
  'document-utils.mjs',
  'account.js',
  'workspace.js',
  'assistants.js',
  'assistant-utils.mjs',
  'chat-search.js',
  'quick-prompts.js',
  'workspace-utils.mjs',
  'search-utils.mjs',
  'transfer-utils.mjs',
  'encrypted-backup-utils.mjs',
  'manifest.webmanifest',
  'service-worker.js'
];

export async function buildWeb(outDir = path.join(ROOT, 'www')) {
  const destination = path.resolve(outDir);
  if (destination === ROOT || destination.startsWith(ROOT + path.sep) && destination !== path.join(ROOT, 'www')) {
    throw new Error('Build output must be the www directory or an external temporary directory.');
  }
  await rm(destination, { recursive: true, force: true });
  await mkdir(destination, { recursive: true });
  for (const file of REQUIRED_FILES) {
    await cp(path.join(ROOT, file), path.join(destination, file));
  }
  await cp(path.join(ROOT, 'assets'), path.join(destination, 'assets'), { recursive: true });
  return destination;
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const output = await buildWeb();
  process.stdout.write(`Chta GJK web bundle created at ${output}\\n`);
}
