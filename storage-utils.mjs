export function removeItemAfterSuccessfulWrite(items, index, write) {
  if (!Array.isArray(items) || !Number.isInteger(index) || index < 0 || index >= items.length) return null;
  const next = items.slice();
  const [item] = next.splice(index, 1);
  if (typeof write !== 'function' || write(next) !== true) return null;
  return { item, items: next };
}

export function isRelevantStorageEvent(event, key) {
  return Boolean(event && (event.key === key || event.key === null));
}
