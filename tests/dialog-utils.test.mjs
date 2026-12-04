import test from 'node:test';
import assert from 'node:assert/strict';
import { keepDialogFocus } from '../dialog-utils.mjs';

function makeDialog(elements, activeElement) {
  return {
    hidden: false,
    ownerDocument: { activeElement },
    querySelectorAll: () => elements,
    contains: element => elements.includes(element)
  };
}
function makeElement() {
  return { focused: false, focus() { this.focused = true; } };
}
function makeEvent(key, shiftKey = false) {
  return { key, shiftKey, prevented: false, preventDefault() { this.prevented = true; } };
}

test('wraps Tab from the last control to the first', () => {
  const first = makeElement(), last = makeElement();
  const event = makeEvent('Tab');
  keepDialogFocus(event, makeDialog([first, last], last));
  assert.equal(event.prevented, true);
  assert.equal(first.focused, true);
});

test('wraps Shift+Tab from the first control to the last', () => {
  const first = makeElement(), last = makeElement();
  const event = makeEvent('Tab', true);
  keepDialogFocus(event, makeDialog([first, last], first));
  assert.equal(event.prevented, true);
  assert.equal(last.focused, true);
});

test('Escape closes the dialog through its callback', () => {
  let closed = false;
  const event = makeEvent('Escape');
  keepDialogFocus(event, makeDialog([], null), () => { closed = true; });
  assert.equal(event.prevented, true);
  assert.equal(closed, true);
});

test('does not intercept keys when the dialog is hidden', () => {
  const event = makeEvent('Escape');
  keepDialogFocus(event, { hidden: true }, () => assert.fail('hidden dialog should not close'));
  assert.equal(event.prevented, false);
});
