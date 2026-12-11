// Hints are encouraged and the Final Clue is flagged as hard (December 11, 2026). At iPhone size: the start screen and the how-to say
// so; a player who sits on a question is offered the hint again; a miss with no hint taken gets one line, twice a day at most; the
// wager screen warns, shows the player's own record and starts at a quarter; the day's result counts the rounds missed cold.
const path = require('path'), { open } = require('./lib');
global.window = global; for (const f of ['dist/bank-geo.js', 'dist/plates.js', 'src/bank.js', 'src/bank-more.js']) require(path.join(__dirname, '..', f));
global.localStorage = { getItem: () => null, setItem() {} }; global.matchMedia = () => ({ matches: false }); require(path.join(__dirname, '../src/deep.js'));
require('esbuild').buildSync({ entryPoints: [path.join(__dirname, '../src/core.js')], bundle: true, format: 'cjs', platform: 'node', outfile: path.join(__dirname, '.core-hints.cjs'), logLevel: 'error' });
const CORE = require('./.core-hints.cjs'), B = window.OXBOW_BANK, ALL = Object.values(B).filter(Array.isArray).flat(), R = id => ALL.find(r => r.id === id);
const flat = t => t.replace(/\s+/g, ' ').trim(), PRICE = 'A hint costs 20 points. A miss can cost the whole round.';
const DAY = '2026-12-05', base = () => ({ v: 1, mute: true, calm: false, seen: { geo: [], lang: [], est: [], exp: [] }, daily: {}, free: null, view: 'daily', day: DAY });
const res = (id, score, hints = 0) => ({ id, mode: R(id).mode, score, max: 100, hints, detail: score ? 'right' : 'missed', pct: score / 100 });
// five written rounds that offer hints and are answered by choosing an option, and one estimate round, which offers none
const CH = ALL.filter(r => r.choices && r.correct != null && (r.hints || []).length === 2 && !r.engine && r.mode !== 'exp' && !r.views && !r.sign && !r.figure).sort((a, b) => CORE.readSecs(a) - CORE.readSecs(b)).slice(0, 6).map(r => r.id);
const EST = ALL.find(r => r.mode === 'est' && !(r.hints || []).length).id;
const freeAt = (id, more = {}) => ({ ...base(), view: 'free:' + R(id).mode, free: { mode: R(id).mode, id, sv: {} }, ...more });
const miss = async (T, id) => { const r = R(id); await T.page.locator('.opt').nth((r.correct + 1) % r.choices.length).click(); await T.dock(await T.page.locator('#dock .btn').count() - 1); await T.page.waitForTimeout(200); };
const hit = async (T, id) => { await T.page.locator('.opt').nth(R(id).correct).click(); await T.dock(await T.page.locator('#dock .btn').count() - 1); await T.page.waitForTimeout(200); };
const tipText = async T => await T.page.locator('.misstip').count() ? flat(await T.page.locator('.misstip').innerText()) : null;
let fails = 0;
(async () => {
  console.log('rounds used:', CH.join(', '), '| reading time of the first:', CORE.readSecs(R(CH[0])), 's | estimate:', EST);
  // ---- 1. a player who sits on a question is offered the hint again
  { const id = CH[0], wait = (CORE.readSecs(R(id)) + 20) * 1000, T = await open({ state: freeAt(id), full: false }), { page } = T, t0 = Date.now();
    T.ok(/^Need a hint\? 2 left −20$/.test(flat(await page.locator('.hintchip').innerText())) && await page.locator('.hintchip.due, .dockhint.due, .hinttip').count() === 0, 'at first the hint button is as before: ' + flat(await page.locator('.hintchip').innerText()));
    await page.waitForTimeout(Math.max(0, wait - 6000 - (Date.now() - t0)));
    T.ok(await page.locator('.hintchip.due, .hinttip').count() === 0, `six seconds before the mark (${wait / 1000} s) nothing has changed`);
    await page.waitForTimeout(7200);
    T.ok(await page.locator('.hintchip.due').count() === 1 && await page.locator('.dockhint.due').count() === 1 && /^Stuck\? Take a hint 2 left −20$/.test(flat(await page.locator('.hintchip').innerText())) && flat(await page.locator('.hinttip').innerText()) === PRICE, 'after the reading time and 20 seconds both hint buttons light up and one line gives the price: ' + flat(await page.locator('.hints').innerText()));
    await T.shot('h-stuck');
    await page.locator('.opt').first().click(); await page.waitForTimeout(250);
    T.ok(await page.locator('.hintchip.due').count() === 1 && await page.locator('.hinttip').count() === 1 && await page.locator('.dockhint.due').count() === 1, 'choosing an option redraws the round and the offer stays');
    await page.locator('.hintchip').click(); await page.waitForTimeout(300);
    T.ok(await page.locator('.hints .hint').count() === 1 && await page.locator('.hintchip.due, .dockhint.due, .hinttip').count() === 0 && /^Another hint 1 left −20$/.test(flat(await page.locator('.hintchip').innerText())) && (await T.state()).free.sv.h === 1, 'once a hint is taken the offer goes back to normal');
    fails += await T.done(); }
  // ---- 2. a miss with no hint taken gets one line, the first two times in a day
  for (const [n0, k, want, why] of [[undefined, DAY, 1, 'the first miss of the day'], [1, DAY, 2, 'the second'], [2, DAY, null, 'the third: no line'], [2, '2026-12-04', 1, 'a count left over from yesterday starts again']]) {
    const id = CH[1], T = await open({ state: freeAt(id, n0 === undefined ? {} : { tips: { k, n: n0 } }), full: false }); await miss(T, id);
    const t = await tipText(T), st = await T.state();
    T.ok(want ? t === 'No hint taken. When you are unsure, try one first: a hint costs 20 points, and a miss can cost the whole round.' && st.tips.k === DAY && st.tips.n === want && st.free.sv.tip === 1 : t === null && st.tips.n === 2, `${why}: ${JSON.stringify(t)} (count ${JSON.stringify(st.tips)})`);
    if (want === 1 && n0 === undefined) { await T.shot('h-misstip'); await T.reload(); const st2 = await T.state(); T.ok(await tipText(T) !== null && st2.tips.n === 1, 'a refresh on the reveal keeps the line and does not count it twice'); }
    fails += await T.done(); }
  { const id = CH[2], T = await open({ state: freeAt(id), full: false }); await T.page.locator('.hintchip').click(); await T.page.waitForTimeout(250); await miss(T, id);
    T.ok(await tipText(T) === null && (await T.state()).free.sv.r.hints === 1 && !(await T.state()).tips, 'a miss after taking a hint gets no line'); fails += await T.done(); }
  { const id = CH[2], T = await open({ state: freeAt(id), full: false }); await hit(T, id);
    T.ok(await tipText(T) === null && (await T.state()).free.sv.r.score === 100, 'a right answer gets no line'); fails += await T.done(); }
  { const T = await open({ state: freeAt(EST), full: false }), { page } = T; // an estimate offers no hints: far off scores low, and no line appears
    T.ok(await page.locator('.hintchip, .dockhint').count() === 0, 'the estimate round offers no hint');
    if (await page.locator('.entry input').count()) await page.locator('.entry input').fill('1'); else await page.$eval('input[type=range]', e => { e.value = e.min; e.dispatchEvent(new Event('input', { bubbles: true })); }); await page.waitForTimeout(150); await T.dock(await page.locator('#dock .btn').count() - 1); if (/Second look/.test(await page.locator('#dock').innerText())) await T.dock(await page.locator('#dock .btn').count() - 1);
    const st = await T.state(); T.ok(!!st.free.sv.r && await tipText(T) === null, 'a low score on a round with no hints to offer gets no line: ' + (st.free.sv.r && st.free.sv.r.score)); fails += await T.done(); }
  // ---- 3. the daily: start screen, wager screen, result
  const P1 = CORE.dailyPlan(1), day = (more = {}) => ({ n: 1, rounds: CH.slice(0, 5), fid: P1.final.id, themed: false, speed: false, idx: 0, cur: {}, results: [], done: false, ...more });
  { const T = await open({ state: { ...base(), daily: { [DAY]: day({ speed: true }) } }, full: false }), t = flat(await T.text());
    T.ok(/Not sure\? Take a hint\. A hint costs 20 points\. A miss can cost the whole round\. A right answer after two hints can still earn the speed bonus\./.test(t) && /The Final Clue is the hardest question of the day\. It has no hints, so wager what you can afford to lose\./.test(t) && /Speed Bonus/.test(t), 'the start screen recommends hints and warns about the Final Clue'); await T.shot('h-start'); fails += await T.done(); }
  const five = [100, 60, 0, 0, 80], played = (more = {}) => day({ idx: 5, results: CH.slice(0, 5).map((id, i) => res(id, five[i], five[i] === 60 ? 2 : 0)), ...more });
  { const T = await open({ state: { ...base(), daily: { [DAY]: played() } }, full: false }), { page } = T, t = flat(await T.text());
    T.ok(/You have 240 points/.test(t) && flat(await page.locator('.caution').innerText()) === 'The Final Clue is the hardest question of the day, and it has no hints.', 'the wager screen warns, with no record yet for a first Final Clue: ' + flat(await page.locator('.caution').innerText()));
    T.ok(parseInt(await page.locator('.readout span').innerText()) === 60 && /If you are right\s*300/.test(flat(await page.locator('.odds').innerText())) && /If you are wrong\s*180/.test(flat(await page.locator('.odds').innerText())), 'the wager starts at a quarter of the score: ' + await page.locator('.readout span').innerText());
    await T.shot('h-wager'); await page.locator('.wchips button').nth(2).click(); await page.waitForTimeout(150); T.ok(parseInt(await page.locator('.readout span').innerText()) === 120 && (await T.state()).daily[DAY].wager === 120, 'Half still sets half'); fails += await T.done(); }
  { const old = (k, n, ok) => ({ [k]: { ...played({ n, done: true, fs: 'done', fin: { text: 'x', ok }, wager: 50, total: ok ? 290 : 190 }) } });
    const T = await open({ state: { ...base(), daily: { ...old('2026-12-02', -2, true), ...old('2026-12-03', -1, false), ...old('2026-12-04', 0, false), [DAY]: played() } }, full: false });
    T.ok(flat(await T.page.locator('.caution').innerText()) === 'The Final Clue is the hardest question of the day, and it has no hints. So far you have answered 1 of 3 Final Clues right.', 'a returning player sees their own record: ' + flat(await T.page.locator('.caution').innerText())); fails += await T.done(); }
  { const fin = more => played({ done: true, fs: 'done', fin: { text: 'x', ok: false }, wager: 60, total: 180, ...more });
    let T = await open({ state: { ...base(), daily: { [DAY]: fin() } }, full: false });
    T.ok(await T.page.locator('.coldtip').count() === 1 && flat(await T.page.locator('.coldtip').innerText()) === '2 rounds today scored under 40 with no hint taken. ' + PRICE, 'the result counts the rounds missed with no hint taken: ' + (await T.page.locator('.coldtip').count() ? flat(await T.page.locator('.coldtip').innerText()) : 'none')); await T.shot('h-result'); fails += await T.done();
    const hinted = played().results.map(r => r.score ? r : { ...r, hints: 1 });
    T = await open({ state: { ...base(), daily: { [DAY]: fin({ results: hinted }) } }, full: false }); T.ok(await T.page.locator('.coldtip').count() === 0, 'no such line when hints were taken on the missed rounds'); fails += await T.done();
    const one = played().results.map((r, i) => i === 2 ? { ...r, score: 100 } : r);
    T = await open({ state: { ...base(), daily: { [DAY]: fin({ results: one }) } }, full: false }); T.ok(await T.page.locator('.coldtip').count() === 0, 'nor for a single missed round'); fails += await T.done(); }
  // ---- 4. the how-to and the endless run's first screen
  { const T = await open({ state: { ...base(), how: 0, name: 'Tester', dev: '99999999-aaaa-4bbb-8ccc-dddddddddddd' }, full: false }), t = flat(await T.text());
    T.ok(/How To Play/.test(t) && /Unsure\? Take a hint: it costs 20, and a miss can cost the round\./.test(t) && /Then one Final Clue, the hardest question of the day\./.test(t), 'How To Play says both'); fails += await T.done(); }
  { const T = await open({ state: { ...base(), view: 'run', runHow: 0 }, full: false }), t = flat(await T.text());
    T.ok(/Each round is worth 100 points, and a hint costs 20\. A right answer after two hints is still a solid round, so use them\./.test(t), 'the endless trivia run’s first screen recommends hints'); fails += await T.done(); }
  console.log(fails ? `${fails} FAILED` : 'HINTS AND FINAL CLUE WARNING: ALL CHECKS PASSED'); process.exit(fails ? 1 : 0);
})();
