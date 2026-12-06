// The daily speed bonus at iPhone size, on Daily № 4: start gate, the clock, each tier, the solid-answer rule, pausing, totals and sharing.
const path = require('path'), { open } = require('./lib');
global.window = global; require(path.join(__dirname, '../dist/bank-geo.js')); require(path.join(__dirname, '../src/bank.js')); require(path.join(__dirname, '../src/bank-more.js'));
const GEO = Object.values(global).find(v => Array.isArray(v) && v[0] && v[0].kind && v[0].views), ALL = [...GEO, ...Object.values(window.OXBOW_BANK).filter(Array.isArray).flat()], R = id => ALL.find(r => r.id === id);
const DAY = '2026-12-08', seed = { v: 1, mute: false, calm: false, seen: { geo: [], lang: [], est: [], exp: [] }, daily: {}, free: null, view: 'daily', day: DAY };
const tierOf = ms => ms <= 3000 ? ['Lightning solve', 50] : ms <= 10000 ? ['Sprint solve', 30] : ms <= 30000 ? ['Normal solve', 10] : ['Slowww solve', 0];
(async () => {
  const T = await open({ state: seed, date: new Date(2026, 11, 8, 10, 0, 0) }); const { page } = T;
  const D = async () => (await T.state()).daily[DAY];
  // start gate: nothing is timed until the player starts
  T.ok(/Today’s run/.test(await T.text()) && /Speed bonus/.test(await T.text()) && /\+50\s*Lightning solve\s*within 3 s/.test((await T.text()).replace(/\n/g, ' ')) && /Slowww solve/.test(await T.text()) && /60 points or more/.test(await T.text()), 'the start screen states the bonus and its condition');
  await T.shot('s-start'); await page.waitForTimeout(1500);
  let d = await D(); T.ok(d.n === 4 && d.speed === true && !d.go && !d.cur.t && await page.locator('.clock').count() === 0, 'the clock does not run before the start');
  T.ok(JSON.stringify(d.rounds) === JSON.stringify(['ganges-delta', 'h-first', 's-venus', 'l-cell', 'danube']), 'Daily № 4 is the expected run: ' + d.rounds.join(', '));
  await T.dock(); await page.waitForTimeout(300);
  // round 1, a map tap: answered at once and on target
  T.ok(await page.locator('#dock .clock').count() === 1 && /^0:0\d\s*\+50$/.test((await page.locator('.clock').innerText()).replace(/\n/g, ' ')), 'the clock sits beside the lock button: ' + (await page.locator('.clock').innerText()).replace(/\n/g, ' '));
  T.ok(/Anywhere along the delta’s seaward edge\. Full marks within 180 km/.test(await page.locator('.goal').innerText()), 'the pin target is stated: ' + await page.locator('.goal').innerText());
  await T.shot('s-round1');
  { const r = R('ganges-delta'), g = r.views[0].geo, fx = (r.answer.lon - g.lw) / (g.le - g.lw), fy = (g.ln - r.answer.lat) / (g.ln - g.ls); await T.plateTap(fx, fy); await T.dock(await page.locator('#dock .btn').count() - 1); }
  d = await D(); let r1 = d.results[0]; const [t1, b1] = tierOf(r1.ms);
  T.ok(r1.score === 100 && r1.bonus === b1 && r1.tier === t1 && b1 >= 30, `round 1: ${r1.score} points in ${r1.ms} ms earns ${r1.tier} +${r1.bonus}`);
  T.ok(new RegExp(`${t1}: \\+${b1}`).test(await page.locator('.speedline').innerText()) && await page.locator('.clock').count() === 0, 'the reveal names the tier, and the clock is gone: ' + await page.locator('.speedline').innerText());
  T.ok((await page.locator('#pts').innerText()).replace(/\D/g, '') === String(100 + b1), 'the header total includes the bonus'); await T.shot('s-reveal1');
  await T.reload(); T.ok(await page.locator('.speedline').count() === 1 && (await D()).results[0].ms === r1.ms, 'refresh keeps the reveal and its time');
  await T.dock();
  // round 2, a choice: right, after a few seconds
  await page.waitForTimeout(3600); T.ok(/\+30/.test(await page.locator('.clock').innerText()), 'after three seconds the clock shows the next tier: ' + (await page.locator('.clock').innerText()).replace(/\n/g, ' '));
  await page.locator('.opt').nth(R('h-first').correct).click(); await T.dock(await page.locator('#dock .btn').count() - 1);
  d = await D(); T.ok(d.results[1].score === 100 && d.results[1].tier === 'Sprint solve' && d.results[1].bonus === 30 && d.results[1].ms > 3000 && d.results[1].ms <= 10000, `round 2: Sprint solve +30 at ${d.results[1].ms} ms`);
  await T.dock();
  // round 3: fast but wrong earns nothing
  await page.locator('.opt').nth((R('s-venus').correct + 1) % R('s-venus').choices.length).click(); await T.dock(await page.locator('#dock .btn').count() - 1);
  d = await D(); T.ok(d.results[2].score === 0 && d.results[2].bonus === 0 && d.results[2].ms < 10000, 'round 3: a quick wrong answer earns no bonus');
  T.ok(/No speed bonus/.test(await page.locator('.speedline').innerText()) && /needs a solid answer/.test(await page.locator('.speedline').innerText()), 'and the reveal says why'); await T.shot('s-reveal3');
  await T.dock();
  // round 4: the clock stops while the game is hidden or you are on another tab of it, survives a refresh, and runs out
  const clockMs = () => page.evaluate(() => JSON.parse(localStorage.getItem('dailyvibe.clock')).t);
  await page.waitForTimeout(1200); const t0 = await clockMs();
  await page.locator('#menu').click(); await page.waitForTimeout(1500); T.ok(await page.locator('.clock').count() === 0, 'no clock in the map room');
  await page.locator('#menu').click(); await page.waitForTimeout(400); const t1b = await clockMs(); T.ok(t1b - t0 < 1400, `time away from the round is not counted (${Math.round(t0)} → ${Math.round(t1b)} ms)`);
  await page.evaluate(() => Object.defineProperty(document, 'hidden', { configurable: true, get: () => true })); await page.waitForTimeout(1500);
  await page.evaluate(() => { delete document.hidden; }); await page.waitForTimeout(300); const t2 = await clockMs(); T.ok(t2 - t1b < 1400, `nor is time with the game hidden (${Math.round(t1b)} → ${Math.round(t2)} ms)`);
  await page.evaluate(k => { localStorage.setItem('dailyvibe.clock', JSON.stringify({ k: k + ':3', t: 31500 })); location.reload(); }, DAY).catch(() => {}); await page.waitForTimeout(1200); // set and reload in one step, so a tick cannot write in between
  T.ok(/^0:3\d\s*\+0$/.test((await page.locator('.clock').innerText()).replace(/\n/g, ' ')), 'a refresh does not reset the clock: ' + (await page.locator('.clock').innerText()).replace(/\n/g, ' ')); await T.shot('s-round4');
  { const r = R('l-cell'), a = r.answer(); if (await page.locator('.entry input').count()) await page.locator('.entry input').fill(String(a)); else await page.$eval('input[type=range]', (e, x) => { e.value = x; e.dispatchEvent(new Event('input', { bubbles: true })); }, a); await T.dock(await page.locator('#dock .btn').count() - 1); if (/Second look/.test(await T.text())) await T.dock(0); }
  d = await D(); T.ok(d.results[3].score === 100 && d.results[3].tier === 'Slowww solve' && d.results[3].bonus === 0, `round 4: right but past 30 seconds is a ${d.results[3].tier}, +${d.results[3].bonus}`);
  T.ok(/Slowww solve: \+0/.test(await page.locator('.speedline').innerText()), 'the slow reveal says so');
  await T.dock();
  // round 5, a globe pin: the target stays on screen while pinning
  await T.dock(0); await page.waitForTimeout(600);
  { const g = await page.locator('.goal').boundingBox(), k = await page.locator('#dock').boundingBox(); T.ok(/The river’s mouth on the coast, not its source\. Full marks within 110 km\. Elsewhere on the river earns 60%/.test(await page.locator('.goal').innerText()) && g.y > 300 && g.y + g.height <= k.y + 12, 'on the globe screen the target sits just above the buttons: ' + await page.locator('.goal').innerText()); }
  T.ok(await page.locator('#dock .clock').count() === 1, 'the clock shows on the globe screen too'); await T.shot('s-globe');
  { const b = await page.locator('.globe canvas').boundingBox(); await page.touchscreen.tap(b.x + b.width * 0.5, b.y + b.height * 0.4); await page.waitForTimeout(900); await T.dock(await page.locator('#dock .btn').count() - 1); await page.waitForTimeout(700); }
  d = await D(); T.ok(d.results[4].tier && d.results[4].bonus === (d.results[4].score >= 60 ? tierOf(d.results[4].ms)[1] : 0), 'round 5 scored under the same rule');
  await T.dock();
  // the final clue is not timed, and the bank it offers includes the bonuses
  const bank = d.results.reduce((a, r) => a + r.score + (r.bonus || 0), 0);
  T.ok(new RegExp(`You have ${bank.toLocaleString('en-US')} points`).test(await T.text()) && await page.locator('.clock').count() === 0, `the wager offers the bonus-inclusive total (${bank}) and has no clock`);
  await T.dock(); await page.locator('#final-answer').fill('zzz'); await T.dock(); await T.dock();
  d = await D(); const speed = d.results.reduce((a, r) => a + (r.bonus || 0), 0);
  T.ok(d.done && d.total === Math.max(0, bank - d.wager) && /of a possible 1,500/.test(await T.text()), `finished on ${d.total}, out of 1,500`);
  const share = await page.locator('#share-text').inputValue(); console.log('--- share text ---\n' + share + '\n------------------');
  T.ok(new RegExp(`speed bonus \\+${speed}`).test(share) && share.split('\n').length <= 4, 'the share text counts the speed bonus');
  T.ok(new RegExp(`sprint solve \\+30`).test(await T.text()), 'the result list shows each bonus'); await T.shot('s-summary');
  const f = await T.done(); console.log(f ? `${f} FAILED` : 'SPEED BONUS: ALL CHECKS PASSED'); process.exit(f ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
