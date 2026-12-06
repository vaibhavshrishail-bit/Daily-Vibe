// Daily Vibe offline cache, build 2026-12-06.90a9b3b
const V = 'dv-2026-12-06.90a9b3b', FILES = ["./","app.js","apple-touch-icon.png","bank-geo.js","bank-more.js","bank.js","cities.js","config.js","data/borders.json","data/islets.json","data/lakes.json","data/land-110m.json","data/land-50m.json","deep.js","favicon.png","fonts/besley.woff2","fonts/caveat-600.woff2","fonts/hanken.woff2","icon-192.png","icon-512.png","img/africa.jpg","img/amazon.jpg","img/andes.jpg","img/aral.jpg","img/atlantic.jpg","img/baikal.jpg","img/balkhash.jpg","img/channel.jpg","img/gangesdelta.jpg","img/gibraltar.jpg","img/greatlakes.jpg","img/gulf.jpg","img/hawaii.jpg","img/himalaya.jpg","img/hormuz.jpg","img/indus.jpg","img/madagascar.jpg","img/malaya.jpg","img/newzealand.jpg","img/nile.jpg","img/northeast.jpg","img/panama.jpg","img/patagonia.jpg","img/riftlakes.jpg","img/sindia.jpg","img/wallace.jpg","index.html","manifest.webmanifest"];
self.addEventListener('install', e => { e.waitUntil(caches.open(V).then(c => c.addAll(FILES)).then(() => self.skipWaiting())); });
self.addEventListener('activate', e => { e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k.startsWith('dv-') && k !== V).map(k => caches.delete(k)))).then(() => self.clients.claim())); });
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET' || u.origin !== location.origin) return; // the leaderboard always goes to the network
  e.respondWith(caches.open(V).then(c => c.match(e.request, { ignoreSearch: true }).then(hit => hit || fetch(e.request))));
});
