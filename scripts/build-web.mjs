import { cp, mkdir, rm } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const REQUIRED_FILES = [
  'index.html',
  'offline.html',
  'styles.css',
  'app.js',
  'back-navigation.js',
  'back-navigation-utils.mjs',
  'enhancements.js',
  'shortcuts.js',
  'persistence.js',
  'profile-utils.mjs',
  'backup.js',
  'attachments.js',
  'attachment-utils.mjs',
  'document-utils.mjs',
  'account.js',
  'workspace.js',
  'workspace-utils.mjs',
  'search-utils.mjs',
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
