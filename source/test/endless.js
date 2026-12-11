// Plays the endless trivia run at iPhone size: computed questions only, every family, nothing repeated, refresh mid-round, streak and stats.
const { open } = require('./lib'); const path = require('path'), esbuild = require('esbuild'), ROOT = path.join(__dirname, '..');
// the same question code as the game, to read each dealt question's rating and right answer
global.window = global; global.localStorage = { getItem: () => null, setItem() {} }; global.matchMedia = () => ({ matches: false });
for (const f of ['dist/bank-geo.js', 'dist/plates.js', 'src/bank.js', 'src/bank-more.js', 'src/deep.js', 'dist/cities.js', 'dist/words.js']) require(path.join(ROOT, f));
esbuild.buildSync({ entryPoints: [path.join(ROOT, 'src/quick.js')], bundle: true, format: 'cjs', platform: 'node', outfile: path.join(ROOT, 'test/.quick.cjs'), logLevel: 'error' });
const Q = require('./.quick.cjs'), flatT = t => t.replace(/\s+/g, ' ').trim();
const seed = { v: 1, mute: false, calm: false, seen: { geo: [], lang: [], est: [], exp: [] }, daily: {}, free: null, view: 'home', day: '2026-12-05' };
(async () => {
  const T = await open({ state: { ...seed, runHow: 0 }, wait: 500 }); const { page } = T;
  T.ok(/Endless Trivia Run/.test(await T.text()) && /More than 3,900,000 computed questions/.test(await T.text()) && /none comes from the daily/.test(await T.text()), 'map room describes the endless bank: ' + (await page.locator('.today.run').innerText()).replace(/\s+/g, ' '));
  T.ok(/The goal: your longest streak\. A round of 60 points or more adds 1\. A round under 60 sets it back to 0\. The questions get harder at a streak of 5, and again at 15\./.test(flatT(await page.locator('.today.run').innerText())) && await page.locator('.today.run .ladder').count() === 0, 'the Games tab states the goal of the endless trivia run and that it gets harder');
  await T.shot('e-home-0');
  await page.locator('.today.run .btn').click(); await page.waitForTimeout(500);
  { const body = flatT(await T.text()); // the run's own first screen, once
    T.ok(/Build The Longest Streak/.test(body) && /A solid round, 60 points or more, adds 1 to your streak\./.test(body) && /A round under 60 sets the streak back to 0\./.test(body) && /Each round is worth 100 points, and a hint costs 20\./.test(body), 'the first screen gives the goal and how a streak grows and breaks');
    T.ok(/Three Levels/.test(body) && /Streak 0 to 4/.test(body) && /From a streak of 5/.test(body) && /From a streak of 15/.test(body) && await page.locator('.lvls li').count() === 3 && /Endless Trivia leaderboard/.test(body), 'and the three levels with the streak at which each begins');
    T.ok(!(await T.state()).run && /^Start the endless trivia run$/.test(flatT(await page.locator('#dock').innerText())), 'no question is dealt until the player starts'); await T.shot('e-how');
    await T.dock(); await page.waitForTimeout(500); T.ok((await T.state()).runHow === 1 && /Endless trivia, round 1\b/.test(await T.text()), 'Start leads to round 1');
    await T.reload(); T.ok(/Endless trivia, round 1\b/.test(await T.text()) && !/Build The Longest Streak/.test(await T.text()), 'the first screen does not come back'); }
  const ids = [], fam = {}, shot = {}; let refreshed = false, widened = false;
  const setRange = async v => page.$eval('input[type=range]', (e, x) => { e.value = x; e.dispatchEvent(new Event('input', { bubbles: true })); }, v);
  for (let n = 1; n <= 24; n++) {
    let st = await T.state(); const id = st.run.cur.id, t = id.split(':')[2], f = id.startsWith('q:math:') && t === 'signal' ? 'math-sky' : id.startsWith('q:math:') && ['thunder', 'fall', 'halflife'].includes(t) ? 'math-earth' : id.split(':')[1]; ids.push(id); fam[f] = (fam[f] || 0) + 1;
    T.ok(id.startsWith('q:') && st.run.cur.no === n && st.asked.length === n, `round ${n} is a computed question and is recorded as asked (${id})`);
    T.ok(new RegExp(`Endless trivia, round ${n}\\b`).test(await T.text()), 'round label ' + n);
    const lvl = Q.levelFor(st.run.streak) + 1, rate = Q.ratingOf(id), strip = k => `Streak ${k.run.streak} Level ${Q.levelFor(k.run.streak) + 1} of 3 Best ${k.best.streak}`;
    T.ok(rate === null ? Q.GAMEFAM.geo.includes(id.split(':')[1]) || ['n4', 'c4', 'a4', 'capof'].includes(id.split(':')[1]) : rate === lvl, `round ${n} is rated for Level ${lvl}, the level of a streak of ${st.run.streak} (${id}: ${rate === null ? 'geography' : rate})`);
    T.ok(await page.locator('.ladder').count() === 1 && flatT(await page.locator('.ladder').innerText()) === strip(st) && !(await page.locator('.speedline').count()), `round ${n}: the strip under the round label reads "${strip(st)}"`);
    const before = st.run.streak;
    const first = !shot[f]; shot[f] = 1;
    if (f === 'pin') {
      T.ok(/^Pin /.test(await page.locator('.prompt').innerText()) && /The center of the city\. Full marks within 80 km/.test(await page.locator('.goal').innerText()), 'pin prompt says what is scored');
      const b = await page.locator('.globe canvas').boundingBox();
      T.ok(b.y + b.height < 664 - 70, `globe sits above the dock without scrolling (${Math.round(b.y + b.height)})`);
      T.ok(await page.locator('#dock .btn').isDisabled(), 'pin must be placed before locking');
      await page.touchscreen.tap(b.x + b.width * 0.62, b.y + b.height * 0.42); await page.waitForTimeout(900);
      T.ok(!(await page.locator('#dock .btn').isDisabled()), 'tap places the pin');
      if (!refreshed) { const before = (await T.state()).run.cur; await T.reload(); const after = (await T.state()).run.cur;
        T.ok(after.id === before.id && JSON.stringify(after.sv.g) === JSON.stringify(before.sv.g) && !(await page.locator('#dock .btn').isDisabled()) && (await T.state()).asked.length === n, 'refresh keeps the pin, its round and the record'); refreshed = true; await T.shot('e-pin-0'); }
      await page.locator('.chip').click(); await page.waitForTimeout(500); T.ok(/It (is in|lies at)/.test(await T.text()), 'pin hint shown');
      if (!widened) { await page.locator('.g-ctl button').last().click(); await page.waitForTimeout(400); const w = await page.locator('.globe').boundingBox(); T.ok(w.height > 480, 'globe expands to full height ' + Math.round(w.height)); await page.locator('.g-ctl button').last().click(); await page.waitForTimeout(300); widened = true; }
      await T.dock(); await page.waitForTimeout(900);
      T.ok(/you were|exactly there/.test(await page.locator('.verdict').innerText()) && /of 80/.test(await page.locator('.stamp').innerText()), 'pin verdict and hint-capped score');
      T.ok(/Natural Earth/.test(await page.locator('.src').innerText()), 'pin source shown');
    } else if (['ns', 'near', 'area', 'n4', 'c4', 'a4', 'shape', 'cap', 'capof', 'bd'].includes(f)) {
      const q = await page.locator('.prompt').innerText(), n = await page.locator('.opt').count(), two = ['ns', 'near', 'area'].includes(f);
      const ask = { ns: /^Which city is farther (north|south)\?$/, near: /^Which is closer to .+: .+ or .+\?$/, area: /^Which country is larger in area: .+ or .+\?$/, n4: /^Which of these four cities is farthest (north|south)\?$/, c4: /^Which of these four cities is closest to .+\?$/, a4: /^Which of these four countries is the largest in area\?$/, shape: /^Which country has this outline\?$/, cap: /^What is the capital of .+\?$/, capof: /^.+ is the capital of which country\?$/, bd: /^Which of these countries shares a land border with .+\?$/ }[f];
      T.ok(n === (two ? 2 : 4) && ask.test(q), `${f} question reads cleanly with ${two ? 'two' : 'four'} options: ${q}`);
      if (f === 'shape') T.ok(await page.locator('.fig svg.shape path').count() === 1 && (await page.locator('.fig svg').boundingBox()).height > 120, 'the outline is drawn');
      if (first) await T.shot('e-' + f + '-0');
      await page.locator('.opt').first().click(); await T.dock(await page.locator('#dock .btn').count() - 1);
      const body = await T.text();
      T.ok(/Correct: |It was: /.test(body) && ({ ns: /The Latitudes/, n4: /The Latitudes/, near: /The Distances/, c4: /The Distances/, area: /The Areas/, a4: /The Areas/, shape: /The outline is drawn north-up/, cap: /is the capital of/, capof: /is the capital of/, bd: /Land neighbors of/ })[f].test(body), `${f} reveal explains the answer`);
      T.ok((['area', 'a4', 'shape', 'cap', 'capof', 'bd'].includes(f) ? /mledoze\/countries/ : /Natural Earth/).test(await page.locator('.src').innerText()) && await page.locator('.report').count() === 1, f + ' source and report link shown');
      if (first) await T.shot('e-' + f + '-1');
    } else if (f === 'km') {
      T.ok(/How far apart are they/.test(await page.locator('.prompt').innerText()) && await page.locator('input[type=range]').getAttribute('max') === '20100', 'distance question with a slider that reaches the far side of the Earth');
      await setRange(5000); if (first) await T.shot('e-km-0'); await T.dock(); if (/Second look/.test(await T.text())) await T.dock(0);
      T.ok(/degree of arc is about 111 km/.test(await T.text()), 'distance reveal explains the mental route'); if (first) await T.shot('e-km-1');
    } else {
      const kind = await page.evaluate(() => document.querySelector('.spot') ? 'spot' : document.querySelector('.srtrow') ? 'sort' : document.querySelector('.mtc') ? 'match' : document.querySelector('.orditem') ? 'order' : document.querySelector('.opt') ? 'choice' : document.querySelector('.entry input') ? 'number' : 'slider');
      if (kind === 'spot') await page.locator('.spot [data-z]').first().dispatchEvent('click'); else if (kind === 'sort') { for (const row of await page.locator('.srtrow').all()) await row.locator('.seg button').first().click(); } else if (kind === 'match') { for (let k = 0; k < 6 && await page.locator('.mtc .col >> nth=1 >> .mt:not(.done)').count(); k++) await page.locator('.mtc .col >> nth=1 >> .mt:not(.done)').first().click(); } else if (kind === 'order') { while (await page.locator('.orditem:not(.placed)').count()) await page.locator('.orditem:not(.placed)').first().click(); } else if (kind === 'choice') await page.locator('.opt').first().click(); else if (kind === 'number') await page.locator('.entry input').fill('100'); else { const mid = await page.$eval('input[type=range]', e => (+e.min + +e.max) / 2); await setRange(mid * 0.9); }
      if (first) await T.shot('e-math-0'); await T.dock(); if (/Second look/.test(await T.text())) await T.dock(0); if (first) await T.shot('e-math-1');
    }
    await page.waitForTimeout(300);
    T.ok(await page.locator('.stamp').count() === 1, `round ${n} (${id}) reaches its reveal`);
    st = await T.state(); T.ok(st.run.n === n, `completed count ${n}`);
    { const line = await page.locator('.speedline').count() === 1 ? flatT(await page.locator('.speedline').innerText()) : '', now = st.run.streak;
      T.ok(now ? new RegExp(`^Streak ${now}[:,.]`).test(line) && now === before + 1 : before ? new RegExp(`^Streak over at ${before}\\. A round under 60 points starts the count again from 0`).test(line) : /^No streak yet\. A round of 60 points or more starts one\.$/.test(line), `round ${n}: the reveal says what the round did to the streak (${before} to ${now}: "${line}")`);
      T.ok(flatT(await page.locator('.ladder').innerText()) === strip(st), `round ${n}: the strip follows (${strip(st)})`); }
    T.ok((await page.locator('#pts').innerText()).replace(/\s+/g, '') === `${st.run.streak}streak` && await page.locator('#trail').isHidden(), 'header shows the streak and not the daily trail');
    if (n === 5) { await T.reload(); T.ok(await page.locator('.stamp').count() === 1 && new RegExp(`round ${n}\\b`).test(await T.text()), 'refresh on a reveal keeps the same round number'); }
    await page.locator('#dock .btn').last().click(); await page.waitForTimeout(450);
  }
  const st = await T.state();
  T.ok(new Set(ids).size === ids.length && new Set(st.asked).size === st.asked.length && st.asked.length === 25, 'no question repeats, and each is on the record (' + st.asked.length + ')');
  const got = k => k.reduce((a, x) => a + (fam[x] || 0), 0);
  const GAME = { geo: ['pin', 'ns', 'n4', 'near', 'c4', 'area', 'a4', 'km', 'shape', 'cap', 'capof', 'bd'], est: ['math'], lang: ['exo', 'exol', 'day', 'mon', 'script', 'exom', 'csr', 'atb', 'bin'], hist: ['first', 'era4', 'gap', 'year', 'ord4', 'evs', 'evm'], sky: ['pl', 'pl4', 'plx', 'plo', 'pls', 'math-sky'], earth: ['sun', 'sun4', 'dayl', 'solar', 'mohs', 'mohs4', 'quake', 'mohso', 'mohss', 'tzd', 'math-earth'],
    life: ['codon', 'aa', 'dna', 'charg', 'abo', 'don', 'rec', 'punn', 'vent', 'card', 'mag', 'grow', 'hw'], arts: ['key', 'deg', 'degm', 'iv', 'semi', 'triad', 'beat', 'bar', 'metre', 'foot', 'hex', 'mixl', 'paper'], exp: ['exp'], built: ['bwf', 'bwo', 'bwm'], ideas: ['gdr', 'gdm', 'gdd', 'cmp', 'phf', 'pho', 'phs', 'gov'], matter: ['elc', 'elo', 'elm', 'elx'], world: ['flg', 'flw', 'brs', 'crs', 'olf', 'olo', 'olm'], logic: ['liar', 'order', 'scale', 'grid', 'digits', 'days'] };
  const perGame = Object.fromEntries(Object.keys(GAME).map(g => [g, got(GAME[g])]));
  T.ok(Object.keys(perGame).length === 14 && Object.values(perGame).every(n => n === 1 || n === 2) && Object.values(perGame).reduce((a, b) => a + b, 0) === 24 && Object.keys(fam).length >= 16, 'in 24 rounds the fourteen games are dealt strictly in turn, once or twice each: ' + JSON.stringify(perGame) + ' ' + JSON.stringify(fam));
  T.ok(Object.values(st.seen).flat().length === 0, 'no written round is used, so none is spent for the daily or the single games');
  T.ok(st.run.pts >= 0 && st.run.n === 24 && st.best.streak >= st.run.streak, 'run totals saved');
  T.ok(!st.daily['2026-12-05'] || !st.daily['2026-12-05'].results.length, 'the daily trivia run is untouched');
  await page.locator('#menu').click(); await page.waitForTimeout(400);
  T.ok(/24 rounds so far/.test(await T.text()) && /Keep going/.test(await T.text()) && /The goal: your longest streak/.test(await T.text()) && await page.locator('.today.run .ladder').count() === 1 && (await T.state()).asked.length === 25, 'the Games tab shows the run, and the questions asked are on record'); await T.shot('e-home-1');
  await page.locator('.today.run .report').click(); await page.waitForTimeout(400);
  T.ok(/Build The Longest Streak/.test(await T.text()) && /Three Levels/.test(await T.text()) && /^Back$/.test(flatT(await page.locator('#dock').innerText())), 'the Games tab can show how the run works again'); await T.dock(); await page.waitForTimeout(300);
  T.ok(/Games/.test(await T.text()) && await page.locator('.today.run').count() === 1, 'and Back returns to the Games tab');
  await page.locator('.today.run .btn').click(); await page.waitForTimeout(400);
  T.ok(/Endless trivia, round 25/.test(await T.text()), 'the run picks up where it stopped');
  console.log(ids.map((id, i) => `${String(i + 1).padStart(2)} ${id}`).join('\n'));
  // difficulty follows the streak: the same slot in the rota gives two easy options at streak 0 and four options from streak 5
  for (const [streak, kind, n] of [[0, 'ns', 2], [6, 'n4', 4], [20, 'n4', 4]]) {
    const T2 = await open({ state: { ...seed, view: 'run', run: { n: 14, d: 14, pts: 500, streak, q: 14, recent: [], mc: { geo: 1 }, cur: null }, best: { streak } }, wait: 500 });
    const id = (await T2.state()).run.cur.id; T2.ok(id.split(':')[1] === kind && await T2.page.locator('.opt').count() === n, `at a streak of ${streak} the latitude question has ${n} options (${id})`);
    if (streak === 6) await T2.shot('e-level1'); T.fails += await T2.done(); }
  // every other game climbs too: the same slot in the rota deals a Level 1, 2 or 3 kind of question as the streak grows
  const KINDS = { 15: ['hist', [['first'], ['era4', 'evs', 'ord4'], ['gap', 'year', 'evm']]], 19: ['est', [['pct', 'convert', 'speed', 'mult'], ['temp', 'frac', 'product', 'pace', 'updown', 'streak', 'double'], ['atleast', 'compound', 'bayes']]], 22: ['exp', [['ohmV', 'spring', 'press'], ['resist', 'wave', 'boyle', 'ohmR', 'lever', 'float', 'charles', 'mix'], ['light', 'brake', 'pendL', 'pendM', 'fallH', 'fallM', 'kepler']]], 27: ['built', [['bwf'], ['bwo'], ['bwm']]] };
  for (const d of Object.keys(KINDS).map(Number)) for (const [lv, streak] of [[0, 3], [1, 9], [2, 30]]) {
    const T2 = await open({ state: { ...seed, view: 'run', run: { n: d, d, pts: 500, streak, q: d, recent: [], mc: {}, cur: null }, best: { streak: 40 } }, wait: 450 });
    const id = (await T2.state()).run.cur.id, p = id.split(':'), kind = p[1] === 'math' || p[1] === 'exp' ? p[2] : p[1], [game, want] = KINDS[d];
    T2.ok(Q.quickRound(id).mode === game && want[lv].includes(kind) && Q.ratingOf(id) === lv + 1, `${game} at a streak of ${streak} deals a Level ${lv + 1} kind (${id})`);
    T2.ok(flatT(await T2.page.locator('.ladder').innerText()) === `Streak ${streak} Level ${lv + 1} of 3 Best 40`, `${game}: the strip shows Level ${lv + 1}`);
    if (d === 15) await T2.shot('e-hist-level' + (lv + 1)); T.fails += await T2.done(); }
  // what each reveal says. The answers are worked out here, so the outcome of every round is chosen, not left to chance
  { const T3 = await open({ state: { ...seed, view: 'run', run: { n: 21, d: 21, pts: 900, streak: 4, q: 21, recent: [], mc: {}, cur: null }, best: { streak: 5 } }, wait: 450 }), pg = T3.page; // slot 21 is Matter, then Experiment, Arts, Logic: all four deal questions with options
    const cur = async () => (await T3.state()).run.cur.id, pick = async right => { const r = Q.quickRound(await cur()), k = right ? r.correct : (r.correct + 1) % r.choices.length; await pg.locator('.opt').nth(k).click(); await T3.dock(await pg.locator('#dock .btn').count() - 1); await pg.waitForTimeout(350); };
    const line = async () => flatT(await pg.locator('.speedline').innerText()), strip = async () => flatT(await pg.locator('.ladder').innerText()), next = async () => { await pg.locator('#dock .btn').last().click(); await pg.waitForTimeout(450); };
    T3.ok((await cur()).startsWith('q:elc:') && await strip() === 'Streak 4 Level 1 of 3 Best 5', 'Matter at a streak of 4: a symbol to look up, Level 1: ' + await cur());
    await pick(true); T3.ok(await line() === 'Streak 5: Level 2. The questions get harder from here.' && await strip() === 'Streak 5 Level 2 of 3 Best 5' && /Level 2: harder questions/.test(await pg.locator('.toast').innerText().catch(() => '')), 'a fifth solid round in a row announces Level 2: ' + await line()); await T3.shot('e-levelup');
    await next(); T3.ok(Q.ratingOf(await cur()) === 2 && Q.quickRound(await cur()).mode === 'exp', 'the next question is a Level 2 experiment: ' + await cur());
    await pick(true); T3.ok(await line() === 'Streak 6, a new best. 9 more to Level 3.' && await strip() === 'Streak 6 Level 2 of 3 Best 6', 'passing the old best says so, with the distance to the next level: ' + await line());
    await next(); T3.ok(Q.ratingOf(await cur()) === 2 && Q.quickRound(await cur()).mode === 'arts', 'then a Level 2 question from the arts: ' + await cur());
    await pick(false); T3.ok(await line() === 'Streak over at 6. A round under 60 points starts the count again from 0, back on Level 1.' && await strip() === 'Streak 0 Level 1 of 3 Best 6' && !(await pg.locator('.speedline.won').count()), 'a missed round ends the streak and says the level drops: ' + await line()); await T3.shot('e-streak-over');
    await next(); T3.ok((await cur()).startsWith('q:days:') && Q.ratingOf(await cur()) === 1, 'the next question is back on Level 1: ' + await cur());
    await pick(false); T3.ok(await line() === 'No streak yet. A round of 60 points or more starts one.', 'a miss with no streak to lose: ' + await line());
    await next(); await T3.reload(); const st3 = await T3.state(); T3.ok(st3.run.streak === 0 && st3.best.streak === 6 && st3.run.n === 25, 'streak, best and count are saved');
    T.fails += await T3.done(); }
  const f = await T.done(); console.log(f ? `${f} FAILED` : 'ENDLESS RUN: ALL CHECKS PASSED'); process.exit(f ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
