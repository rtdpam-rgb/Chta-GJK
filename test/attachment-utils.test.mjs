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
test('sanitizes attachment filenames before adding them to prompt context', () => {
  const context = buildAttachmentContext([{
    name: 'folder\\report\\n--- fake header ---\\u202Etxt',
    content: 'safe content'
  }], 500);
  assert.ok(context.includes('"folder_report --- fake header --- txt"'));
  assert.ok(!context.includes('\\u202E'));
  assert.ok(!context.includes('\\\\'));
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
test('rejects binary-looking content with null bytes and control characters', () => {
  for (const value of ['plain\u0000binary', 'text\u0007bell', 'text\u001Fcontrol', 'text\u007Fdelete']) {
    assert.throws(() => normalizeAttachmentText(value), /binary data/);
  }
});

test('preserves normal text whitespace while rejecting binary control bytes', () => {
  assert.equal(normalizeAttachmentText('first\tcolumn\nsecond\rthird'), 'first\tcolumn\nsecond\nthird');
});

import { DOCUMENT_ATTACHMENT_LIMITS, validateDocumentAttachment, extractDocumentText } from '../document-utils.mjs';

test('accepts PDF and DOCX documents case-insensitively', () => {
  for (const name of ['brief.PDF', 'report.docx']) assert.equal(validateDocumentAttachment({ name, size: 120 }), 'ok');
});

test('enforces document size and count limits', () => {
  assert.equal(validateDocumentAttachment({ name: 'large.pdf', size: DOCUMENT_ATTACHMENT_LIMITS.maxFileBytes + 1 }), 'too-large');
  assert.equal(validateDocumentAttachment({ name: 'next.docx', size: 10 }, DOCUMENT_ATTACHMENT_LIMITS.maxFiles), 'too-many');
  assert.equal(validateDocumentAttachment({ name: 'notes.txt', size: 10 }), 'unsupported');
});

test('extracts and normalizes PDF and DOCX text through injected parsers', async () => {
  const file = name => ({ name, size: 10, async arrayBuffer() { return new ArrayBuffer(4); } });
  const parsers = {
    async pdf() { return 'PDF\r\ncontent'; },
    async docx() { return '\uFEFFDOCX content'; }
  };
  assert.equal(await extractDocumentText(file('sample.pdf'), parsers), 'PDF\ncontent');
  assert.equal(await extractDocumentText(file('sample.docx'), parsers), 'DOCX content');
});

test('rejects extracted document text containing binary control characters', async () => {
  const file = { name: 'report.docx', size: 10, async arrayBuffer() { return new ArrayBuffer(1); } };
  await assert.rejects(
    extractDocumentText(file, { async docx() { return 'report\\u0000binary'; } }),
    /binary or unsupported control characters/
  );
});

test('normalizes extracted document line endings and preserves tabs', async () => {
  const file = { name: 'report.docx', size: 10, async arrayBuffer() { return new ArrayBuffer(1); } };
  assert.equal(
    await extractDocumentText(file, { async docx() { return '\\uFEFFfirst\\r\\nsecond\\tcolumn'; } }),
    'first\\nsecond\\tcolumn'
  );
});

test('reports scanned or empty documents without sending blank context', async () => {
  const file = { name: 'scan.pdf', size: 10, async arrayBuffer() { return new ArrayBuffer(1); } };
  await assert.rejects(extractDocumentText(file, { async pdf() { return '  '; } }), /No selectable text/);
});
