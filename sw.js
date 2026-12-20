// Service Worker: macht die App offline nutzbar.
// Strategie: sofort aus dem Cache antworten und im Hintergrund die neue Version holen.
// Bei jeder neuen App-Version den Namen CACHE erhöhen: Dann lädt die App die neuen Dateien und
// startet sich einmal selbst neu (siehe app.js), sodass ein Update schon beim ersten Öffnen ankommt.

const CACHE = 'tracker-v7';
// Übungsbilder (siehe media.js): eigener Speicher, der App-Updates überlebt. Die Adressen enthalten
// eine feste Version, die Dateien ändern sich also nie – einmal geladen, kommen sie immer von hier.
const MEDIA_CACHE = 'tracker-media-v1';
const MEDIA_PREFIX = 'https://raw.githubusercontent.com/hasaneyldrm/exercises-dataset/';
const ASSETS = [
  './',
  'index.html',
  'style.css',
  'app.js',
  'db.js',
  'util.js',
  'plan.js',
  'media.js',
  'food.js',
  'pdf.js',
  'manifest.json',
  'icons/icon-180.png',
  'icons/icon-192.png',
  'icons/icon-512.png',
];

self.addEventListener('install', (e) => {
  e.waitUntil(
    caches
      .open(CACHE)
      // Immer frisch vom Server holen, nicht aus dem Zwischenspeicher des Browsers
      .then((c) => c.addAll(ASSETS.map((u) => new Request(u, { cache: 'reload' }))))
      .then(() => self.skipWaiting()),
  );
});

self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE && k !== MEDIA_CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  );
});

self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET') return;
  if (req.url.startsWith(MEDIA_PREFIX)) {
    // Übungsbild: aus dem Speicher, sonst einmal aus dem Netz holen und merken
    e.respondWith(
      caches.open(MEDIA_CACHE).then(async (cache) => {
        const cached = await cache.match(req.url);
        if (cached) return cached;
        const res = await fetch(req);
        if (res && res.ok) cache.put(req.url, res.clone());
        return res;
      }),
    );
    return;
  }
  if (new URL(req.url).origin !== self.location.origin) return;
  e.respondWith(
    caches.open(CACHE).then(async (cache) => {
      const cached = await cache.match(req, { ignoreSearch: true });
      const fresh = fetch(req, { cache: 'no-cache' })
        .then((res) => {
          if (res && res.ok) cache.put(req, res.clone());
          return res;
        })
        .catch(() => null);
      if (cached) {
        e.waitUntil(fresh);
        return cached;
      }
      const res = await fresh;
      if (res) return res;
      if (req.mode === 'navigate') return (await cache.match('index.html')) || Response.error();
      return Response.error();
    }),
  );
});
