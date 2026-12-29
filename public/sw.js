const cachePrefix = 'folded-rooms-';
const cacheName = cachePrefix + 'v2';
const appUrl = (file) => new URL(file, self.registration.scope).href;
const indexUrl = appUrl('index.html');
const entryPaths = new Set([new URL(self.registration.scope).pathname, new URL(indexUrl).pathname]);
const files = [
  'index.html', 'styles.css', 'app.js', 'engine.js', 'levels.js', 'challenges.js', 'tutorial.js',
  'manifest.webmanifest', 'icons/app-192.png', 'icons/app-512.png',
].map(appUrl);

self.addEventListener('install', (event) => {
  event.waitUntil((async () => {
    const cache = await caches.open(cacheName);
    await cache.addAll(files);
    await self.skipWaiting();
  })());
});

self.addEventListener('activate', (event) => {
  event.waitUntil((async () => {
    const names = await caches.keys();
    await Promise.all(names.filter(name => name.startsWith(cachePrefix) && name !== cacheName)
      .map(name => caches.delete(name)));
    await self.clients.claim();
  })());
});

self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET') return;
  const url = new URL(request.url);
  const navigation = request.mode === 'navigate';
  if (navigation && (!url.href.startsWith(self.registration.scope) || !entryPaths.has(url.pathname))) return;
  if (!navigation && !files.includes(url.href)) return;

  const cacheKey = navigation ? indexUrl : url.href;
  event.respondWith((async () => {
    try {
      return await fetch(request);
    } catch {
      const cache = await caches.open(cacheName);
      return (await cache.match(cacheKey)) ?? Response.error();
    }
  })());
});
