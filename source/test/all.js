// Plays every round in the bank once in free play (forced by saved state), checking for errors and sane scoring.
const { open } = require('./lib');
const path = require('path');
global.window = global; require(path.join(__dirname, '../dist/bank-geo.js')); require(path.join(__dirname, '../dist/plates.js')); require(path.join(__dirname, '../src/bank.js')); require(path.join(__dirname, '../src/bank-more.js'));
// the game puts each round's options in an id-seeded order when it loads the bank: load the same code so that the indexes here match
global.localStorage = { getItem: () => null, setItem() {} }; global.matchMedia = () => ({ matches: false }); require('esbuild').buildSync({ entryPoints: [path.join(__dirname, '../src/core.js')], bundle: true, format: 'cjs', platform: 'node', outfile: path.join(__dirname, '.core.cjs'), logLevel: 'error' }); require('./.core.cjs');
const SHELF = require('../src/shelf.json'), on = a => a.filter(r => !SHELF.includes(r.id));
const GEO = on(window.OXBOW_GEO), B0 = window.OXBOW_BANK, B = { lang: on(B0.lang), est: on(B0.est), exp: on(B0.exp) };
B.lang.forEach(r => { r.mode = 'lang'; }); B.est.forEach(r => { r.mode = 'est'; });
// the newer categories reuse the evidence and estimate screens
const MORE = ['hist', 'sky', 'earth', 'life', 'arts', 'field', 'built', 'ideas', 'matter', 'world'].flatMap(m => on(B0[m]).map(r => Object.assign(r, { mode: m })));
const only = process.argv[2] ? process.argv[2].split(',') : null, dark = process.argv.includes('--dark'), reduce = process.argv.includes('--reduce');
const day = '2026-12-05';
const seed = (mode, id, sv = {}) => ({ v: 1, mute: false, calm: false, seen: { geo: [], lang: [], est: [], exp: [] }, daily: {}, free: { mode, id, sv }, view: 'free:' + mode, day });
let fails = 0; const log = [];
async function run(mode, r, fn, sv) {
  const T = await open({ state: seed(mode, r.id, sv), dark, reduce, wait: 450 }); const { page } = T;
  try {
    await T.shot(`r-${r.id}-0`);
    await fn(T, page);
    await page.waitForTimeout(mode === 'geo' && r.kind === 'globe' ? 900 : 300);
    const stamp = (await page.locator('.stamp').innerText()).replace(/\n/g, ' ');
    T.ok(await page.locator('.src').count() === 1, 'sources block ' + r.id);
    T.ok(await page.locator('.deep').count() === 1 && (await page.locator('.deep p').innerText()).length > 120, 'longer story shown ' + r.id);
    T.ok(await page.locator('#dock .btn').innerText() === 'Next question', 'next button ' + r.id);
    await T.shot(`r-${r.id}-1`);
    log.push(`${r.id.padEnd(20)} ${stamp}`);
    return { T, stamp, score: parseInt(stamp) };
  } catch (e) { T.fails++; console.log('  EXC', r.id, e.message.split('\n')[0]); return { T, stamp: '', score: NaN }; }
}
const hints = async page => { while (await page.locator('.chip').count()) { await page.locator('.chip').click(); await page.waitForTimeout(120); } };
const frac = (g, lon, lat) => g.type === 'lin' ? [(lon - g.lw) / (g.le - g.lw), (g.ln - lat) / (g.ln - g.ls)] : [(lon - g.lw) / (g.le - g.lw), (g.y0 - g.k * Math.log(Math.tan(Math.PI / 4 + lat * Math.PI / 360))) / g.h];
(async () => {
  for (const r of GEO) {
    if (only && !only.includes(r.id)) continue;
    const A = r.answer, g = r.views[0].geo; let res;
    if (r.kind === 'imgpin') res = await run('geo', r, async (T, page) => { const [fx, fy] = frac(g, A.lon, A.lat); await T.plateTap(fx, fy); await hints(page); T.ok(await page.locator('.ov .pin').count() === 1, 'pin survives taking hints ' + r.id); await T.dock(); });
    else if (r.kind === 'parallel') res = await run('geo', r, async (T, page) => { const [, fy] = frac(g, g.lw, A.lat); await T.plateTap(0.4, fy + 0.02); await page.locator('#dock .nb').nth(0).click(); await page.locator('#dock .nb').nth(0).click(); await hints(page); await T.shot(`r-${r.id}-h`); await T.dock(2); });
    else if (r.kind === 'globe') res = await run('geo', r, async (T, page) => { await hints(page); await T.shot(`r-${r.id}-h`); await T.dock(); await page.waitForTimeout(500); await T.dock(1); }, { h: 0, w: 0, g: [A.lon + 0.3, A.lat - 0.2], c: [A.lon + 0.3, A.lat - 0.2], k: 4 });
    else res = await run('geo', r, async (T, page) => { await hints(page); await T.shot(`r-${r.id}-h`); await page.locator('.opt').nth(A.correct).click(); await T.dock(); });
    const want = 100 - 20 * r.hints.length;
    // the line rounds are played about a degree off on purpose: a near miss should lose only a point or two
    if (r.kind === 'parallel') res.T.ok(res.score >= want - 4 && res.score <= want, `${r.id}: near miss should score just under ${want}, got ${res.stamp}`);
    else res.T.ok(res.score === want, `${r.id}: on-target answer with all hints should score ${want}, got ${res.stamp}`);
    res.T.ok(await res.T.page.locator('.pl-ring').count() >= 1 || r.id === 'antipode' || r.id === 'lakes3', 'reveal marks ' + r.id);
    fails += await res.T.done();
  }
  for (const r of [...B.lang, ...MORE.filter(r => r.engine === 'lang'), ...B.exp.filter(r => r.engine === 'lang').map(r => Object.assign(r, { mode: 'exp' }))]) {
    if (only && !only.includes(r.id)) continue;
    const res = await run(r.mode, r, async (T, page) => { await hints(page); await page.locator('.opt').nth(r.correct).click(); await T.dock(); });
    res.T.ok(res.score === 100 - 20 * r.hints.length, 'lang score ' + r.id + ' ' + res.stamp); res.T.ok(await res.T.page.locator('.parts').count() === 1, 'breakdown ' + r.id);
    fails += await res.T.done();
  }
  for (const r of MORE.filter(r => ['sort', 'match', 'spot'].includes(r.engine))) { // the other hands-on rounds, each answered right
    if (only && !only.includes(r.id)) continue;
    const res = await run(r.mode, r, async (T, page) => { await hints(page); T.ok(await page.locator('#dock .btn').isDisabled(), 'the lock waits ' + r.id);
      if (r.engine === 'sort') for (let i = 0; i < r.items.length; i++) await page.locator(`.srtrow[data-i="${i}"] .seg button[data-k="${r.items[i].b}"]`).click();
      else if (r.engine === 'match') for (let k = 0; k < r.pairs.length; k++) { const l = await page.locator('.mt.sel').getAttribute('data-l'); await page.locator(`.mt[data-r="${l}"]`).click(); }
      else await page.locator(`.spot [data-z="${r.correct}"]`).first().dispatchEvent('click'); // a part can sit under another one's center, so the tap is sent to the part itself
      await T.dock(); });
    res.T.ok(res.score === 100 - 20 * r.hints.length, r.engine + ' score ' + r.id + ' ' + res.stamp);
    fails += await res.T.done();
  }
  for (const r of MORE.filter(r => r.engine === 'order')) { // put in order: tap the items in the right order, then lock
    if (only && !only.includes(r.id)) continue;
    const res = await run(r.mode, r, async (T, page) => { await hints(page); T.ok(await page.locator('#dock .btn').isDisabled(), 'the lock waits for every item ' + r.id);
      for (let i = 0; i < r.items.length; i++) await page.locator(`.orditem:not(.placed)[data-i="${i}"]`).click(); T.ok(await page.locator('.orditem.placed').count() === r.items.length, 'all placed ' + r.id); await T.dock(); });
    res.T.ok(res.score === 100 - 20 * r.hints.length, 'order score ' + r.id + ' ' + res.stamp); res.T.ok(await res.T.page.locator('.ordkey li.ok').count() === r.items.length, 'the reveal marks every place right ' + r.id);
    fails += await res.T.done();
  }
  const typed = { pace: '13:06', thunder: '3100 m', blocks: '1.6 h', heartbeats: '28.8k', 'heart-liters': '7.1k', eratosthenes: '250k', 'sun-volume': '1.3', 'h-east-west': '977', 's-ocean': '2.5k', 's-quake': '1k', 'l-codons': '64', 'l-breath': '8.6k', 'a-octave': '1760', 'a-numerals': '1813', 'e-around': '44.5', 'e-seconds': '31.5 million', 'e-fold': '105', 'h-sutra': '587', 'h-fire': '1666', 'h-cable': '1858', 's-mars-year': '687', 's-deep': '2.1 km', 'l-smallpox': '1980', 'l-penicillin': '1928', 'a-frames': '129,600' };
  for (const r of [...B.est, ...MORE.filter(r => r.engine === 'est')]) {
    if (only && !only.includes(r.id)) continue;
    const ans = r.answer();
    const res = await run(r.mode, r, async (T, page) => {
      if (r.input.type === 'number') { await page.locator('.entry input').fill('abc'); T.ok(await page.locator('.err').isVisible() && await page.locator('#dock .btn').isDisabled(), 'bad entry explained and blocked ' + r.id); if (r.id === 'thunder') { await page.locator('.entry input').fill('3100'); await page.locator('.units .chip').nth(1).click(); T.ok(!(await page.locator('#dock .btn').isDisabled()), 'unit chip accepted'); } else await page.locator('.entry input').fill(typed[r.id]); await T.shot(`r-${r.id}-t`); await T.dock(); }
      else if (r.input.type === 'range') { await page.locator('.opt').nth(4).click(); await T.dock(); T.ok(/Second look/.test(await T.text()), 'benchmark offered ' + r.id); await T.shot(`r-${r.id}-b`); await page.locator('.opt').nth(2).click(); await T.dock(1); }
      else { const first = r.bench ? ans * 0.55 : ans; await page.$eval('input[type=range]', (e, v) => { e.value = v; e.dispatchEvent(new Event('input', { bubbles: true })); }, first); await T.dock();
        if (r.bench) { T.ok(/Second look/.test(await T.text()) && await page.locator('#dock .btn').nth(1).isDisabled(), 'benchmark offered, revise disabled until changed ' + r.id); if (r.id === 'rain') await T.dock(0); else { await page.$eval('input[type=range]', (e, v) => { e.value = v; e.dispatchEvent(new Event('input', { bubbles: true })); }, ans); await T.shot(`r-${r.id}-b`); await T.dock(1); } } }
    });
    const want = r.input.type === 'range' ? 80 : r.bench ? (r.id === 'rain' ? null : 80) : 100;
    if (want !== null) res.T.ok(res.score === want, `est ${r.id} expected ${want}, got ${res.stamp}`); else res.T.ok(res.score > 5 && res.score < 60, 'kept first guess scores partial ' + res.stamp);
    res.T.ok(/quick route/i.test(await res.T.text()), 'mental route ' + r.id);
    fails += await res.T.done();
  }
  for (const r of B.exp.filter(r => !r.engine)) {
    if (only && !only.includes(r.id)) continue;
    const res = await run('exp', r, async (T, page) => { await page.locator('.opt').nth(r.q1.correct).click(); await T.dock(); await T.shot(`r-${r.id}-m`); await page.locator('.opts').last().locator('.opt').nth(r.q2.correct).click(); await T.dock(); });
    res.T.ok(res.score === 100, 'exp both right ' + r.id + ' ' + res.stamp); res.T.ok(await res.T.page.locator('.pair figure').count() === 2, 'two outcomes ' + r.id);
    fails += await res.T.done();
  }
  console.log(log.join('\n')); console.log(fails ? `${fails} FAILED` : `ALL ${log.length} ROUNDS PLAYED CLEAN`); process.exit(fails ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
