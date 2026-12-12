// Daily Trivia score marks at iPhone size: 500 points or more is a good score (one star), 1,000 or more a great one (two stars).
// Checked where a daily total is shown: the result, its share text, the Games card, past days and the start screen.
const { open } = require('./lib');
const base = () => ({ v: 1, mute: true, calm: true, seen: { geo: [], lang: [], est: [], exp: [] }, daily: {}, free: null, view: 'daily', day: '2026-12-08' });
const res = (id, mode, score, extra = {}) => ({ id, mode, score, max: 100, hints: 0, detail: 'right', pct: score / 100, ...extra });
const DAYS = { '2026-12-06': [2, ['africa-equator', 'doubling', 'tank', 'hangul-block', 'nyc-delhi'], ['geo', 'est', 'exp', 'lang', 'geo'], 'f-eastriver'], '2026-12-07': [3, ['dover', 'mirror', 'polynesian', 'sun-volume', 'thames'], ['geo', 'exp', 'lang', 'est', 'geo'], 'f-greenland'], '2026-12-08': [4, ['fill:4:0', 'h-musa', 'bengali-script', 's-venus-hot', 'pace'], ['geo', 'hist', 'lang', 'sky', 'est'], 'f-hemoglobin'] };
// a finished day worth `total`: five rounds, speed bonuses to make up the rest, and a 100-point wager won or lost
const dayOf = (k, total) => { const [n, rounds, modes, fid] = DAYS[k], ok = total >= 100, body = total - (ok ? 100 : -100), each = Math.min(100, Math.floor(body / 5)), scores = [each, each, each, each, Math.min(100, body - 4 * each)], bonus = body - scores.reduce((a, b) => a + b, 0);
  return { n, rounds, fid, themed: false, speed: true, idx: 5, go: 1, cur: {}, results: rounds.map((id, i) => res(id, modes[i], scores[i], i === 0 && bonus ? { bonus, tier: 'Lightning Solve' } : {})), done: true, fs: 'done', wager: 100, fin: { text: 'x', ok }, total }; };
const at = d => new Date(2026, 11, d, 10, 0, 0), flat = t => t.replace(/\s+/g, ' ').trim();
let fails = 0;
(async () => {
  for (const [total, k, name, say, stars] of [[499, 0], [500, 1, 'Good Score', '500 points or more.', '★'], [999, 1, 'Good Score', '500 points or more.', '★'], [1000, 2, 'Great Score', '1,000 points or more: the top mark.', '★★'], [1340, 2, 'Great Score', '1,000 points or more: the top mark.', '★★']]) {
    const T = await open({ state: { ...base(), daily: { '2026-12-08': dayOf('2026-12-08', total) } }, date: at(8), full: false }), { page } = T, shown = total.toLocaleString('en-US');
    const text = flat(await T.text()), share = await page.locator('#share-text').inputValue();
    T.ok(new RegExp(`${shown} of a possible 1,500`).test(text) && (await T.state()).daily['2026-12-08'].total === total, `a day worth ${shown} shows that total`);
    if (!k) T.ok(await page.locator('.kudos').count() === 0 && !/★/.test(share) && !/Good Score|Great Score/.test(text) && await page.locator('.total.great').count() === 0, '499 points: no mark on the result and none in the share text');
    else { T.ok(await page.locator(`.kudos.k${k}`).count() === 1 && flat(await page.locator('.kudos').innerText()) === `${stars} ${name} ${say}` && await page.locator('.total.great').count() === (k === 2 ? 1 : 0), `${shown} points: the result says "${name}" with ${k === 1 ? 'one star' : 'two stars'}`);
      T.ok(share.split('\n')[0] === `Daily Vibe Trivia № 4: ${shown} pts ${stars}` && !/Good|Great/.test(share), `and the share text opens "${share.split('\n')[0]}"`);
      { const b = await page.locator('.kudos').boundingBox(), t = await page.locator('.total').boundingBox(), sq = await page.locator('.bigsq').boundingBox(); T.ok(b.y >= t.y + t.height - 2 && b.y + b.height <= sq.y + 2 && b.x >= 0 && b.x + b.width <= 390, 'the mark sits between the total and the squares, inside the screen'); } }
    await T.shot('k-' + total);
    await page.locator('#home').click(); await page.waitForTimeout(300);
    T.ok(new RegExp(`Finished with ${shown} points${k ? `: a ${k === 2 ? 'great' : 'good'} score` : ''}\\.`).test(flat(await T.text())), `the Games card reads "Finished with ${shown} points${k ? `: a ${k === 2 ? 'great' : 'good'} score` : ''}."`);
    fails += await T.done(); }
  // past days on Your Record: a star beside each total that earned one
  { const T = await open({ state: { ...base(), view: 'me', daily: { '2026-12-06': dayOf('2026-12-06', 640), '2026-12-07': dayOf('2026-12-07', 1050), '2026-12-05': undefined } }, date: at(8), full: false }), { page } = T;
    const past = (await page.locator('.rows.past li').allInnerTexts()).map(flat);
    T.ok(past.some(t => /^№3 Mon, Dec 7 .* ★★1,050$/.test(t)) && past.some(t => /^№2 Sun, Dec 6 .* ★640$/.test(t)) && await page.locator('.rows.past .kstar.k2').getAttribute('aria-label') === 'Great Score' && await page.locator('.rows.past .kstar.k1').getAttribute('aria-label') === 'Good Score', 'past days carry two stars at 1,050 and one at 640: ' + past.slice(0, 2).join(' | ')); await T.shot('k-past'); fails += await T.done(); }
  { const T = await open({ state: { ...base(), view: 'me', daily: { '2026-12-07': dayOf('2026-12-07', 300) } }, date: at(8), full: false });
    T.ok(await T.page.locator('.rows.past .kstar').count() === 0 && (await T.page.locator('.rows.past li').allInnerTexts()).map(flat).some(t => / 300$/.test(t)), 'a past day worth 300 carries no star'); fails += await T.done(); }
  // the start screen says what a good score is, before the run begins
  { const T = await open({ state: base(), date: at(8), full: false });
    T.ok(/500 points or more is a good score\. 1,000 or more is a great one\./.test(flat(await T.text())) && await T.page.locator('.rules li').count() === 3, 'the start screen names the two marks'); await T.shot('k-start'); fails += await T.done(); }
  console.log(fails ? `${fails} FAILED` : 'SCORE MARKS: ALL CHECKS PASSED'); process.exit(fails ? 1 : 0);
})();
