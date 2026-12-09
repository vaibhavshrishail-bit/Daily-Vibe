// Plays the endless run at iPhone size: computed questions only, every family, nothing repeated, refresh mid-round, streak and stats.
const { open } = require('./lib');
const seed = { v: 1, mute: false, calm: false, seen: { geo: [], lang: [], est: [], exp: [] }, daily: {}, free: null, view: 'home', day: '2026-12-05' };
(async () => {
  const T = await open({ state: seed, wait: 500 }); const { page } = T;
  T.ok(/Endless run/.test(await T.text()) && /More than 3,900,000 computed questions/.test(await T.text()) && /none comes from the daily/.test(await T.text()), 'map room describes the endless bank: ' + (await page.locator('.today.run').innerText()).replace(/\s+/g, ' '));
  await T.shot('e-home-0');
  await page.locator('.today.run .btn').click(); await page.waitForTimeout(500);
  const ids = [], fam = {}, shot = {}; let refreshed = false, widened = false;
  const setRange = async v => page.$eval('input[type=range]', (e, x) => { e.value = x; e.dispatchEvent(new Event('input', { bubbles: true })); }, v);
  for (let n = 1; n <= 24; n++) {
    let st = await T.state(); const id = st.run.cur.id, t = id.split(':')[2], f = id.startsWith('q:math:') && t === 'signal' ? 'math-sky' : id.startsWith('q:math:') && ['thunder', 'fall', 'halflife'].includes(t) ? 'math-earth' : id.split(':')[1]; ids.push(id); fam[f] = (fam[f] || 0) + 1;
    T.ok(id.startsWith('q:') && st.run.cur.no === n && st.asked.length === n, `round ${n} is a computed question and is recorded as asked (${id})`);
    T.ok(new RegExp(`Endless run, round ${n}\\b`).test(await T.text()), 'round label ' + n);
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
  T.ok(!st.daily['2026-12-05'] || !st.daily['2026-12-05'].results.length, 'the daily run is untouched');
  await page.locator('#menu').click(); await page.waitForTimeout(400);
  T.ok(/24 rounds so far/.test(await T.text()) && /Keep going/.test(await T.text()) && (await T.state()).asked.length === 25, 'the Games tab shows the run, and the questions asked are on record'); await T.shot('e-home-1');
  await page.locator('.today.run .btn').click(); await page.waitForTimeout(400);
  T.ok(/Endless run, round 25/.test(await T.text()), 'the run picks up where it stopped');
  console.log(ids.map((id, i) => `${String(i + 1).padStart(2)} ${id}`).join('\n'));
  // difficulty follows the streak: the same slot in the rota gives two easy options at streak 0 and four options from streak 5
  for (const [streak, kind, n] of [[0, 'ns', 2], [6, 'n4', 4], [20, 'n4', 4]]) {
    const T2 = await open({ state: { ...seed, view: 'run', run: { n: 14, d: 14, pts: 500, streak, q: 14, recent: [], mc: { geo: 1 }, cur: null }, best: { streak } }, wait: 500 });
    const id = (await T2.state()).run.cur.id; T2.ok(id.split(':')[1] === kind && await T2.page.locator('.opt').count() === n, `at a streak of ${streak} the latitude question has ${n} options (${id})`);
    if (streak === 6) await T2.shot('e-level1'); T.fails += await T2.done(); }
  const f = await T.done(); console.log(f ? `${f} FAILED` : 'ENDLESS RUN: ALL CHECKS PASSED'); process.exit(f ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
