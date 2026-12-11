/* L'app s'ouvre même sans réseau : ses propres fichiers sont gardés, et
   toujours redemandés d'abord au site, pour qu'une mise à jour arrive tout de
   suite. Rien de ce qui passe par l'API de GitHub n'est gardé ici. */
const CACHE = 'mgstudio-v1';
const SHELL = ['./', 'index.html', 'manifest.webmanifest', 'icon-192.png', 'icon-512.png',
  '../fonts/charis-700-latin.woff2', '../fonts/inter-400-latin.woff2'];

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(SHELL)).then(() => self.skipWaiting()));
});
self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys().then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k))))
    .then(() => self.clients.claim()));
});
self.addEventListener('fetch', (e) => {
  const url = new URL(e.request.url);
  if (e.request.method !== 'GET' || url.origin !== self.location.origin) return;
  e.respondWith(fetch(e.request).then((res) => {
    if (res.ok && SHELL.some((p) => new URL(p, self.registration.scope).href === url.href)) {
      const copy = res.clone();
      caches.open(CACHE).then((c) => c.put(e.request, copy));
    }
    return res;
  }).catch(() => caches.match(e.request)));
});
