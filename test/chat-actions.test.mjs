import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

const app = await readFile(new URL('../app.js', import.meta.url), 'utf8');

test('regeneration can send without composer text and uses only prior context', () => {
  assert.match(app, /if\(!text&&!regenerate\)return;/);
  assert.match(app, /buildChatRequestHistory\([\s\S]*?regenerateIndex/);
  assert.match(app, /regeneratePending=true;[\s\S]*?send\(\)/);
});

test('starting a new chat aborts the active request and clears pending actions', () => {
  const newChat = app.match(/function newChat\(\)\{[^}]+\}/)?.[0] || '';
  assert.match(newChat, /activeChatRequest\?\.abort\(\)/);
  assert.match(newChat, /editingMessageRow=null/);
  assert.match(newChat, /regeneratePending=false/);
  assert.match(newChat, /regenerateTargetRow=null/);
});

test('switching conversations aborts the previous response stream', () => {
  assert.match(app, /chta:before-chat-switch',[\s\S]{0,100}activeChatRequest\?\.abort\(\)/);
});

test('regeneration clears stale edit state before sending', () => {
  assert.match(app, /editingMessageRow=null;[\s\S]{0,120}regenerateTargetRow=row;[\s\S]{0,80}regeneratePending=true/);
});
