// The website copy keeps itself on the device: after one visit it loads and plays with no connection. Also checks the link-preview tags.
const { open } = require('./lib');
(async () => {
  const T = await open({ state: { v: 1, mute: false, calm: false, seen: { geo: [], lang: [], est: [], exp: [] }, daily: {}, free: null, view: 'home', day: '2026-12-05' }, config: { site: 'https://example.test/daily-vibe/', sw: true }, wait: 800 }); const { page } = T;
  const head = await page.evaluate(() => ({ og: document.querySelector('meta[property="og:image"]')?.content, desc: document.querySelector('meta[name="description"]')?.content, icon: document.querySelector('link[rel="apple-touch-icon"]')?.getAttribute('href'), man: document.querySelector('link[rel="manifest"]')?.getAttribute('href'), card: document.querySelector('meta[name="twitter:card"]')?.content }));
  T.ok(/^https:\/\/.+\/og\.png$/.test(head.og) && head.desc.length > 40 && head.icon === 'apple-touch-icon.png' && head.man === 'manifest.webmanifest' && head.card === 'summary_large_image', 'link-preview and home-screen tags are in place');
  for (const f of ['og.png', 'apple-touch-icon.png', 'icon-192.png', 'icon-512.png', 'favicon.png', 'manifest.webmanifest', 'sw.js']) T.ok((await page.request.get('http://127.0.0.1:8767/dist/' + f)).ok(), 'served: ' + f);
  const man = await (await page.request.get('http://127.0.0.1:8767/dist/manifest.webmanifest')).json(); T.ok(man.display === 'standalone' && man.start_url === './' && man.icons.length >= 2, 'the manifest opens the game full-screen from the home screen');
  // the worker installs and fills its cache
  const cached = await page.evaluate(async () => { const reg = await navigator.serviceWorker.ready; for (let i = 0; i < 100 && !navigator.serviceWorker.controller; i++) await new Promise(r => setTimeout(r, 100)); const keys = await caches.keys(), c = await caches.open(keys[0]); return { keys, n: (await c.keys()).length, scope: reg.scope, controlled: !!navigator.serviceWorker.controller }; });
  T.ok(cached.keys.length === 1 && /^dv-\d{4}-\d\d-\d\d\./.test(cached.keys[0]) && cached.n >= 45 && cached.controlled, `the offline copy is stored: ${cached.n} files in ${cached.keys[0]}`);
  // no connection: the game still loads, the globe data is there, and a round can be played
  await page.context().setOffline(true); await T.reload(); await page.waitForTimeout(600);
  T.ok(/Games/.test(await T.text()) && await page.locator('.tabs button').count() === 3, 'with no connection the game still opens');
  T.ok(await page.evaluate(() => fetch('data/land-50m.json').then(r => r.ok)) && await page.evaluate(() => fetch('img/nile.jpg').then(r => r.ok)), 'maps and images come from the stored copy');
  await page.locator('.today.run .btn').click(); await page.waitForTimeout(900); T.ok(/Endless trivia, round 1/.test(await T.text()) && await page.locator('.globe canvas').count() === 1, 'the endless trivia run starts offline');
  const b = await page.locator('.globe canvas').boundingBox(); await page.touchscreen.tap(b.x + b.width * 0.6, b.y + b.height * 0.4); await page.waitForTimeout(900); await T.dock(); await page.waitForTimeout(700); T.ok(await page.locator('.stamp').count() === 1, 'and a round can be played to its result');
  await page.locator('.tabs button, #menu').first().click().catch(() => {}); await page.locator('#menu').click().catch(() => {}); await page.waitForTimeout(300);
  T.errs.splice(0, T.errs.length, ...T.errs.filter(e => !/ERR_INTERNET_DISCONNECTED|Failed to fetch|supabase/.test(e))); // the leaderboard is rightly unreachable offline
  const f = await T.done(); console.log(f ? `${f} FAILED` : 'OFFLINE AND LINK PREVIEW: ALL CHECKS PASSED'); process.exit(f ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
