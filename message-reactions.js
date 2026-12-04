import { MESSAGE_REACTIONS, toggleReaction } from './reaction-utils.mjs';

const messages = document.querySelector('#messages');
if (messages) {
  const addReactButton = row => {
    const actions = row.querySelector('.message-actions');
    if (!actions || actions.querySelector('[data-message-action="react"]')) return;
    const button = document.createElement('button');
    button.type = 'button';
    button.dataset.messageAction = 'react';
    button.textContent = '☺ React';
    button.title = 'React to message';
    button.setAttribute('aria-expanded', 'false');
    actions.insertBefore(button, actions.firstChild);
  };

  const renderReaction = row => {
    row.querySelector('.message-reaction-result')?.remove();
    const selected = row.dataset.reaction || '';
    if (!selected) return;
    const result = document.createElement('div');
    result.className = 'message-reaction-result';
    result.setAttribute('aria-label', 'Your reaction: ' + selected);
    const chip = document.createElement('span');
    chip.textContent = selected + ' 1';
    result.append(chip);
    row.querySelector('.message-actions')?.after(result);
  };

  const observeRows = () => messages.querySelectorAll('.message').forEach(row => {
    addReactButton(row);
    if (row.dataset.reaction && !row.querySelector('.message-reaction-result')) renderReaction(row);
  });
  observeRows();
  new MutationObserver(observeRows).observe(messages, { childList: true, subtree: true });

  messages.addEventListener('click', event => {
    const react = event.target.closest('[data-message-action="react"]');
    if (react) {
      const row = react.closest('.message');
      const existing = row.querySelector('.message-reaction-picker');
      if (existing) {
        existing.remove();
        react.setAttribute('aria-expanded', 'false');
        return;
      }
      messages.querySelectorAll('.message-reaction-picker').forEach(picker => picker.remove());
      messages.querySelectorAll('[data-message-action="react"]').forEach(button => button.setAttribute('aria-expanded', 'false'));
      const picker = document.createElement('div');
      picker.className = 'message-reaction-picker';
      picker.setAttribute('role', 'group');
      picker.setAttribute('aria-label', 'Choose a message reaction');
      MESSAGE_REACTIONS.forEach(emoji => {
        const choice = document.createElement('button');
        choice.type = 'button';
        choice.dataset.reactionEmoji = emoji;
        choice.textContent = emoji;
        choice.setAttribute('aria-label', 'React ' + emoji);
        choice.setAttribute('aria-pressed', String(row.dataset.reaction === emoji));
        picker.append(choice);
      });
      react.after(picker);
      react.setAttribute('aria-expanded', 'true');
      return;
    }

    const choice = event.target.closest('[data-reaction-emoji]');
    if (!choice) return;
    const row = choice.closest('.message');
    row.dataset.reaction = toggleReaction(row.dataset.reaction || '', choice.dataset.reactionEmoji);
    row.querySelector('.message-reaction-picker')?.remove();
    row.querySelector('[data-message-action="react"]')?.setAttribute('aria-expanded', 'false');
    renderReaction(row);
  });
}
