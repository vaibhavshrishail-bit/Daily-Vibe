// The daily speed bonus at iPhone size, on Daily Trivia № 4: start gate, the clock, each tier, the solid-answer rule, pausing, totals and sharing.
const path = require('path'), { open } = require('./lib');
global.window = global; require(path.join(__dirname, '../dist/bank-geo.js')); require(path.join(__dirname, '../dist/plates.js')); require(path.join(__dirname, '../src/bank.js')); require(path.join(__dirname, '../src/bank-more.js'));
const GEO = Object.values(global).find(v => Array.isArray(v) && v[0] && v[0].kind && v[0].views), ALL = [...GEO, ...Object.values(window.OXBOW_BANK).filter(Array.isArray).flat()], R = id => ALL.find(r => r.id === id);
global.localStorage = { getItem: () => null, setItem() {} }; global.matchMedia = () => ({ matches: false }); require(path.join(__dirname, '../src/deep.js'));
require('esbuild').buildSync({ entryPoints: [path.join(__dirname, '../src/core.js')], bundle: true, format: 'cjs', platform: 'node', outfile: path.join(__dirname, '.core-speed.cjs'), logLevel: 'error' });
const CORE = require('./.core-speed.cjs'), read = id => CORE.readSecs(R(id)) * 1000;
const TODAY4 = CORE.dailyPlan(4); // this test is about the clock, so it plays a fixed run: an image pin, the day's three written choice or estimate rounds, then a computed one
const PLAN = ['ganges-delta', ...TODAY4.rounds.filter(id => !id.startsWith('fill')).slice(0, 3), 'fill:4:4'];
const right = async (T, id) => { const r = R(id), page = T.page; if (r.choices) await page.locator('.opt').nth(r.correct).click(); else if (await page.locator('.entry input').count()) await page.locator('.entry input').fill(String(Math.round(r.answer() * 10) / 10)); else await page.$eval('input[type=range]', (e, x) => { e.value = Math.round(x / +e.step) * +e.step; e.dispatchEvent(new Event('input', { bubbles: true })); }, r.answer()); await T.dock(await page.locator('#dock .btn').count() - 1); if (/Second look/.test(await T.text())) await T.dock(0); };
const DAY = '2026-12-08', seed = { v: 1, mute: false, calm: false, seen: { geo: [], lang: [], est: [], exp: [] }, daily: { [DAY]: { n: 4, rounds: PLAN, fid: TODAY4.final.id, themed: false, speed: true, idx: 0, cur: {}, results: [], done: false } }, free: null, view: 'daily', day: DAY };
const tierOf = (ms0, id) => { const ms = Math.max(0, ms0 - (id ? read(id) : 0)); return tier0(ms); };
const tier0 = ms => ms <= 3000 ? ['Lightning Solve', 50] : ms <= 10000 ? ['Sprint Solve', 30] : ms <= 30000 ? ['Normal Solve', 10] : ['Slow Solve', 0];
(async () => {
  const T = await open({ state: seed, date: new Date(2026, 11, 8, 10, 0, 0) }); const { page } = T;
  const D = async () => (await T.state()).daily[DAY];
  // start gate: nothing is timed until the player starts
  T.ok(/Today’s Trivia/.test(await T.text()) && /Speed Bonus/.test(await T.text()) && /\+50\s*Lightning Solve\s*within 3 seconds/.test((await T.text()).replace(/\n/g, ' ')) && /Slow Solve/.test(await T.text()) && /60 points or more/.test(await T.text()) && /reading time: a quarter of a second for every word/.test(await T.text()), 'the start screen states the bonus, the reading time and the condition');
  await T.shot('s-start'); await page.waitForTimeout(1500);
  let d = await D(); T.ok(d.n === 4 && d.speed === true && !d.go && !d.cur.t && await page.locator('.clock').count() === 0, 'the clock does not run before the start');
  T.ok(JSON.stringify(d.rounds) === JSON.stringify(PLAN) && PLAN[0] === 'ganges-delta' && PLAN[4] === 'fill:4:4' && PLAN.slice(1, 4).every(id => R(id) && (R(id).choices || R(id).answer)), 'Daily Trivia № 4 is the expected run: ' + d.rounds.join(', '));
  await T.dock(); await page.waitForTimeout(300);
  // round 1, a map tap: answered at once and on target
  T.ok(await page.locator('#dock .clock').count() === 1 && /^\d+ s\s*to read$/.test((await page.locator('.clock').innerText()).replace(/\n/g, ' ')), 'the reading time counts down beside the lock button before the clock starts: ' + (await page.locator('.clock').innerText()).replace(/\n/g, ' '));
  T.ok(/Anywhere along the delta’s seaward edge\. Full marks within 180 km/.test(await page.locator('.goal').innerText()), 'the pin target is stated: ' + await page.locator('.goal').innerText());
  await T.shot('s-round1');
  { const r = R('ganges-delta'), g = r.views[0].geo, fx = (r.answer.lon - g.lw) / (g.le - g.lw), fy = (g.ln - r.answer.lat) / (g.ln - g.ls); await T.plateTap(fx, fy); await T.dock(await page.locator('#dock .btn').count() - 1); }
  d = await D(); let r1 = d.results[0]; const [t1, b1] = tierOf(r1.ms, 'ganges-delta');
  T.ok(r1.score === 100 && r1.bonus === b1 && r1.tier === t1 && b1 === 50 && r1.read === read('ganges-delta'), `round 1: ${r1.score} points in ${r1.ms} ms earns ${r1.tier} +${r1.bonus}`);
  T.ok(new RegExp(`${t1}: \\+${b1}`).test(await page.locator('.speedline').innerText()) && await page.locator('.clock').count() === 0, 'the reveal names the tier, and the clock is gone: ' + await page.locator('.speedline').innerText());
  T.ok((await page.locator('#pts').innerText()).replace(/\D/g, '') === String(100 + b1), 'the header total includes the bonus'); await T.shot('s-reveal1');
  await T.reload(); T.ok(await page.locator('.speedline').count() === 1 && (await D()).results[0].ms === r1.ms, 'refresh keeps the reveal and its time');
  await T.dock();
  // round 2, a choice: the reading time is free, and four seconds past it is a Sprint
  { const c0 = (await page.locator('.clock').innerText()).replace(/\n/g, ' '), rs = read(PLAN[1]) / 1000; T.ok(new RegExp(`^(${rs}|${rs - 1}) s to read$`).test(c0), `a new round opens on its own reading time (${rs} s here): ` + c0); }
  await page.evaluate(([k, t]) => { localStorage.setItem('dailyvibe.clock', JSON.stringify({ k: k + ':1', t })); location.reload(); }, [DAY, read(PLAN[1]) - 1500]).catch(() => {}); await page.waitForTimeout(700);
  { const c1 = (await page.locator('.clock').innerText()).replace(/\n/g, ' '); T.ok(/^[12] s to read$/.test(c1) && await page.locator('.clock[data-t="read"]').count() === 1, 'near the end of the reading time the clock has still not started: ' + c1); }
  await page.waitForTimeout(1700);
  { const c2 = (await page.locator('.clock').innerText()).replace(/\n/g, ' '); T.ok(/^0:0[01] \+50$/.test(c2) && await page.locator('.clock[data-t="read"]').count() === 0, 'when the reading time runs out the clock starts from 0:00 with the top tier on offer: ' + c2); await T.shot('s-clockstart'); }
  await page.evaluate(([k, t]) => { localStorage.setItem('dailyvibe.clock', JSON.stringify({ k: k + ':1', t })); location.reload(); }, [DAY, read(PLAN[1]) + 4000]).catch(() => {}); await page.waitForTimeout(1200);
  T.ok(/^0:0[4-6]\s\+30$/.test((await page.locator('.clock').innerText()).replace(/\n/g, ' ')), 'four seconds past the reading time the clock reads four seconds and shows the next tier: ' + (await page.locator('.clock').innerText()).replace(/\n/g, ' '));
  await right(T, PLAN[1]);
  d = await D(); T.ok(d.results[1].score === 100 && d.results[1].tier === 'Sprint Solve' && d.results[1].bonus === 30 && d.results[1].ms > read(PLAN[1]) + 3000, `round 2: Sprint Solve +30 at ${d.results[1].ms} ms, ${read(PLAN[1])} ms of it reading time`);
  T.ok(/Locked in at \d+(\.\d)? s on the clock, after \d+ s of reading time\./.test(await page.locator('.speedline').innerText()), 'the reveal gives the clock time and the reading time separately: ' + await page.locator('.speedline').innerText());
  await T.dock();
  // round 3: fast but wrong earns nothing
  { const r = R(PLAN[2]); if (r.choices) { await page.locator('.opt').nth((r.correct + 1) % r.choices.length).click(); await T.dock(await page.locator('#dock .btn').count() - 1); } else { if (await page.locator('.entry input').count()) await page.locator('.entry input').fill(String(Math.round(r.answer() * 50 + 999))); else await page.$eval('input[type=range]', e => { e.value = e.max; e.dispatchEvent(new Event('input', { bubbles: true })); }); await T.dock(await page.locator('#dock .btn').count() - 1); if (/Second look/.test(await T.text())) await T.dock(0); } }
  d = await D(); T.ok(d.results[2].score === 0 && d.results[2].bonus === 0 && d.results[2].ms < 8000, 'round 3: a quick wrong answer earns no bonus');
  T.ok(/No speed bonus/.test(await page.locator('.speedline').innerText()) && /needs a solid answer/.test(await page.locator('.speedline').innerText()), 'and the reveal says why'); await T.shot('s-reveal3');
  await T.dock();
  // round 4: the clock stops while the game is hidden or you are on another tab of it, survives a refresh, and runs out
  const clockMs = () => page.evaluate(() => JSON.parse(localStorage.getItem('dailyvibe.clock')).t);
  await page.waitForTimeout(1200); const t0 = await clockMs();
  await page.locator('#menu').click(); await page.waitForTimeout(1500); T.ok(await page.locator('.clock').count() === 0, 'no clock in the map room');
  await page.locator('#menu').click(); await page.waitForTimeout(400); const t1b = await clockMs(); T.ok(t1b - t0 < 1400, `time away from the round is not counted (${Math.round(t0)} → ${Math.round(t1b)} ms)`);
  await page.evaluate(() => Object.defineProperty(document, 'hidden', { configurable: true, get: () => true })); await page.waitForTimeout(1500);
  await page.evaluate(() => { delete document.hidden; }); await page.waitForTimeout(300); const t2 = await clockMs(); T.ok(t2 - t1b < 1400, `nor is time with the game hidden (${Math.round(t1b)} → ${Math.round(t2)} ms)`);
  await page.evaluate(([k, t]) => { localStorage.setItem('dailyvibe.clock', JSON.stringify({ k: k + ':3', t })); location.reload(); }, [DAY, read(PLAN[3]) + 31500]).then(() => {}).catch(() => {}); await page.waitForTimeout(1200); // set and reload in one step, so a tick cannot write in between
  T.ok(/^0:[3-5]\d\s*\+0$/.test((await page.locator('.clock').innerText()).replace(/\n/g, ' ')), 'a refresh does not reset the clock: ' + (await page.locator('.clock').innerText()).replace(/\n/g, ' ')); await T.shot('s-round4');
  await right(T, PLAN[3]);
  d = await D(); T.ok(d.results[3].score === 100 && d.results[3].tier === 'Slow Solve' && d.results[3].bonus === 0, `round 4: right but past 30 seconds is a ${d.results[3].tier}, +${d.results[3].bonus}`);
  T.ok(/Slow Solve: \+0/.test(await page.locator('.speedline').innerText()), 'the slow reveal says so');
  await T.dock();
  // round 5 is the day's computed question, the same for everyone: on Daily Trivia № 4 that slot belongs to Close Enough
  { const st = await T.state(), id = st.daily[DAY].rounds[4]; T.ok(id === 'fill:4:4' && /Daily Trivia № 4, round 5 of 5/.test(await T.text()) && /Close Enough/.test(await T.text()) && await page.locator('#dock .clock').count() === 1, 'round 5 is the computed round of that slot’s game, on the clock');
    await T.shot('s-round5');
    if (await page.locator('.opt').count()) { T.ok(await page.locator('.opt').count() === 4, 'it offers four options'); await page.locator('.opt').first().click(); }
    else if (await page.locator('.entry input').count()) await page.locator('.entry input').fill('100');
    else await page.$eval('input[type=range]', e => { e.value = (+e.min + +e.max) / 3; e.dispatchEvent(new Event('input', { bubbles: true })); });
    await T.dock(await page.locator('#dock .btn').count() - 1); if (/Second look/.test(await T.text())) await T.dock(0); await page.waitForTimeout(400);
    T.ok(await page.locator('.stamp').count() === 1 && await page.locator('.report').count() === 1, 'it reaches its reveal, with the report link'); }
  d = await D(); T.ok(d.results[4].tier && d.results[4].bonus === (d.results[4].score >= 60 ? tier0(Math.max(0, d.results[4].ms - d.results[4].read))[1] : 0), 'round 5 scored under the same rule');
  await page.locator('.report').click(); await page.waitForTimeout(300); T.ok(/Details copied|Could not copy/.test(await page.locator('.toast').innerText().catch(() => '')) && /github\.com\/vaibhavshrishail-bit\/Daily-Vibe\/issues\/new\?title=Question%20fill%3A4%3A4&body=/.test(await page.locator('.reportlink').getAttribute('href')), 'the report link copies the details and offers a ready-made report: ' + (await page.locator('.toast').innerText().catch(() => '')));
  await T.dock();
  // the Final Clue is not timed, and the bank it offers includes the bonuses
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
