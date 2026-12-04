import { normalizeAttachmentText } from './attachment-utils.mjs';

export const DOCUMENT_ATTACHMENT_LIMITS = Object.freeze({ maxFiles: 3, maxFileBytes: 5 * 1024 * 1024 });
export const SUPPORTED_DOCUMENT_EXTENSIONS = Object.freeze(['pdf', 'docx']);

export function validateDocumentAttachment(file, currentDocumentCount = 0) {
  if (!file || typeof file.name !== 'string' || !Number.isFinite(file.size) || file.size < 0 || !Number.isInteger(currentDocumentCount) || currentDocumentCount < 0) return 'invalid';
  if (!file.name || /[\\/\u0000-\u001F\u007F]/u.test(file.name)) return 'invalid';
  const dot = file.name.lastIndexOf('.');
  if (dot <= 0 || dot === file.name.length - 1) return 'invalid';
  const extension = file.name.slice(dot + 1).toLowerCase();
  if (!SUPPORTED_DOCUMENT_EXTENSIONS.includes(extension)) return 'unsupported';
  if (file.size > DOCUMENT_ATTACHMENT_LIMITS.maxFileBytes) return 'too-large';
  if (currentDocumentCount >= DOCUMENT_ATTACHMENT_LIMITS.maxFiles) return 'too-many';
  return 'ok';
}

export async function extractDocumentText(file, parsers) {
  const validation = validateDocumentAttachment(file);
  if (validation !== 'ok') throw new Error('This PDF or DOCX file is not supported or exceeds the 5 MB limit.');
  if (!file || typeof file.arrayBuffer !== 'function') throw new Error('Could not read this document.');
  const extension = file.name.split('.').pop().toLowerCase();
  const buffer = await file.arrayBuffer();
  let text;
  if (extension === 'pdf' && typeof parsers?.pdf === 'function') text = await parsers.pdf(buffer);
  else if (extension === 'docx' && typeof parsers?.docx === 'function') text = await parsers.docx(buffer);
  else throw new Error('The document text extractor could not be loaded.');
  let normalized;
  try { normalized = normalizeAttachmentText(text).trim(); }
  catch { throw new Error('This document contains binary or unsupported control characters.'); }
  if (!normalized) throw new Error('No selectable text was found. Scanned PDFs may need OCR before they can be read.');
  return normalized;
}
