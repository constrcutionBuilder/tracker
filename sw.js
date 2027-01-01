// Service Worker: macht die App offline nutzbar.
// Strategie: sofort aus dem Cache antworten und im Hintergrund die neue Version holen.
// Bei jeder neuen App-Version den Namen CACHE erhöhen: Dann lädt die App die neuen Dateien und
// startet sich einmal selbst neu (siehe app.js), sodass ein Update schon beim ersten Öffnen ankommt.

const CACHE = 'tracker-v18';
// Modell der Übungs-Figur (siehe figur.js, ca. 2,8 MB): eigener Speicher, der App-Updates überlebt. Der Dateiname
// enthält die Version (fig/figur-v1.bin), die Datei ändert sich also nie – einmal geladen, kommt sie immer von hier.
const FIG_CACHE = 'tracker-fig-v1';
const isFigModel = (url) => url.origin === self.location.origin && /\/fig\/figur-[^/]+\.bin$/.test(url.pathname);
// Kennungen der Übungen: zu jeder gibt es ein Vorschaubild fig/thumbs/<Kennung>.webp
const FIG_IDS = ('bench latpull incline row lateral curl crunch squat hack rdl legpress legcurl calf wheel inclmach fly lat1 revfly face latcable hammer pullup latclose chestpress chestrow press triceps cablecurl kneeraise '
  + 'benchdb inclbar pecdeck dips pushup bentrow onerow deadlift pullover hyper shmach shbar latmach revpec szcurl scott inclcurl pushrope pushbar french closebench legext bulgarian lunge goblet frontsquat lyingcurl rdldb hipthrust abduct adduct kickback seatcalf presscalf crunchmach legraise').split(' ');
const ASSETS = [
  './',
  'index.html',
  'style.css',
  'app.js',
  'db.js',
  'util.js',
  'plan.js',
  'figur.js',
  'lib.js',
  'run.js',
  'food.js',
  'pdf.js',
  'manifest.json',
  'icons/icon-180.png',
  'icons/icon-192.png',
  'icons/icon-512.png',
  'fig/fig-rig.js',
  'fig/fig-ex.js',
  'fig/fig-guide.js',
  'fig/fig-text.js',
  'fig/fig-gl.js',
  ...FIG_IDS.map((id) => `fig/thumbs/${id}.webp`),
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
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE && k !== FIG_CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  );
});

self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (isFigModel(url)) {
    // Modell der Figur: aus dem Speicher, sonst einmal aus dem Netz holen und merken
    e.respondWith(
      caches.open(FIG_CACHE).then(async (cache) => {
        const cached = await cache.match(req.url);
        if (cached) return cached;
        const res = await fetch(req);
        if (res && res.ok) cache.put(req.url, res.clone());
        return res;
      }),
    );
    return;
  }
  if (url.origin !== self.location.origin) return;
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
