/* Chta GJK — settings center polish (v1)
   Adds a clearer account summary and grouped, accessible settings navigation.
   Existing settings actions and local-storage behavior remain in app.js. */
(() => {
  const modal = document.getElementById('settingsModal');
  const nav = modal?.querySelector('.settings-nav');
  const layout = modal?.querySelector('.settings-layout');
  if (!modal || !nav || !layout || modal.dataset.polished === 'true') return;
  modal.dataset.polished = 'true';

  const readProfile = () => {
    try {
      const p = JSON.parse(localStorage.getItem('chta-gjk-local-profile-v1') || '{}');
      const name = typeof p.name === 'string' && p.name.trim() ? p.name.trim().slice(0, 40) : 'Jay Shree Ram';
      const language = ['Auto', 'English', 'हिन्दी'].includes(p.language) ? p.language : 'Auto';
      const style = ['Balanced', 'Concise', 'Detailed'].includes(p.style) ? p.style : 'Balanced';
      return { name, initial: name.charAt(0).toUpperCase(), language, style };
    } catch { return { name: 'Jay Shree Ram', initial: 'J', language: 'Auto', style: 'Balanced' }; }
  };

  const summary = document.createElement('section');
  summary.className = 'settings-account-card';
  summary.setAttribute('aria-label', 'Account overview');
  summary.innerHTML = '<span class="settings-account-avatar" aria-hidden="true"></span><span class="settings-account-copy"><strong></strong><small>Personal workspace · This device</small></span><button type="button" class="settings-account-edit">Edit profile</button>';
  const updateSummary = () => {
    const p = readProfile();
    summary.querySelector('.settings-account-avatar').textContent = p.initial;
    summary.querySelector('strong').textContent = p.name;
    summary.querySelector('small').textContent = `Personal workspace · ${p.language} · ${p.style}`;
  };
  updateSummary();
  summary.querySelector('button').addEventListener('click', () => {
    modal.classList.add('hidden');
    const overlay = document.getElementById('overlay');
    document.getElementById('profileModal')?.classList.remove('hidden');
    overlay?.classList.remove('hidden');
  });
  modal.querySelector('.modal-head')?.after(summary);

  const groups = [
    { label: 'WORKSPACE', tabs: ['general', 'connection', 'projects', 'gpts', 'saved'] },
    { label: 'PREFERENCES', tabs: ['appearance', 'personalization'] },
    { label: 'DATA & INFO', tabs: ['data', 'apps', 'about'] }
  ];
  const buttons = [...nav.querySelectorAll('button[data-tab]')];
  nav.innerHTML = '';
  groups.forEach(group => {
    const section = document.createElement('div');
    section.className = 'settings-nav-group';
    const label = document.createElement('span');
    label.className = 'settings-nav-label';
    label.textContent = group.label;
    section.append(label);
    group.tabs.forEach(key => {
      const button = buttons.find(item => item.dataset.tab === key);
      if (button) {
        button.setAttribute('type', 'button');
        button.setAttribute('aria-label', button.textContent.trim());
        section.append(button);
      }
    });
    nav.append(section);
  });
  nav.setAttribute('aria-label', 'Settings categories');
  nav.querySelectorAll('button').forEach(button => {
    button.addEventListener('click', () => {
      nav.querySelectorAll('button').forEach(item => item.setAttribute('aria-current', item === button ? 'page' : 'false'));
    });
  });
  const active = nav.querySelector('button.selected');
  active?.setAttribute('aria-current', 'page');

  const content = modal.querySelector('#settingsContent');
  if (content) {
    content.setAttribute('role', 'region');
    content.setAttribute('aria-live', 'polite');
    content.setAttribute('aria-label', 'Settings details');
  }
  window.addEventListener('chta-profile-updated', updateSummary);
  // Keep the overview current when the profile changes in another open tab.
  window.addEventListener('storage', event => {
    if (event.key === 'chta-gjk-local-profile-v1' || event.key === null) updateSummary();
  });
  modal.addEventListener('click', event => {
    if (event.target.closest('.settings-nav button')) {
      const selected = event.target.closest('.settings-nav button');
      requestAnimationFrame(() => {
        nav.querySelectorAll('button').forEach(item => item.setAttribute('aria-current', item.classList.contains('selected') ? 'page' : 'false'));
      });
    }
  });

  // Give the Settings and Profile dialogs predictable keyboard and screen-reader behavior.
  const profileModal = document.getElementById('profileModal');
  let returnFocus = null;
  const dialogSelectors = '#settingsModal, #profileModal';
  document.addEventListener('click', event => {
    const trigger = event.target.closest('#settingsOpen, #profileOpen, .settings-account-edit');
    if (trigger) returnFocus = trigger.matches('.settings-account-edit') ? document.getElementById('settingsOpen') : trigger;
  }, true);

  [modal, profileModal].filter(Boolean).forEach(dialog => {
    const heading = dialog.querySelector('.modal-head h2');
    if (heading) {
      if (!heading.id) heading.id = dialog.id + 'Title';
      dialog.setAttribute('role', 'dialog');
      dialog.setAttribute('aria-modal', 'true');
      dialog.setAttribute('aria-labelledby', heading.id);
    }

    const focusable = () => [...dialog.querySelectorAll(
      'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])'
    )].filter(element => !element.closest('.hidden') && element.getClientRects().length);

    const observer = new MutationObserver(() => {
      const isOpen = !dialog.classList.contains('hidden');
      if (isOpen) {
        const target = dialog.querySelector('.modal-close') || focusable()[0];
        target?.focus();
      } else if (![...document.querySelectorAll(dialogSelectors)].some(item => !item.classList.contains('hidden'))) {
        if (returnFocus?.isConnected) returnFocus.focus();
        returnFocus = null;
      }
    });
    observer.observe(dialog, { attributes: true, attributeFilter: ['class'] });

    dialog.addEventListener('keydown', event => {
      if (event.key !== 'Tab' || dialog.classList.contains('hidden')) return;
      const items = focusable();
      if (!items.length) {
        event.preventDefault();
        dialog.focus();
        return;
      }
      const first = items[0];
      const last = items[items.length - 1];
      if (event.shiftKey && (document.activeElement === first || !dialog.contains(document.activeElement))) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && (document.activeElement === last || !dialog.contains(document.activeElement))) {
        event.preventDefault();
        first.focus();
      }
    });
  });

})();