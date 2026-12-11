// The review of a finished daily: every round in the bank opens as a review page, with and without the player's own answer kept.
const { open } = require('./lib');
const path = require('path');
global.window = global; require(path.join(__dirname, '../dist/bank-geo.js')); require(path.join(__dirname, '../dist/plates.js')); require(path.join(__dirname, '../src/bank.js')); require(path.join(__dirname, '../src/bank-more.js'));
// the game puts each round's options in an id-seeded order when it loads the bank: load the same code so that the indexes here match
global.localStorage = { getItem: () => null, setItem() {} }; global.matchMedia = () => ({ matches: false }); require('esbuild').buildSync({ entryPoints: [path.join(__dirname, '../src/core.js')], bundle: true, format: 'cjs', platform: 'node', outfile: path.join(__dirname, '.core.cjs'), logLevel: 'error' }); require('./.core.cjs');
const SHELF = require('../src/shelf.json'), on = a => a.filter(r => !SHELF.includes(r.id));
const B0 = window.OXBOW_BANK, quick = process.argv.includes('--quick');
const ALL = [...on(window.OXBOW_GEO).map(r => [r, 'geo']), ...['lang', 'est', 'exp', 'hist', 'sky', 'earth', 'life', 'arts', 'field', 'built', 'ideas', 'matter', 'world'].flatMap(m => on(B0[m]).map(r => [r, m]))];
const at = d => new Date(2026, 11, d, 10, 0, 0);
const base = () => ({ v: 1, name: 'Tester', how: 1, mute: true, calm: true, seen: { geo: [], lang: [], est: [], exp: [] }, daily: {}, free: null, view: 'daily', day: '2026-12-08' });
// an answer of the right shape for each kind of round, deliberately not the right one where that is easy
function saidFor(r, mode) {
  const e = r.engine || mode;
  if (e === 'geo') { const A = r.answer; return r.kind === 'choice' ? { g: (A.correct + 1) % A.choices.length } : r.kind === 'parallel' ? { g: A.lat + 2 } : { g: [+(A.lon + 0.8).toFixed(3), +(A.lat - 0.6).toFixed(3)] }; }
  if (e === 'lang') return { g: (r.correct + 1) % r.choices.length };
  if (e === 'order') return { o: r.items.map((_, i) => i).reverse() };
  if (e === 'sort') return { s: r.items.map(() => 0) };
  if (e === 'match') return { m: r.pairs.map((_, i) => (i + 1) % r.pairs.length) };
  if (e === 'spot') return { g: r.zones.find(z => z.k !== r.correct).k };
  if (e === 'est') { const i = r.input; return i.type === 'range' ? { g1: 0 } : i.type === 'slider' ? { g1: i.min, g2: i.max } : { g1: +(r.answer() * 1.3).toPrecision(3) }; }
  return { a1: (r.q1.correct + 1) % r.q1.choices.length, a2: r.q2.correct };
}
const result = (r, mode, said) => ({ id: r.id, mode, score: 60, max: 100, hints: 1, detail: mode === 'geo' && r.kind !== 'choice' && r.kind !== 'parallel' ? '90 km off' : 'missed', pct: 0.6, km: 90, ...(said ? { said } : {}) });
const dayWith = (results, more = {}) => ({ n: 4, rounds: results.map(r => r.id), fid: 'f-hemoglobin', themed: false, speed: true, idx: 5, go: 1, results, done: true, fs: 'done', wager: 100, fin: { text: 'my guess', ok: false }, total: 200, ...more });
let fails = 0, pages = 0;
(async () => {
  // ---- a run finished before answers were kept: Daily Trivia № 4 exactly as it was dealt
  { const ids = [['fill:4:0', 'geo'], ['h-musa', 'hist'], ['bengali-script', 'lang'], ['s-venus-hot', 'sky'], ['pace', 'est']];
    const D = dayWith(ids.map(([id, mode], i) => ({ id, mode, score: i === 4 ? 0 : 100, max: 100, hints: 0, detail: i === 4 ? '305% off' : 'right', pct: i === 4 ? 0 : 1, ...(i === 1 ? { bonus: 50, tier: 'Lightning Solve' } : {}) })), { wager: 580, fin: { text: 'hemoglobin', ok: true }, total: 1030 });
    const T = await open({ state: { ...base(), daily: { '2026-12-08': D } }, date: at(8) }); const { page } = T;
    let t = await T.text();
    T.ok(await page.locator('.rows.tap button').count() === 6 && /Tap a round to see its question, the answer and the source/.test(t), 'the result screen offers all five rounds and the Final Clue for review');
    T.ok(/A pilgrim king: right, lightning solve \+50/.test(t) && /Thirty seconds a mile: 305% off/.test(t), 'and its rows still read as before');
    await T.shot('v-summary');
    await page.locator('.rows.tap button').nth(1).click(); await page.waitForTimeout(300); t = await T.text();
    T.ok(/Daily Trivia № 4, round 2 of 5/.test(t) && /Time Detective/.test(t) && (await page.locator('.prompt').innerText()).length > 20 && await page.locator('.opt.right').count() === 1 && await page.locator('.opt.wrong').count() === 0 && /Answer:/.test(t) && /lightning solve \+50/.test(t) && await page.locator('.srcwrap a').count() >= 1, 'round 2 opens with its question, the answer marked, the bonus and the source');
    T.ok(!/You said/.test(t), 'with no answer on record, none is invented');
    await T.shot('v-round2');
    await T.dock(1); await page.waitForTimeout(300); t = await T.text(); T.ok(/round 3 of 5/.test(t) && /Which one is the language of Kolkata/.test(t) && await page.locator('.ev div').count() === 1, 'Next question moves on, and the evidence is shown again');
    await T.dock(0); await page.waitForTimeout(300); T.ok(/round 2 of 5/.test(await T.text()), 'Previous steps back');
    await T.dock(1); await T.dock(1); await T.dock(1); await page.waitForTimeout(300); t = await T.text();
    T.ok(/round 5 of 5/.test(t) && /The answer:/.test(t) && /305% off/.test(t) && /The Quick Route/.test(t) && await page.locator('svg.line').count() === 0 && /The Final Clue/.test(await page.locator('#dock').innerText()), 'the estimate round shows the question, the answer and the working, without a marker for an unknown guess');
    await T.dock(1); await page.waitForTimeout(300); t = await T.text();
    T.ok(/Final Clue/.test(t) && /The category was/.test(t) && (await page.locator('.clue').innerText()).length > 30 && /Answer:/.test(t) && /You wrote: hemoglobin/.test(t) && /wager won/.test(t), 'the Final Clue page shows the clue, the answer and what was written');
    await T.shot('v-final');
    await T.dock(1); await page.waitForTimeout(300); T.ok(await page.locator('#share-text').count() === 1 && await page.locator('.rows.tap button').count() === 6, 'and leads back to the result');
    await page.locator('.rows.tap button').nth(5).click(); await page.waitForTimeout(300); T.ok(/Final Clue/.test(await T.text()), 'the Final Clue row opens its own page');
    await page.locator('.btn.ghost.small', { hasText: 'Back to the result' }).click(); await page.waitForTimeout(300); T.ok(await page.locator('#share-text').count() === 1, 'the link at the top leads back too');
    fails += await T.done(); }

  // ---- a past day with answers kept, opened from the Games tab
  { const pick = id => ALL.find(([r]) => r.id === id);
    const mk = (id, said, extra = {}) => { const [r, mode] = pick(id); return { ...result(r, mode, said), ...extra }; };
    const mirror = pick('mirror')[0], poly = pick('polynesian')[0];
    const D3 = dayWith([mk('dover', { g: [2.6, 50.3] }), mk('mirror', { a1: (mirror.q1.correct + 1) % mirror.q1.choices.length, a2: mirror.q2.correct }, { detail: '1 of 2', score: 50, hints: 0 }), mk('polynesian', { g: 1 }, { score: 0, pct: 0 }), mk('sun-volume', { g1: 1.2 }, { detail: '7.3% off', hints: 0 }), mk('thames', { g: [-1.2, 51.4] })], { n: 3, fid: 'f-greenland' });
    const T = await open({ state: { ...base(), view: 'me', daily: { '2026-12-07': D3 } }, date: at(8) }); const { page } = T;
    T.ok(await page.locator('.rows.past .linkb').count() === 1, 'a finished past day offers “See the questions”');
    await page.locator('.rows.past .linkb').click(); await page.waitForTimeout(300); let t = await T.text();
    T.ok(/Daily Trivia № 3, round 1 of 5/.test(t) && await page.locator('.plate .ov .pin').count() === 1 && await page.locator('.plate .ov .tgt').count() === 1 && /Pin: your guess/.test(t) && /Strait of Dover/.test(t), 'a map round shows the pin that was placed and the answer');
    await T.shot('v-map');
    await T.dock(0); await page.waitForTimeout(400); t = await T.text();
    T.ok(/round 2 of 5/.test(t) && await page.locator('.prompt').count() === 2 && await page.locator('.opt.right').count() === 2 && await page.locator('.opt.wrong').count() === 1 && /1 of 2 called/.test(t) && await page.locator('.pair figure').count() === 2, 'a two-step experiment shows both questions, both answers, the miss, and the before and after');
    await T.shot('v-exp');
    await T.dock(1); await page.waitForTimeout(300); t = await T.text();
    T.ok(/You said: akoha/.test(t) && /Answer: aloha/.test(t) && await page.locator('.opt.wrong').count() === 1 && await page.locator('.ev div').count() === 4, 'a missed choice shows what was picked beside the answer');
    await T.dock(1); await page.waitForTimeout(300); t = await T.text();
    T.ok(/You said: 1\.2 million/.test(t) && await page.locator('svg.line').count() === 1 && /you 1\.2/.test(await page.locator('svg.line').textContent()), 'an estimate shows the number given, on the line: ' + (t.match(/You said: [^\n]*/) || [''])[0]);
    await T.shot('v-est');
    await T.dock(1); await page.waitForTimeout(300); t = await T.text(); T.ok(/round 5 of 5/.test(t) && /Thames Head/.test(t) && await page.locator('.plate').count() === 1 && await page.locator('.globe').count() === 0, 'a globe round is reviewed on its map');
    await T.dock(1); await T.dock(1); await page.waitForTimeout(300); T.ok(/Past Dailies/.test(await T.text()) && /Personal/.test(await T.text()), 'from a past day, the last button leads back to the Personal section');
    fails += await T.done(); }

  // ---- every round in the bank, five to a run, each opened as a review page with an answer kept
  const extra = [['fill:4:0', 'geo'], ['fill:5:1', 'exp'], ['fill:7:2', 'est'], ['fill:8:3', 'lang'], ['fill:9:4', 'geo']].map(([id, mode]) => ({ id, mode, score: 100, max: 100, hints: 0, detail: 'right', pct: 1 }));
  const list = [...ALL.map(([r, mode]) => result(r, mode, saidFor(r, mode))), ...extra], step = quick ? 25 : 5;
  for (let k = 0; k < list.length; k += step) {
    const five = list.slice(k, k + 5), T = await open({ state: { ...base(), daily: { '2026-12-08': dayWith(five) } }, date: at(8), full: false }); const { page } = T;
    await page.locator('.rows.tap button').first().click();
    for (let j = 0; j < five.length; j++) {
      await page.waitForTimeout(140);
      const info = await page.evaluate(() => ({ meta: document.querySelector('.meta')?.innerText || '', prompt: [...document.querySelectorAll('.prompt')].map(e => e.innerText).join(' | '), stamp: !!document.querySelector('.stamp'), src: !!document.querySelector('.srcwrap'), text: document.querySelector('#app').innerText.length }));
      const good = new RegExp(`round ${j + 1} of ${five.length}`).test(info.meta) && info.prompt.length > 8 && info.stamp && info.src && info.text > 200;
      if (!good) T.ok(false, `review page for ${five[j].id}: ${JSON.stringify(info).slice(0, 200)}`); pages++;
      await page.locator('#dock .btn').last().click();
    }
    await page.waitForTimeout(140); T.ok(/Final Clue/.test(await T.text()), `${five.map(r => r.id).join(', ')}: all open`);
    fails += await T.done();
  }
  console.log(fails ? `${fails} FAILED` : `REVIEW: ALL CHECKS PASSED (${pages} round pages opened)`); process.exit(fails ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
