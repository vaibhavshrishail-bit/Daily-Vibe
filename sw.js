// Daily Vibe offline cache, build 2026-12-12.cf6123f
const B = '2026-12-12.cf6123f', V = 'dv-' + B, FILES = ["app.js","apple-touch-icon.png","bank-geo.js","bank-more.js","bank.js","cities.js","config.js","data/borders.json","data/islets.json","data/lakes.json","data/land-110m.json","data/land-50m.json","deep.js","favicon.png","fonts/exo2.woff2","fonts/marcellus.woff2","hero.svg","icon-192.png","icon-512.png","img/africa.jpg","img/amazon.jpg","img/andes.jpg","img/aral.jpg","img/atlantic.jpg","img/baikal.jpg","img/balkhash.jpg","img/channel.jpg","img/gangesdelta.jpg","img/gibraltar.jpg","img/greatlakes.jpg","img/gulf.jpg","img/hawaii.jpg","img/himalaya.jpg","img/hormuz.jpg","img/indus.jpg","img/madagascar.jpg","img/malaya.jpg","img/newzealand.jpg","img/nile.jpg","img/northeast.jpg","img/orbit-baja.jpg","img/orbit-black-sea.jpg","img/orbit-iceland.jpg","img/orbit-kamchatka.jpg","img/orbit-korea.jpg","img/orbit-new-guinea.jpg","img/orbit-sinai.jpg","img/orbit-sri-lanka.jpg","img/orbit-sulawesi.jpg","img/orbit-yucatan.jpg","img/panama.jpg","img/patagonia.jpg","img/riftlakes.jpg","img/sindia.jpg","img/wallace.jpg","index.html","lex.js","manifest.webmanifest","plates.js","puzzles.js","topo-d.svg","topo-l.svg","words.js"];
// Every file is fetched past the browser's own cache. The page and the script must both carry this build before anything is kept:
// a half-updated site is refused, the previous cache stays in charge, and the browser tries again on the next visit.
const fresh = u => fetch(new Request(u, { cache: 'reload' })).then(r => { if (!r.ok) throw new Error(u + ' ' + r.status); return r; });
self.addEventListener('install', e => { e.waitUntil((async () => {
  try {
    const [page, app] = await Promise.all([fresh('./'), fresh('app.js')]);
    const [pt, at] = await Promise.all([page.clone().text(), app.clone().text()]);
    if (!pt.includes('name="dv-build" content="' + B + '"') || !at.includes(B)) throw new Error('mixed build');
    const c = await caches.open(V);
    await Promise.all([c.put('./', page.clone()), c.put('index.html', page), c.put('app.js', app)]);
    await Promise.all(FILES.filter(u => u !== 'index.html' && u !== 'app.js').map(u => fresh(u).then(r => c.put(u, r))));
  } catch (err) { await caches.delete(V); throw err; }
  await self.skipWaiting();
})()); });
self.addEventListener('activate', e => { e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k.startsWith('dv-') && k !== V).map(k => caches.delete(k)))).then(() => self.clients.claim())); });
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET' || u.origin !== location.origin || u.pathname.endsWith('/version.json')) return; // the leaderboard and the build check always go to the network
  e.respondWith(caches.open(V).then(c => c.match(e.request, { ignoreSearch: true }).then(hit => hit || fetch(e.request))));
});
