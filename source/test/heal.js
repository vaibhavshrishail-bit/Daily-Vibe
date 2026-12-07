// A page and a script from different builds must never stay together: the script reloads a stale page once, and the offline
// cache refuses to store a mixed set. This is the fault that left a phone showing unstyled screens.
const { open } = require('./lib'); const fs = require('fs'), path = require('path');
const html = fs.readFileSync(path.join(__dirname, '../dist/index.html'), 'utf8'), build = /name="dv-build" content="([^"]+)"/.exec(html)[1];
const stale = html.replace(/<meta name="dv-build"[^>]*>\n?/, '').replace(/\.js\?v=[^"]+"/g, '.js"');
const state = { v: 1, mute: false, calm: false, seen: { geo: [], lang: [], est: [], exp: [] }, daily: {}, free: null, view: 'home', day: '2026-12-05' };
(async () => {
  let fails = 0;
  // 1. an old page with the new script: one reload, and the fresh page takes over
  { let docs = 0; const T = await open({ state, wait: 1500, setup: page => page.route(u => /\/dist\/index\.html/.test(u.href), r => { docs++; return /[?&]v=/.test(r.request().url()) ? r.continue() : r.fulfill({ contentType: 'text/html', body: stale }); }) });
    const got = await T.page.evaluate(() => ({ q: location.search, meta: (document.querySelector('meta[name="dv-build"]') || {}).content, tabs: document.querySelectorAll('.tabs button').length }));
    T.ok(docs === 2 && got.q === '?v=' + build && got.meta === build && got.tabs === 3, `a stale page is replaced by the current one after a single reload (${docs} loads, ${got.q})`); fails += await T.done(); }
  // 2. a page that stays stale is reloaded once and then left alone: no loop
  { let docs = 0; const T = await open({ state, wait: 2500, setup: page => page.route(u => /\/dist\/index\.html/.test(u.href), r => { docs++; return r.fulfill({ contentType: 'text/html', body: stale }); }) });
    T.ok(docs === 2 && await T.page.locator('.tabs button').count() === 3, `a page that cannot be refreshed is tried once, then the game carries on (${docs} loads)`); fails += await T.done(); }
  // 3. the offline cache will not store a page from another build next to this build's script
  { let mixed = true, asked = 0; const T = await open({ state, config: { site: 'https://example.test/daily-vibe/', sw: true }, wait: 2500, setup: (page, ctx) => ctx.route(u => /\/dist\/$/.test(u.href), r => { asked++; return mixed ? r.fulfill({ contentType: 'text/html', body: stale }) : r.fulfill({ contentType: 'text/html', body: html }); }) });
    const a = await T.page.evaluate(async () => ({ keys: await caches.keys(), ctl: !!navigator.serviceWorker.controller }));
    T.ok(asked >= 1 && a.keys.length === 0 && !a.ctl, `a mixed set is refused: nothing stored, no worker in charge (asked ${asked}, caches ${a.keys.length})`);
    mixed = false; await T.reload(); await T.page.waitForTimeout(2500);
    const b = await T.page.evaluate(async () => { const keys = await caches.keys(); const c = keys[0] && await caches.open(keys[0]); const pg = c && await c.match('./'); return { keys, n: c ? (await c.keys()).length : 0, page: pg ? await pg.text() : '', ctl: !!navigator.serviceWorker.controller }; });
    T.ok(b.keys.length === 1 && b.keys[0] === 'dv-' + build && b.n >= 45 && b.page.includes(`content="${build}"`) && b.ctl, `once the site is whole the cache fills with one build (${b.n} files)`);
    T.errs.splice(0, T.errs.length, ...T.errs.filter(e => !/mixed build|ServiceWorker|service worker/i.test(e))); fails += await T.done(); }
  console.log(fails ? `${fails} FAILED` : 'BUILD MATCH AND SELF-REPAIR: ALL CHECKS PASSED'); process.exit(fails ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
