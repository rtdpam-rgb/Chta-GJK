/* Chta GJK v1.19 — message actions and local response loading state. */
(() => {
  'use strict';
  const messages = document.querySelector('#messages');
  const composer = document.querySelector('#promptInput');
  const toastNode = document.querySelector('#toast');
  if (!messages || !composer) return;
  const notify = message => {
    if (!toastNode) return;
    toastNode.textContent = message;
    toastNode.classList.remove('hidden');
    clearTimeout(toastNode._gjkTimer);
    toastNode._gjkTimer = setTimeout(() => toastNode.classList.add('hidden'), 2500);
  };
  const copyText = async value => {
    try {
      if (navigator.clipboard?.writeText) await navigator.clipboard.writeText(value);
      else {
        const field = document.createElement('textarea');
        field.value = value; field.style.position = 'fixed'; field.style.opacity = '0';
        document.body.append(field); field.select();
        const ok = document.execCommand('copy'); field.remove();
        if (!ok) throw new Error('copy failed');
      }
      return true;
    } catch (_) { return false; }
  };
  messages.addEventListener('click', async event => {
    const button = event.target.closest('[data-message-action]');
    if (!button) return;
    const row = button.closest('.message');
    const text = row?.querySelector('.bubble')?.innerText?.trim() || '';
    const action = button.dataset.messageAction;
    if (!row || !text) return;
    if (action === 'copy') {
      notify(await copyText(text) ? 'Message copied.' : 'Could not copy this message.');
    } else if (action === 'edit' && row.classList.contains('user')) {
      composer.value = text;
      composer.dispatchEvent(new Event('input', {bubbles:true}));
      composer.focus();
      composer.setSelectionRange(composer.value.length, composer.value.length);
      notify('Message copied to the composer. Your original message is unchanged.');
    } else if (action === 'share') {
      try {
        if (navigator.share) await navigator.share({title:'Chta GJK message', text});
        else notify(await copyText(text) ? 'Message copied so you can share it.' : 'Sharing is not available here.');
      } catch (error) {
        if (error?.name !== 'AbortError') notify('Could not share this message.');
      }
    } else if (action === 'helpful') {
      notify('Thanks for your feedback.');
    } else if (action === 'not-helpful') {
      notify('Feedback noted in this session. Feedback is not sent to a server.');
    } else if (action === 'regenerate') {
      notify('Regenerate will be available after the secure AI backend is connected. This is a local preview.');
    }
  });
})();
