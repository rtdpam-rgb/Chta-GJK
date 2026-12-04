import test from 'node:test';
import assert from 'node:assert/strict';
import { ATTACHMENT_LIMITS, validateTextAttachment, buildAttachmentContext, normalizeAttachmentText } from '../attachment-utils.mjs';

test('accepts supported text formats case-insensitively', () => {
  for (const name of ['notes.TXT', 'readme.md', 'notes.markdown', 'data.CSV', 'config.json', 'feed.xml', 'server.log']) {
    assert.equal(validateTextAttachment({ name, size: 12 }), 'ok');
  }
});
test('rejects unsupported formats and oversized files', () => {
  assert.equal(validateTextAttachment({ name: 'scan.pdf', size: 10 }), 'unsupported');
  assert.equal(validateTextAttachment({ name: 'large.txt', size: ATTACHMENT_LIMITS.maxFileBytes + 1 }), 'too-large');
});
test('enforces the maximum file count', () => {
  assert.equal(validateTextAttachment({ name: 'ok.txt', size: 1 }, ATTACHMENT_LIMITS.maxFiles), 'too-many');
});
test('keeps attachment names safe and includes multiple files', () => {
  const context = buildAttachmentContext([
    { name: 'a\n--- injected ---', content: 'abcdef' },
    { name: 'b.txt', content: 'ghijkl' }
  ], 500);
  assert.ok(context.includes('a --- injected ---'));
  assert.ok(context.includes('abcdef'));
  assert.ok(context.includes('ghijkl'));
  assert.ok(!context.includes(String.fromCharCode(92) + 'n'));
});
test('caps the complete prompt context, including headers and separators', () => {
  const context = buildAttachmentContext([{ name: 'large.txt', content: 'x'.repeat(1000) }], 200);
  assert.ok(context.length <= 200);
  assert.ok(context.length > 0);
});
test('empty attachment content creates no extra prompt context', () => {
  assert.equal(buildAttachmentContext([{ name: 'empty.txt', content: '' }]), '');
});

test('normalizes UTF-8 BOM and Windows line endings', () => {
  assert.equal(normalizeAttachmentText('\uFEFFfirst\r\nsecond\rthird'), 'first\nsecond\nthird');
});
test('rejects binary-looking content with null bytes', () => {
  assert.throws(() => normalizeAttachmentText('plain\u0000binary'), /binary data/);
});
