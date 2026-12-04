const CACHE_NAME = 'chta-gjk-shell-v3.16.2';
const APP_SHELL = [
  './',
  './index.html',
  './offline.html',
  './styles.css',
  './app.js',
  './back-navigation.js',
  './back-navigation-utils.mjs',
  './message-undo.js',
  './message-trash.js',
  './message-versions.js',
  './chat-search.js',
  './quick-prompts.js',
  './enhancements.js',
  './shortcuts.js',
  './persistence.js',
  './profile-utils.mjs',
  './backup.js',
  './attachments.js',
  './attachment-utils.mjs',
  './document-utils.mjs',
  './account.js',
  './workspace.js',
  './assistants.js',
  './assistant-utils.mjs',
  './workspace-utils.mjs',
  './search-utils.mjs',
  './manifest.webmanifest',
  './assets/brand-mark.svg',
  './assets/app-icon.svg',
  './assets/logo.svg'
];

self.addEventListener('install', event => {
  event.waitUntil(
    caches.open(CACHE_NAME)
      .then(cache => cache.addAll(APP_SHELL))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', event => {
  event.waitUntil(
    caches.keys()
      .then(keys => Promise.all(
        keys.filter(key => key.startsWith('chta-gjk-shell-') && key !== CACHE_NAME)
          .map(key => caches.delete(key))
      ))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', event => {
  const request = event.request;
  const url = new URL(request.url);
  if (request.method !== 'GET' || url.origin !== self.location.origin || url.pathname.includes('/api/')) return;

  if (request.mode === 'navigate') {
    event.respondWith(
      fetch(request).then(response => {
        if (response.ok) {
          const copy = response.clone();
          event.waitUntil(caches.open(CACHE_NAME).then(cache => cache.put('./index.html', copy)));
        }
        return response;
      }).catch(async () => {
        const cachedApp = await caches.match('./index.html');
        if (cachedApp) return cachedApp;
        return (await caches.match('./offline.html')) || Response.error();
      })
    );
    return;
  }

  event.respondWith(
    caches.match(request).then(cached => {
      if (cached) return cached;
      return fetch(request).then(response => {
        if (response.ok) {
          const copy = response.clone();
          event.waitUntil(caches.open(CACHE_NAME).then(cache => cache.put(request, copy)));
        }
        return response;
      });
    })
  );
});
