const CACHE_NAME = 'chta-gjk-shell-v3.27.0';
const APP_SHELL = [
  './',
  './index.html',
  './styles.css',
  './app.js',
  './speech-input.js',
  './speech-utils.mjs',
  './message-reactions.js',
  './reaction-utils.mjs',
  './message-undo.js',
  './message-trash.js',
  './message-versions.js',
  './chat-search.js',
  './quick-prompts.js',
  './enhancements.js',
  './shortcuts.js',
  './persistence.js',
  './backup.js',
  './backup-verifier.mjs',
  './backup-scheduler.js',
  './backup-schedule-utils.mjs',
  './attachments.js',
  './attachment-utils.mjs',
  './document-utils.mjs',
  './account.js',
  './workspace.js',
  './assistants.js',
  './assistant-utils.mjs',
  './workspace-utils.mjs',
  './transfer-utils.mjs',
  './encrypted-backup-utils.mjs',
  './search-utils.mjs',
  './manifest.webmanifest',
  './assets/brand-mark.svg',
  './assets/app-icon.svg',
  './assets/logo.svg'
];

self.addEventListener('install', event => {
  event.waitUntil(caches.open(CACHE_NAME).then(cache => cache.addAll(APP_SHELL)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', event => {
  event.waitUntil(caches.keys().then(keys => Promise.all(
    keys.filter(key => key.startsWith('chta-gjk-shell-') && key !== CACHE_NAME).map(key => caches.delete(key))
  )).then(() => self.clients.claim()));
});

self.addEventListener('notificationclick', event => {
  event.notification.close();
  event.waitUntil((async () => {
    const clientsList = await self.clients.matchAll({type:'window', includeUncontrolled:true});
    for (const client of clientsList) {
      if ('focus' in client) {
        await client.focus();
        client.postMessage({type:'CHTA_GJK_OPEN_ENCRYPTED_BACKUP'});
        return;
      }
    }
    if (self.clients.openWindow) await self.clients.openWindow('./?backupReminder=1');
  })());
});

self.addEventListener('fetch', event => {
  const request = event.request;
  const url = new URL(request.url);
  if (request.method !== 'GET' || url.origin !== self.location.origin || url.pathname.includes('/api/')) return;

  if (request.mode === 'navigate') {
    event.respondWith(fetch(request).then(response => {
      const copy = response.clone();
      caches.open(CACHE_NAME).then(cache => cache.put('./index.html', copy));
      return response;
    }).catch(async () => (await caches.match('./index.html')) || Response.error()));
    return;
  }

  event.respondWith(caches.match(request).then(cached => {
    if (cached) return cached;
    return fetch(request).then(response => {
      if (response.ok) {
        const copy = response.clone();
        caches.open(CACHE_NAME).then(cache => cache.put(request, copy));
      }
      return response;
    });
  }));
});
