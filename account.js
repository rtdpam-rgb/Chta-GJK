/* Chta GJK v1.3 — browser-local profile preferences.
   This is a local profile only; it does not authenticate users. */
(() => {
  const form = document.querySelector('#profileForm');
  if (!form) return;
  const KEY = 'chta-gjk-local-profile-v1';
  const nameInput = document.querySelector('#profileNameInput');
  const languageInput = document.querySelector('#profileLanguage');
  const styleInput = document.querySelector('#profileStyle');
  const display = document.querySelector('#profileDisplayName');
  const initial = document.querySelector('#profileInitial');
  function read() {
    try {
      const value = JSON.parse(localStorage.getItem(KEY) || '{}');
      return {
        name: typeof value.name === 'string' && value.name.trim() ? value.name.slice(0,40) : 'Jay Shree Ram',
        language: ['Auto','English','हिन्दी'].includes(value.language) ? value.language : 'Auto',
        style: ['Balanced','Concise','Detailed'].includes(value.style) ? value.style : 'Balanced'
      };
    } catch (_) { return {name:'Jay Shree Ram',language:'Auto',style:'Balanced'}; }
  }
  function render(profile) {
    nameInput.value = profile.name;
    languageInput.value = profile.language;
    styleInput.value = profile.style;
    display.textContent = profile.name;
    initial.textContent = profile.name.trim().charAt(0).toUpperCase() || 'J';
    document.querySelectorAll('.profile-copy b').forEach(el => { el.textContent = profile.name; });
    document.querySelectorAll('.user-avatar').forEach(el => { el.textContent = profile.name.trim().charAt(0).toUpperCase() || 'J'; });
  }
  render(read());
  window.addEventListener('storage', event => {
    if (event.key === KEY || event.key === null) render(read());
  });
  window.addEventListener('chta-profile-updated', event => {
    const current = event.detail;
    if (current && typeof current === 'object') render({
      name: typeof current.name === 'string' && current.name.trim() ? current.name.slice(0,40) : 'Jay Shree Ram',
      language: ['Auto','English','हिन्दी'].includes(current.language) ? current.language : 'Auto',
      style: ['Balanced','Concise','Detailed'].includes(current.style) ? current.style : 'Balanced'
    });
  });
  form.addEventListener('submit', event => {
    event.preventDefault();
    const name = nameInput.value.trim();
    if (!name) {
      nameInput.focus();
      nameInput.setCustomValidity('Please enter a display name.');
      nameInput.reportValidity();
      nameInput.addEventListener('input', () => nameInput.setCustomValidity(''), {once:true});
      return;
    }
    const profile = {name:name.slice(0,40),language:languageInput.value,style:styleInput.value};
    try {
      localStorage.setItem(KEY, JSON.stringify(profile));
      render(profile);
      window.dispatchEvent(new CustomEvent('chta-profile-updated', { detail: profile }));
      const toast = document.querySelector('#toast');
      if (toast) {
        toast.textContent = 'Profile preferences saved on this device';
        toast.classList.remove('hidden');
        setTimeout(() => toast.classList.add('hidden'), 2400);
      }
    } catch (_) {
      const toast = document.querySelector('#toast');
      if (toast) { toast.textContent = 'Could not save profile in this browser'; toast.classList.remove('hidden'); }
    }
  });
})();
