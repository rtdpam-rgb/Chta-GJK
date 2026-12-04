import test from 'node:test';
import assert from 'node:assert/strict';
import { appendTranscript, normalizeTranscript } from '../speech-utils.mjs';

test('normalizes speech transcripts and removes line breaks', () => {
  assert.equal(normalizeTranscript('  नमस्ते\\n  दुनिया  '), 'नमस्ते दुनिया');
  assert.equal(normalizeTranscript(null), '');
});

test('appends recognized speech without losing existing draft text', () => {
  assert.equal(appendTranscript('Hello', 'world'), 'Hello world');
  assert.equal(appendTranscript('Hello ', 'world'), 'Hello world');
  assert.equal(appendTranscript('', '  नमस्ते  '), 'नमस्ते');
  assert.equal(appendTranscript('Keep this', '  '), 'Keep this');
});
