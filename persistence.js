/* Chta GJK v1.0 — local conversation autosave
   Stores the current conversation in this browser only. No server sync. */
(() => {
  const messages = document.querySelector('#messages');
  const input = document.querySelector('#promptInput');
  if (!messages || !input) return;

  const KEY = 'chta-gjk-current-chat-v1';
  const status = document.createElement('span');
  status.className = 'autosave-status';
  status.textContent = '● Local save on';
  status.title = 'Your current conversation is saved in this browser only.';
  document.querySelector('.composer-hint')?.prepend(status);

  let timer;
  let restoring = false;
  function setStatus(label) { status.textContent = label; }
  function snapshot() {
    return [...messages.querySelectorAll('.message')].map(row => ({
      role: row.classList.contains('user') ? 'user' : 'assistant',
      text: row.querySelector('.bubble')?.textContent || ''
    })).filter(item => item.text.trim());
  }
  function save() {
    if (restoring) return;
    clearTimeout(timer);
    setStatus('● Saving…');
    timer = setTimeout(() => {
      try {
        localStorage.setItem(KEY, JSON.stringify(snapshot()));
        setStatus('● Saved locally');
      } catch (error) {
        setStatus('! Local save unavailable');
      }
    }, 250);
  }

  // Restore only plain text through the app's own safe message renderer.
  try {
    const saved = JSON.parse(localStorage.getItem(KEY) || '[]');
    if (Array.isArray(saved) && saved.length && typeof window.addMessage === 'function') {
      restoring = true;
      document.querySelector('#welcome')?.classList.add('hidden');
      saved.slice(-100).forEach(item => {
        if (item && (item.role === 'user' || item.role === 'assistant') && typeof item.text === 'string') {
          window.addMessage(item.text.slice(0, 20000), item.role);
        }
      });
      restoring = false;
      setStatus('● Restored from this browser');
    }
  } catch (error) {
    restoring = false;
    setStatus('! Could not restore local chat');
  }

  const observer = new MutationObserver(save);
  observer.observe(messages, {childList:true, subtree:true, characterData:true});

  // Explicitly persist a cleared chat so refresh does not bring back old messages.
  document.querySelector('#newChat')?.addEventListener('click', () => {
    setTimeout(() => {
      try { localStorage.setItem(KEY, '[]'); setStatus('● New chat ready'); }
      catch (error) { setStatus('! Local save unavailable'); }
    }, 0);
  });

  window.addEventListener('beforeunload', () => {
    try { localStorage.setItem(KEY, JSON.stringify(snapshot())); } catch (error) {}
  });
})();
