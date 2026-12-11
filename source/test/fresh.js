// Staying current and reading answers back: styles that travel with the script, the build check, result links, and the
// line that shows how a typed estimate will be read.
const { open } = require('./lib'); const fs = require('fs'), path = require('path');
const html = fs.readFileSync(path.join(__dirname, '../dist/index.html'), 'utf8'), build = /name="dv-build" content="([^"]+)"/.exec(html)[1];
const state = { v: 1, mute: true, calm: true, seen: { geo: [], lang: [], est: [], exp: [] }, daily: {}, free: null, view: 'home', day: '2026-12-05' };
(async () => {
  let fails = 0;
  // 1. a cached page with no stylesheet at all (and no build stamp): the script brings the styles, and the page is replaced once
  { const bare = html.replace(/<style>[\s\S]*?<\/style>/, '').replace(/<meta name="dv-build"[^>]*>\n?/, ''); let docs = 0;
    const T = await open({ state, wait: 2500, setup: page => page.route(u => /\/dist\/index\.html/.test(u.href), r => { docs++; return r.fulfill({ contentType: 'text/html', body: bare }); }) });
    const st = await T.page.evaluate(() => ({ css: !!document.getElementById('dv-css'), radius: getComputedStyle(document.querySelector('.tabs')).borderRadius, btn: getComputedStyle(document.querySelector('.today .btn')).minHeight }));
    T.ok(st.css && st.radius === '14px' && st.btn === '56px' && docs === 2, `a page with no stylesheet is still fully styled by the script (${JSON.stringify(st)})`); fails += await T.done(); }
  // 2. a newer build on the site: an idle screen moves to it once; after that the game offers the reload
  { const T = await open({ state, config: { site: 'https://example.test/daily-vibe/', sw: true }, wait: 3000, setup: page => page.route('**/version.json*', r => r.fulfill({ contentType: 'application/json', body: '{"build":"2099-01-01.abcdef0"}' })) });
    const a = await T.page.evaluate(() => ({ q: location.search, banner: !!document.querySelector('.update') }));
    T.ok(a.q === '?v=2099-01-01.abcdef0' && a.banner, `a newer build is picked up without the player doing anything (${a.q}, banner ${a.banner})`);
    T.errs.splice(0, T.errs.length, ...T.errs.filter(e => !/ServiceWorker|service worker/i.test(e))); fails += await T.done(); }
  // 3. a shared result link opens the game itself and previews with its own score card
  { const T = await open({ state, wait: 400 }); await T.page.goto('http://127.0.0.1:8767/dist/s/721/'); await T.page.waitForTimeout(900);
    const a = await T.page.evaluate(() => ({ path: location.pathname, tabs: document.querySelectorAll('.tabs button').length, og: document.querySelector('meta[property="og:image"]').content, title: document.title, styled: getComputedStyle(document.querySelector('.tabs')).borderRadius }));
    T.ok(a.path === '/dist/' && a.tabs === 3 && /\/s\/721\.png\?v=2$/.test(a.og) && /^721 points on Daily Vibe/.test(a.title) && a.styled === '14px', `a result link opens the game in place (${a.path}, ${a.title})`);
    const img = await T.page.request.get('http://127.0.0.1:8767/dist/s/721.png'), hi = await T.page.request.get('http://127.0.0.1:8767/dist/s/1500/'); T.ok(img.ok() && (await img.body()).length > 8000 && hi.ok(), 'score cards exist from 0 to 1,500');
    T.ok(await T.page.evaluate(() => fetch('data/land-50m.json').then(r => r.ok)), 'and the game finds its own files from there'); fails += await T.done(); }
  // 4. the Sun round: the line under the box says how the answer will be read, whatever the unit chip says
  { const T = await open({ state: { ...state, view: 'free:est', free: { mode: 'est', id: 'sun-volume', sv: {} } }, wait: 600 }); const { page } = T;
    const reads = () => page.locator('.reads').innerText();
    await page.fill('.entry input', '1.2'); T.ok(await reads() === 'Your answer: 1,200,000 (1.2 million)', 'typed 1.2 with million: ' + await reads());
    await page.locator('.units .chip', { hasText: 'thousand' }).click(); T.ok(await reads() === 'Your answer: 1,200 (1.2 thousand)', 'the thousand chip is shown for what it is: ' + await reads());
    await page.fill('.entry input', '1,200,000'); T.ok(await reads() === 'Your answer: 1,200,000 (1.2 million)', 'a count typed in full is read as that count: ' + await reads());
    await T.dock(); await page.waitForTimeout(500); const stamp = await page.locator('.stamp').innerText(), line = await page.locator('.line').textContent();
    T.ok(/^100/.test(stamp) && /you 1\.2/.test(line), `1.2 million scores full marks and is shown as typed (${stamp.replace(/\s+/g, ' ')} | ${line.replace(/\s+/g, ' ')})`); fails += await T.done(); }
  // 5. a tiny guess is shown for what it was, not as 0.0
  { const T = await open({ state: { ...state, view: 'free:est', free: { mode: 'est', id: 'sun-volume', sv: {} } }, wait: 600 }); const { page } = T;
    await page.fill('.entry input', '1.2'); await page.locator('.units .chip', { hasText: 'thousand' }).click(); await T.dock(); await page.waitForTimeout(500);
    const line = (await page.locator('.line').textContent()).replace(/\s+/g, ' '); T.ok(/you 0\.0012/.test(line), 'a thousandfold miss is labelled 0.0012, not 0.0: ' + line); fails += await T.done(); }
  console.log(fails ? `${fails} FAILED` : 'STAYING CURRENT AND ANSWER READ-BACK: ALL CHECKS PASSED'); process.exit(fails ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
