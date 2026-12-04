(() => {
  const messages = document.querySelector('#messages');
  const composer = document.querySelector('#promptInput');
  const toast = document.querySelector('#toast');
  if (!messages || !composer || !toast) return;

  let pendingUndo = null;
  let undoTimer = null;

  function clearUndo() {
    pendingUndo = null;
    clearTimeout(undoTimer);
    toast.querySelector('[data-message-undo]')?.remove();
  }

  function offerUndo(snapshot, previousDraft) {
    clearUndo();
    pendingUndo = () => {
      messages.replaceChildren(...snapshot.map(node => node.cloneNode(true)));
      composer.value = previousDraft;
      composer.dispatchEvent(new Event('input', { bubbles: true }));
      composer.focus();
      toast.textContent = 'Message action undone';
      pendingUndo = null;
    };

    const button = document.createElement('button');
    button.type = 'button';
    button.dataset.messageUndo = 'true';
    button.textContent = 'Undo';
    button.setAttribute('aria-label', 'Undo message edit');
    button.style.cssText = 'margin-left:12px;border:0;border-radius:7px;padding:5px 10px;background:#8872ff;color:#fff;font:600 12px inherit;';
    button.addEventListener('click', () => {
      const undo = pendingUndo;
      clearUndo();
      undo?.();
    });
    toast.append(' ', button);
    undoTimer = setTimeout(clearUndo, 8000);
  }

  document.addEventListener('click', event => {
    const action = event.target.closest('[data-message-action="edit"], [data-message-action="delete"]');
    if (!action || !messages.contains(action)) return;
    const snapshot = Array.from(messages.children, node => node.cloneNode(true));
    const previousDraft = composer.value;
    // app.js performs the edit or deletion after this capture-phase listener.
    setTimeout(() => {
      if (messages.children.length !== snapshot.length) offerUndo(snapshot, previousDraft);
    }, 0);
  }, true);

  document.addEventListener('keydown', event => {
    if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'z' && pendingUndo) {
      event.preventDefault();
      const undo = pendingUndo;
      clearUndo();
      undo();
    }
  });
})();