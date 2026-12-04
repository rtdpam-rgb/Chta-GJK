/* Chta GJK — contextual message replies.
 * Adds a lightweight quote-to-composer flow without changing chat storage or APIs.
 */
(() => {
  const messages = document.querySelector('#messages');
  const composerMain = document.querySelector('.composer-main');
  const input = document.querySelector('#promptInput');
  const sendButton = document.querySelector('#sendBtn');
  if (!messages || !composerMain || !input || !sendButton) return;

  let reply = null;
  const preview = document.createElement('div');
  preview.className = 'reply-preview hidden';
  preview.setAttribute('role', 'status');
  preview.setAttribute('aria-live', 'polite');
  preview.innerHTML = '<div class="reply-preview-copy"><strong></strong><span></span></div><button type="button" class="reply-preview-cancel" aria-label="Cancel reply" title="Cancel reply">×</button>';
  composerMain.insertBefore(preview, input);
  const previewAuthor = preview.querySelector('strong');
  const previewText = preview.querySelector('span');
  const cancelButton = preview.querySelector('button');

  const cancelReply = () => {
    reply = null;
    preview.classList.add('hidden');
    previewAuthor.textContent = '';
    previewText.textContent = '';
  };
  const startReply = row => {
    const bubble = row.querySelector('.bubble');
    const text = bubble?.innerText?.trim();
    if (!text) return;
    reply = {
      author: row.classList.contains('user') ? 'You' : 'Chta GJK',
      text: text.slice(0, 500)
    };
    previewAuthor.textContent = 'Replying to ' + reply.author;
    previewText.textContent = reply.text;
    preview.classList.remove('hidden');
    input.focus();
  };
  const attachReplyToDraft = () => {
    if (!reply || sendButton.classList.contains('is-stop')) return false;
    const quote = reply;
    const draft = input.value.trim();
    input.value = 'Replying to ' + quote.author + ':\n> ' +
      quote.text.replace(/\r?\n/g, '\n> ') +
      (draft ? '\n\n' + draft : '');
    cancelReply();
    input.dispatchEvent(new Event('input', { bubbles: true }));
    return true;
  };

  const addReplyAction = row => {
    const actions = row.querySelector('.message-actions');
    if (!actions || actions.querySelector('[data-message-action="reply"]')) return;
    const button = document.createElement('button');
    button.type = 'button';
    button.dataset.messageAction = 'reply';
    button.title = 'Reply to this message';
    button.setAttribute('aria-label', 'Reply to this message');
    button.textContent = '↩ Reply';
    actions.insertBefore(button, actions.firstChild);
  };
  messages.querySelectorAll('.message').forEach(addReplyAction);
  const observer = new MutationObserver(records => {
    for (const record of records) {
      for (const node of record.addedNodes) {
        if (node.nodeType !== Node.ELEMENT_NODE) continue;
        if (node.matches?.('.message')) addReplyAction(node);
        node.querySelectorAll?.('.message').forEach(addReplyAction);
      }
    }
  });
  observer.observe(messages, { childList: true, subtree: true });

  messages.addEventListener('click', event => {
    const button = event.target.closest('[data-message-action="reply"]');
    if (!button) return;
    const row = button.closest('.message');
    if (row) startReply(row);
  });
  cancelButton.addEventListener('click', cancelReply);

  // Run before the existing send handlers so the quoted context is included
  // in the same request and is visible in the saved conversation history.
  sendButton.addEventListener('click', attachReplyToDraft, true);
  input.addEventListener('keydown', event => {
    if (event.key === 'Enter' && !event.shiftKey && !event.isComposing) attachReplyToDraft();
    if (event.key === 'Escape' && reply) {
      event.preventDefault();
      event.stopPropagation();
      cancelReply();
    }
  }, true);
  document.querySelector('#newChat')?.addEventListener('click', cancelReply);

  const style = document.createElement('style');
  style.textContent = `
    .reply-preview{display:flex;align-items:center;gap:12px;margin:0 2px 9px;padding:9px 11px;border-left:3px solid var(--accent,#8872ff);border-radius:8px;background:rgba(136,114,255,.09);min-width:0}
    .reply-preview-copy{display:grid;gap:3px;min-width:0;flex:1}
    .reply-preview-copy strong{font-size:11px;color:var(--accent,#a99aff)}
    .reply-preview-copy span{font-size:11px;color:var(--muted,#929bb8);overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
    .reply-preview-cancel{width:28px;height:28px;border:0;border-radius:7px;background:transparent;color:var(--muted,#929bb8);font-size:19px;flex:0 0 auto}
    .reply-preview-cancel:hover{background:rgba(255,255,255,.08);color:var(--text,#fff)}
    [data-message-action="reply"]{color:var(--accent,#a99aff)}
    @media(prefers-reduced-motion:no-preference){.reply-preview{animation:reply-in .16s ease-out}@keyframes reply-in{from{opacity:0;transform:translateY(4px)}to{opacity:1;transform:translateY(0)}}}
  `;
  document.head.append(style);
})();
