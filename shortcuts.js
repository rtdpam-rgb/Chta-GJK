/* Chta GJK v0.9 — command palette and composer shortcuts */
(() => {
  const input = document.querySelector('#promptInput');
  const send = document.querySelector('#sendBtn');
  if (!input || !send) return;

  const commands = [
    {name:'/clear', detail:'Start a new chat', run:() => document.querySelector('#newChat')?.click()},
    {name:'/theme', detail:'Switch dark and light mode', run:() => document.querySelector('#themeToggle')?.click()},
    {name:'/search', detail:'Search your conversations', run:() => document.querySelector('#searchOpen')?.click()},
    {name:'/settings', detail:'Open settings', run:() => document.querySelector('#settingsOpen')?.click()},
    {name:'/voice', detail:'Open voice preview', run:() => document.querySelector('#voiceOpen')?.click()},
    {name:'/export', detail:'Export this conversation', run:() => document.querySelector('#exportChat')?.click()},
    {name:'/help', detail:'Show available commands', run:() => {
      input.value = 'Available commands: /clear, /theme, /search, /settings, /voice, /export, /help';
      input.dispatchEvent(new Event('input', {bubbles:true}));
      input.focus();
    }}
  ];

  const menu = document.createElement('div');
  menu.className = 'slash-menu hidden';
  menu.setAttribute('role','listbox');
  menu.setAttribute('aria-label','Composer commands');
  document.querySelector('.composer')?.append(menu);

  let active = 0;
  let visible = [];
  function close() {
    menu.classList.add('hidden');
    input.removeAttribute('aria-activedescendant');
  }
  function choose(item) {
    close();
    input.value = '';
    input.dispatchEvent(new Event('input',{bubbles:true}));
    item.run();
  }
  function render() {
    const query = input.value.trim().toLowerCase();
    if (!query.startsWith('/')) return close();
    visible = commands.filter(item => item.name.startsWith(query));
    if (!visible.length) return close();
    active = Math.min(active, visible.length - 1);
    menu.innerHTML = '';
    visible.forEach((item,index) => {
      const button = document.createElement('button');
      button.type = 'button';
      button.className = 'slash-option' + (index === active ? ' active' : '');
      button.setAttribute('role','option');
      button.setAttribute('aria-selected',String(index === active));
      button.innerHTML = '<strong></strong><small></small>';
      button.querySelector('strong').textContent = item.name;
      button.querySelector('small').textContent = item.detail;
      button.addEventListener('mousedown',event => event.preventDefault());
      button.addEventListener('click',() => choose(item));
      menu.append(button);
    });
    menu.classList.remove('hidden');
  }

  input.addEventListener('input',render);
  input.addEventListener('keydown',event => {
    if (menu.classList.contains('hidden')) return;
    if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      event.preventDefault();
      active = (active + (event.key === 'ArrowDown' ? 1 : visible.length - 1)) % visible.length;
      render();
    } else if (event.key === 'Escape') {
      close();
    } else if (event.key === 'Enter' && visible[active]) {
      event.preventDefault();
      choose(visible[active]);
    }
  });
  document.addEventListener('click',event => {
    if (!event.target.closest('.composer')) close();
  });

  // Keyboard shortcuts: Ctrl/Cmd+Shift+O starts a fresh chat; Ctrl/Cmd+/ focuses composer.
  document.addEventListener('keydown',event => {
    if (!(event.ctrlKey || event.metaKey) || event.altKey) return;
    if (event.shiftKey && event.key.toLowerCase() === 'o') {
      event.preventDefault();
      document.querySelector('#newChat')?.click();
    } else if (event.key === '/') {
      event.preventDefault();
      input.focus();
      input.value = '/';
      input.dispatchEvent(new Event('input',{bubbles:true}));
    }
  });
})();
