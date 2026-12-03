/* Chta GJK v1.17 — install prompt and service-worker registration. */
(() => {
  'use strict';
  const installButton = document.createElement('button');
  installButton.type = 'button';
  installButton.id = 'installApp';
  installButton.className = 'install-app-btn';
  installButton.textContent = '⇩ Install';
  installButton.hidden = true;
  installButton.setAttribute('aria-label', 'Install Chta GJK');

  const topbar = document.querySelector('.topbar');
  if (topbar) {
    const spacer = topbar.querySelector('.top-spacer');
    if (spacer) spacer.insertAdjacentElement('afterend', installButton);
    else topbar.append(installButton);
  }

  let installPrompt = null;
  const isStandalone = () =>
    window.matchMedia('(display-mode: standalone)').matches ||
    window.navigator.standalone === true;

  if ('serviceWorker' in navigator && location.protocol !== 'file:') {
    window.addEventListener('load', () => {
      navigator.serviceWorker.register('./service-worker.js')
        .then(registration => {
          registration.update().catch(() => {});
        })
        .catch(error => console.warn('Chta GJK offline support could not start:', error));
    });
  }

  window.addEventListener('beforeinstallprompt', event => {
    event.preventDefault();
    installPrompt = event;
    if (!isStandalone()) installButton.hidden = false;
  });

  installButton.addEventListener('click', async () => {
    if (!installPrompt) return;
    installPrompt.prompt();
    await installPrompt.userChoice;
    installPrompt = null;
    installButton.hidden = true;
  });

  window.addEventListener('appinstalled', () => {
    installPrompt = null;
    installButton.hidden = true;
    const toast = document.querySelector('#toast');
    if (toast) {
      toast.textContent = 'Chta GJK installed successfully';
      toast.classList.remove('hidden');
      setTimeout(() => toast.classList.add('hidden'), 2600);
    }
  });

  if (isStandalone()) document.documentElement.classList.add('app-installed');
})();
