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

  function offerUndo(snapshot, previousDraft, previousTrash, previousVersions) {
    clearUndo();
    pendingUndo = () => {
      messages.replaceChildren(...snapshot.map(node => node.cloneNode(true)));
      composer.value = previousDraft;
      if (previousTrash === null) localStorage.removeItem('chta-gjk-message-trash-v1');
      else localStorage.setItem('chta-gjk-message-trash-v1', previousTrash);
      window.ChtaGJKTrash?.refresh();
      if (previousVersions === null) localStorage.removeItem('chta-gjk-message-versions-v1');
      else localStorage.setItem('chta-gjk-message-versions-v1', previousVersions);
      window.ChtaGJKVersions?.refresh();
      composer.dispatchEvent(new Event('input', { bubbles: true }));
      composer.focus();
      toast.textContent = 'Message action undone';
      pendingUndo = null;
    };

    const button = document.createElement('button');
    button.type = 'button';
    button.dataset.messageUndo = 'true';
    button.textContent = 'Undo';
    button.setAttribute('aria-label', 'Undo message action');
    button.className = 'message-undo-button';
    button.addEventListener('click', () => {
      const undo = pendingUndo;
      clearUndo();
      undo?.();
    });
    toast.append(' ', button);
    undoTimer = setTimeout(clearUndo, 8000);
  }

  document.addEventListener('click', event => {
    const action = event.target.closest('[data-message-action="edit"], [data-message-action="delete"], [data-message-bulk="delete"]');
    if (!action || (!messages.contains(action) && !action.closest('.message-bulk-toolbar'))) return;
    const snapshot = Array.from(messages.children, node => node.cloneNode(true));
    const previousDraft = composer.value;
    const previousTrash = localStorage.getItem('chta-gjk-message-trash-v1');
    const previousVersions = localStorage.getItem('chta-gjk-message-versions-v1');
    // app.js performs the edit or deletion after this capture-phase listener.
    setTimeout(() => {
      if (messages.children.length !== snapshot.length) offerUndo(snapshot, previousDraft, previousTrash, previousVersions);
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