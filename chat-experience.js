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
    const reaction = event.target.closest('[data-message-reaction]');
    if (reaction) {
      const row = reaction.closest('.message');
      if (!row || !row.classList.contains('assistant')) return;
      const active = reaction.getAttribute('aria-pressed') === 'true';
      row.querySelectorAll('[data-message-reaction]').forEach(button => { button.setAttribute('aria-pressed','false'); button.classList.remove('reaction-active'); });
      if (!active) { reaction.setAttribute('aria-pressed','true'); reaction.classList.add('reaction-active'); notify('Reaction selected. Session-only feedback.'); }
      else notify('Reaction cleared.');
      return;
    }
    const editControl = event.target.closest('[data-inline-edit]');
    if (editControl) {
      const row = editControl.closest('.message'), bubble = row?.querySelector('.bubble'), editor = row?.querySelector('.inline-message-editor');
      if (!row || !bubble || !editor) return;
      if (editControl.dataset.inlineEdit === 'cancel') { editor.remove(); bubble.classList.remove('editing-source'); row.querySelector('.message-actions')?.classList.remove('editing-actions'); return; }
      const updated = editor.value.trim();
      if (!updated) { notify('A message cannot be empty.'); editor.focus(); return; }
      bubble.textContent = updated; editor.remove(); bubble.classList.remove('editing-source'); row.querySelector('.message-actions')?.classList.remove('editing-actions'); notify('Message updated in this conversation.'); return;
    }
    const button = event.target.closest('[data-message-action]');
    if (!button) return;
    const row = button.closest('.message');
    const text = row?.querySelector('.bubble')?.innerText?.trim() || '';
    const action = button.dataset.messageAction;
    if (!row || !text) return;
    if (action === 'copy') {
      notify(await copyText(text) ? 'Message copied.' : 'Could not copy this message.');
    } else if (action === 'edit' && row.classList.contains('user')) {
      if (row.querySelector('.inline-message-editor')) return;
      const bubble = row.querySelector('.bubble'), editor = document.createElement('textarea'), controls = document.createElement('div');
      editor.className = 'inline-message-editor'; editor.value = text; editor.maxLength = 20000; editor.setAttribute('aria-label','Edit your message');
      controls.className = 'inline-message-edit-controls';
      const save = document.createElement('button'); save.type='button'; save.dataset.inlineEdit='save'; save.textContent='Save edit';
      const cancel = document.createElement('button'); cancel.type='button'; cancel.dataset.inlineEdit='cancel'; cancel.textContent='Cancel';
      controls.append(save,cancel); bubble.classList.add('editing-source'); bubble.after(editor,controls);
      row.querySelector('.message-actions')?.classList.add('editing-actions'); editor.focus(); editor.setSelectionRange(editor.value.length,editor.value.length);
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
