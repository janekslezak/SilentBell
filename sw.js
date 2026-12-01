const CACHE = 'silent-bell-v2.1.1-android';
const BASE = new URL('./', self.registration.scope);
const ASSETS = [
  './', 'index.html', 'style.css', 'app.js', 'manifest.json', 'icon-192.png', 'icon-512.png', 'favicon.ico',
  'sounds/sequence_chugpi_end.mp3',
  'modules/audio-engine.js', 'modules/timer.js', 'modules/timing.js', 'modules/state.js',
  'modules/log.js', 'modules/csv.js', 'modules/settings.js', 'modules/i18n.js',
  'modules/platform.js', 'modules/wakelock.js', 'modules/debounced-drag.js'
].map(path => new URL(path, BASE).href);

self.addEventListener('install', event => {
  event.waitUntil((async () => {
    const cache = await caches.open(CACHE);
    await cache.addAll(ASSETS); // fail installation rather than cache a broken app
    await self.skipWaiting();
  })());
});

self.addEventListener('activate', event => {
  event.waitUntil((async () => {
    const keys = await caches.keys();
    await Promise.all(keys.filter(key => key.startsWith('silent-bell-') && key !== CACHE).map(key => caches.delete(key)));
    await self.clients.claim();
  })());
});

async function networkFirst(request) {
  try {
    const response = await fetch(request);
    if (response.ok && response.type === 'basic') {
      const cache = await caches.open(CACHE);
      await cache.put(request, response.clone());
    }
    return response;
  } catch {
    return (await caches.match(request, { ignoreSearch: request.mode === 'navigate' })) ||
      (request.mode === 'navigate' ? caches.match(new URL('index.html', BASE).href) : undefined) ||
      new Response('Offline', { status: 503, headers: { 'Content-Type': 'text/plain' } });
  }
}

self.addEventListener('fetch', event => {
  if (event.request.method !== 'GET') return;
  const url = new URL(event.request.url);
  if (url.origin !== self.location.origin || url.pathname.startsWith(new URL('./', BASE).pathname + 'tests/')) return;
  event.respondWith(networkFirst(event.request));
});

// A service worker cannot provide an Android exact alarm or keep a killed page
// alive. Audio scheduling and persisted recovery are implemented in the app.
