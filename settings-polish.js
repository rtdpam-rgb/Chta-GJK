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
      const name = typeof p.name === 'string' && p.name.trim() ? p.name.trim().slice(0, 40) : 'Your profile';
      return { name, initial: name.charAt(0).toUpperCase(), language: p.language || 'Auto', style: p.style || 'Balanced' };
    } catch { return { name: 'Your profile', initial: 'U', language: 'Auto', style: 'Balanced' }; }
  };

  const summary = document.createElement('section');
  summary.className = 'settings-account-card';
  summary.setAttribute('aria-label', 'Account overview');
  summary.innerHTML = '<span class="settings-account-avatar" aria-hidden="true"></span><span class="settings-account-copy"><strong></strong><small>Personal workspace · This device</small></span><button type="button" class="settings-account-edit">Edit profile</button>';
  const updateSummary = () => {
    const p = readProfile();
    summary.querySelector('.settings-account-avatar').textContent = p.initial;
    summary.querySelector('strong').textContent = p.name;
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
  modal.addEventListener('click', event => {
    if (event.target.closest('.settings-nav button')) {
      const selected = event.target.closest('.settings-nav button');
      requestAnimationFrame(() => {
        nav.querySelectorAll('button').forEach(item => item.setAttribute('aria-current', item.classList.contains('selected') ? 'page' : 'false'));
      });
    }
  });
})();
