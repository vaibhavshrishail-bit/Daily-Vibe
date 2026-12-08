// The drawn map plates load after the game has started (plates.js). A screen that draws one waits for them, says so,
// asks again when they fail, and never shows half a round.
const { open } = require('./lib');
const state = { v: 1, name: 'Tester', how: 1, mute: true, calm: true, seen: { geo: [], lang: [], est: [], exp: [] }, daily: {}, free: null, view: 'home', day: '2026-12-08' };
const at = new Date(2026, 11, 8, 10, 0, 0);
const result = (id, mode) => ({ id, mode, score: 60, max: 100, hints: 0, detail: 'missed', pct: 0.6 });
(async () => {
  let fails = 0;
  // 1. slow plates: the home screen is there before them, a geography round waits, then draws
  { let asked = 0;
    const T = await open({ state: { ...state, view: 'free:geo', free: { mode: 'geo', id: 'okavango', sv: {} } }, date: at, wait: 700, until: 'domcontentloaded',
      setup: page => page.route('**/plates.js*', async r => { asked++; await new Promise(f => setTimeout(f, 2500)); return r.continue(); }) }); const { page } = T;
    let a = await page.evaluate(() => ({ wait: !!document.querySelector('.platewait'), plate: !!document.querySelector('.plate'), tabs: document.querySelectorAll('.tabs button').length, clock: !!document.querySelector('.clock'), plates: !!window.OXBOW_PLATES, rounds: window.OXBOW_GEO.length }));
    T.ok(a.wait && !a.plate && a.tabs === 3 && !a.clock && !a.plates && a.rounds >= 40, `before the plates arrive the game is up and the round waits, with no clock running (${JSON.stringify(a)})`);
    T.ok(/Loading the map/.test(await T.text()), 'and it says what it is waiting for');
    await T.shot('p-wait');
    await page.waitForTimeout(2600);
    a = await page.evaluate(() => ({ wait: !!document.querySelector('.platewait'), plate: (document.querySelector('.plate svg') || { innerHTML: '' }).innerHTML.length, prompt: (document.querySelector('.prompt') || {}).innerText || '' }));
    T.ok(!a.wait && a.plate > 2000 && a.prompt.length > 20 && asked === 1, `once they are in, the round opens by itself with its plate drawn (${a.plate} characters of drawing, asked ${asked} time)`);
    fails += await T.done(); }
  // 2. plates that fail: the game asks again after a few seconds, says so when that fails too, and Try again works
  { let asked = 0, block = true;
    const T = await open({ state: { ...state, view: 'free:geo', free: { mode: 'geo', id: 'okavango', sv: {} } }, date: at, wait: 700, until: 'domcontentloaded',
      setup: page => page.route('**/plates.js*', r => { asked++; return block ? r.abort() : r.continue(); }) }); const { page } = T;
    T.ok(await page.locator('.platewait').count() === 1 && await page.locator('.platewait .btn').count() === 0, 'a failed request leaves the round waiting');
    await page.waitForTimeout(6200);
    let t = await T.text();
    T.ok(asked === 2 && /The map did not load\. Check your connection, then try again\./.test(t) && await page.locator('.platewait .btn').count() === 1, `after six seconds it asks again, and says so when that fails (asked ${asked})`);
    await T.shot('p-failed');
    block = false; await page.locator('.platewait .btn').click(); await page.waitForTimeout(900);
    const a = await page.evaluate(() => ({ wait: !!document.querySelector('.platewait'), plate: (document.querySelector('.plate svg') || { innerHTML: '' }).innerHTML.length }));
    T.ok(asked === 3 && !a.wait && a.plate > 2000, `Try again brings the round up (${a.plate} characters of drawing)`);
    T.errs.splice(0, T.errs.length, ...T.errs.filter(e => !/ERR_FAILED|Failed to load resource/i.test(e))); fails += await T.done(); }
  // 3. leaving the wait screen: the round does not jump back in when the plates land
  { const T = await open({ state: { ...state, view: 'free:geo', free: { mode: 'geo', id: 'okavango', sv: {} } }, date: at, wait: 700, until: 'domcontentloaded',
      setup: page => page.route('**/plates.js*', async r => { await new Promise(f => setTimeout(f, 2000)); return r.continue(); }) }); const { page } = T;
    await page.locator('.tabs button').first().click(); await page.waitForTimeout(2200);
    const a = await page.evaluate(() => ({ wait: !!document.querySelector('.platewait'), plate: !!document.querySelector('.plate'), plates: !!window.OXBOW_PLATES }));
    T.ok(!a.wait && !a.plate && a.plates, `a player who left the wait screen stays where they went (${JSON.stringify(a)})`);
    fails += await T.done(); }
  // 4. the review of a geography round waits the same way
  { const D = { n: 4, rounds: ['okavango', 'h-musa', 's-venus-hot', 'pace', 'hoop'], fid: 'f-hemoglobin', themed: false, speed: true, idx: 5, go: 1, done: true, fs: 'done', wager: 100, fin: { text: 'my guess', ok: false }, total: 200,
      results: [result('okavango', 'geo'), result('h-musa', 'hist'), result('s-venus-hot', 'sky'), result('pace', 'est'), result('hoop', 'exp')] };
    const T = await open({ state: { ...state, view: 'daily', daily: { '2026-12-08': D } }, date: at, wait: 700, until: 'domcontentloaded',
      setup: page => page.route('**/plates.js*', async r => { await new Promise(f => setTimeout(f, 2500)); return r.continue(); }) }); const { page } = T;
    await page.locator('.rows.tap button').first().click(); await page.waitForTimeout(300);
    T.ok(await page.locator('.platewait').count() === 1 && await page.locator('.plate').count() === 0, 'opening the review of a map round before the plates are in waits for them');
    await page.waitForTimeout(2600); const t = await T.text();
    T.ok(await page.locator('.platewait').count() === 0 && await page.locator('.plate svg').count() === 1 && /round 1 of 5/.test(t), 'and then shows the review with its plate');
    fails += await T.done(); }
  // 5. the ordinary case: plates already in when the round opens, no wait screen at all
  { const T = await open({ state: { ...state, view: 'free:geo', free: { mode: 'geo', id: 'okavango', sv: {} } }, date: at, wait: 900 }); const { page } = T;
    const a = await page.evaluate(() => ({ wait: !!document.querySelector('.platewait'), plate: (document.querySelector('.plate svg') || { innerHTML: '' }).innerHTML.length }));
    T.ok(!a.wait && a.plate > 2000, `with the plates in, a map round opens at once (${a.plate} characters of drawing)`);
    fails += await T.done(); }
  console.log(fails ? fails + ' FAILED' : 'PLATES: ALL PASSED'); process.exit(fails ? 1 : 0);
})();
