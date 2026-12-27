'use strict';

/* Cache the assets used by v4. Financial data stays in browser storage. */
const cacheName = 'hamzi-v4-pages-14';
const files = [
  'index.html', 'prototype-v4.html',
  'prototype-v4-compact.css', 'prototype-v4-mystic.css', 'prototype-v4-reference.css',
  'account-create.css', 'icons/component.css', 'icons/editor.css',
  'prototype-v4-shell-core.js', 'prototype-v4-shell-income-core.js', 'hamzi-automation.js',
  'prototype-v4-shell-art.js', 'prototype-v4-shell-ui.js', 'prototype-v4-shell-reminder.js',
  'prototype-v4-mystic.js', 'home-layout.js', 'home-metrics.js',
  'icons/catalog.js', 'icons/imported-catalog.js', 'icons/component.js', 'icons/appearance.js',
  'icons/editor.js', 'prototype-v3-onest-400.ttf', 'prototype-v3-onest-500.ttf',
  'prototype-v3-onest-600.ttf', 'mascots/hamzi-mark.png'
];
const scope = self.registration.scope;
const paths = new Set(files.map(file => new URL(file, scope).pathname));

self.addEventListener('install', event => {
  event.waitUntil(caches.open(cacheName).then(cache =>
    cache.addAll(files.map(file => new Request(new URL(file, scope), { cache: 'reload' })))));
});

self.addEventListener('activate', event => {
  event.waitUntil(caches.keys().then(keys => Promise.all(keys
    .filter(key => key.startsWith('hamzi-v4-pages-') && key !== cacheName)
    .map(key => caches.delete(key)))).then(() => self.clients.claim()));
});

self.addEventListener('fetch', event => {
  const url = new URL(event.request.url);
  if (event.request.method !== 'GET' || url.origin !== new URL(scope).origin || !paths.has(url.pathname)) return;
  event.respondWith(fetch(event.request).catch(async () => {
    const cache = await caches.open(cacheName);
    return await cache.match(url.origin + url.pathname) || Response.error();
  }));
});
