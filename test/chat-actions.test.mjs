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
  assert.match(app, /window\.addEventListener\('chta:before-chat-switch',\(\)=>cancelActiveChatRequest\('chat-switch'\)\)/);
});

test('regeneration clears stale edit state before sending', () => {
  assert.match(app, /editingMessageRow=null;[\s\S]{0,120}regenerateTargetRow=row;[\s\S]{0,80}regeneratePending=true/);
});

test('manual stop aborts the active request without starting another send', () => {
  assert.match(app, /if\(sendingMessage\)\{activeChatRequest\?\.abort\(\);return;\}send\(\)/);
  assert.match(app, /requestController\.signal\.aborted&&error\.name==='AbortError'/);
});

test('chat-switch cancellation releases the composer and restores send controls', () => {
  const cancel = app.match(/function cancelActiveChatRequest\(reason='chat-switch'\)\{[\s\S]*?\n\}/)?.[0] || '';
  assert.match(cancel, /request\.abort\(reason\)/);
  assert.match(cancel, /sendingMessage=false/);
  assert.match(cancel, /activeChatRequest=null/);
  assert.match(cancel, /removeAttribute\('aria-busy'\)/);
  assert.match(cancel, /updateSendButtonState\(\)/);
});

test('an older aborted request cannot reset controls belonging to a newer request', () => {
  assert.match(app, /if\(activeChatRequest===requestController\)\{[\s\S]*?sendingMessage=false;activeChatRequest=null/);
});
