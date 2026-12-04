import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

const app = await readFile(new URL('../app.js', import.meta.url), 'utf8');

test('regeneration is allowed with an empty composer', () => {
  assert.match(
    app,
    /send=function\(\)\{const isRegeneration=regeneratePending;const value=input\.value\.trim\(\);if\(!value&&!isRegeneration\)return;/
  );
});

test('regeneration does not create a duplicate history title', () => {
  assert.match(
    app,
    /if\(!isRegeneration&&\(!activeConversation\|\|!activeHistoryButton\(\)\)\)addHistory\(/
  );
});

test('starting a new chat clears pending edit and regeneration targets', () => {
  const newChatWrapper = app.match(/newChat=function\(\)\{[^}]+\}/)?.[0] || '';
  assert.match(newChatWrapper, /editingMessageRow=null/);
  assert.match(newChatWrapper, /regeneratePending=false/);
  assert.match(newChatWrapper, /regenerateTargetRow=null/);
});
