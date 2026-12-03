/* Chta GJK v1.17 — offline app shell. */
'use strict';
const CACHE_NAME = 'chta-gjk-shell-v1.25';
const APP_SHELL = [
  './',
  './index.html',
  './manifest.webmanifest',
  './styles.css',
  './ui-polish.css',
  './interface-controls.css',
  './attachment-experience.css',
  './workspace.css',
  './pwa.css',
  './voice-tools.css',
  './chat-experience.css',
  './chat-export.js',
  './folder-controls.js',
  './search-experience.js',
  './message-bookmarks.js',
  './chat-notes.js',
  './app.js',
  './enhancements.js',
  './shortcuts.js',
  './persistence.js',
  './interface-controls.js',
  './attachment-experience.js',
  './backup.js',
  './account.js',
  './workspace.js',
  './pwa.js',
  './voice-tools.js',
  './chat-experience.js',
  './assets/brand-mark.svg'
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
      .then(keys => Promise.all(keys.filter(key => key.startsWith('chta-gjk-') && key !== CACHE_NAME).map(key => caches.delete(key))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', event => {
  const request = event.request;
  const url = new URL(request.url);
  if (request.method !== 'GET' || url.origin !== self.location.origin) return;

  if (request.mode === 'navigate') {
    event.respondWith(
      fetch(request)
        .then(response => {
          if (response.ok) {
            const copy = response.clone();
            caches.open(CACHE_NAME).then(cache => cache.put('./index.html', copy));
          }
          return response;
        })
        .catch(() => caches.match('./index.html').then(cached => cached || Response.error()))
    );
    return;
  }

  event.respondWith(
    caches.match(request).then(cached => {
      const fresh = fetch(request).then(response => {
        if (response.ok) {
          const copy = response.clone();
          caches.open(CACHE_NAME).then(cache => cache.put(request, copy));
        }
        return response;
      }).catch(() => cached);
      return cached || fresh;
    })
  );
});
