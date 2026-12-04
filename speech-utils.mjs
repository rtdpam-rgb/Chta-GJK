export function normalizeTranscript(value) {
  return String(value ?? '').replace(/\\\\[nrt]/gi, ' ').replace(/[\\t\\r\\n]+/g, ' ').replace(/\\s+/g, ' ').trim();
}

export function appendTranscript(currentValue, transcript) {
  const current = String(currentValue ?? '');
  const next = normalizeTranscript(transcript);
  if (!next) return current;
  if (!current) return next;
  return current + (/\s$/.test(current) ? '' : ' ') + next;
}
