// The December 8 additions: a hint that stays in view, the one-time "how to play", and milestones.
const { open } = require('./lib');
const DEV = '99999999-aaaa-4bbb-8ccc-dddddddddddd';
const base = () => ({ v: 1, mute: true, calm: true, seen: { geo: [], lang: [], est: [], exp: [] }, daily: {}, free: null, view: 'daily', day: '2026-12-08' });
const res = (id, mode, score, extra = {}) => ({ id, mode, score, max: 100, hints: 0, detail: 'right', pct: score / 100, ...extra });
const DAYS = { '2026-12-06': [2, ['africa-equator', 'doubling', 'tank', 'hangul-block', 'nyc-delhi'], ['geo', 'est', 'exp', 'lang', 'geo'], 'f-eastriver'], '2026-12-07': [3, ['dover', 'mirror', 'polynesian', 'sun-volume', 'thames'], ['geo', 'exp', 'lang', 'est', 'geo'], 'f-greenland'], '2026-12-08': [4, ['fill:4:0', 'h-musa', 'bengali-script', 's-venus-hot', 'pace'], ['geo', 'hist', 'lang', 'sky', 'est'], 'f-hemoglobin'] };
const dayOf = (k, scores, more = {}) => { const [n, rounds, modes, fid] = DAYS[k]; return { n, rounds, fid, themed: false, speed: n >= 3, idx: 5, go: 1, cur: {}, results: rounds.map((id, i) => res(id, modes[i], scores[i])), done: true, fs: 'done', wager: 100, fin: { text: 'x', ok: true }, total: scores.reduce((a, b) => a + b, 0) + 100, ...more }; };
const at = d => new Date(2026, 11, d, 10, 0, 0);
let fails = 0;
(async () => {
  // ---- a hint lands where the player can see it
  { const T = await open({ state: { ...base(), view: 'free:lang', free: { mode: 'lang', id: 'polynesian', sv: {} } }, date: at(8), full: false }); const { page } = T;
    const chip = page.locator('.hint-row .chip'); await chip.scrollIntoViewIfNeeded(); await chip.click(); await page.waitForTimeout(350);
    const r = await page.evaluate(() => { const h = document.querySelector('.hints .hint'), b = h.getBoundingClientRect(), d = document.querySelector('#dock').getBoundingClientRect(); return { top: b.top, bottom: b.bottom, dock: d.top, vh: innerHeight, cls: h.className, n: document.querySelectorAll('.hints .hint').length }; });
    T.ok(r.n === 1 && r.top >= 60 && r.bottom <= Math.min(r.vh, r.dock) && /new/.test(r.cls), `the hint just taken is on screen and marked: ${JSON.stringify(r)}`);
    await T.shot('x-hint');
    await page.locator('.hint-row .chip').click(); await page.waitForTimeout(350);
    const r2 = await page.evaluate(() => { const hs = document.querySelectorAll('.hints .hint'), b = hs[1].getBoundingClientRect(); return { top: b.top, bottom: b.bottom, vh: innerHeight, first: hs[0].className, second: hs[1].className }; });
    T.ok(r2.top >= 0 && r2.bottom <= r2.vh && /new/.test(r2.second) && !/new/.test(r2.first), 'so is the second hint, and only the newest is marked');
    T.ok((await T.state()).free.sv.h === 2, 'two hints are counted');
    fails += await T.done(); }
  { // the same on a map round, where the hints sit below a tall picture
    const T = await open({ state: { ...base(), view: 'free:geo', free: { mode: 'geo', id: 'dover', sv: {} } }, date: at(8), full: false }); const { page } = T;
    const chip = page.locator('.hint-row .chip'); await chip.scrollIntoViewIfNeeded(); await chip.click(); await page.waitForTimeout(350);
    const r = await page.evaluate(() => { const h = document.querySelector('.hints .hint'), b = h.getBoundingClientRect(); return { top: b.top, bottom: b.bottom, vh: innerHeight }; });
    T.ok(r.top >= 0 && r.bottom <= r.vh, `a hint on a map round is on screen: ${JSON.stringify(r)}`);
    fails += await T.done(); }

  // ---- how to play: once, after the name
  { const T = await open({ state: base(), anon: true, date: at(8) }); const { page } = T;
    T.ok(/Welcome To Daily Vibe/.test(await T.text()), 'a new visitor starts at the name');
    await page.locator('#player-name').fill('Mira'); await T.dock();
    let s = await T.state(), t = await T.text();
    T.ok(/How To Play/.test(t) && /Five rounds/.test(t) && /speed bonus of up to 50/.test(t) && /wager/.test(t) && /squares/.test(t) && /nothing is lost/.test(t), 'then how to play: rounds, speed, the wager, the squares, no penalty for a missed day');
    T.ok(await page.locator('.notes li').count() === 4 && await page.locator('.legend li').count() === 4 && await page.locator('.legend .sq i').count() === 4, 'four steps and a four-line key to the squares');
    const words = t.split(/\s+/).filter(w => /[a-z0-9]/i.test(w)).length; T.ok(words < 150, `short enough to read in well under a minute: ${words} words on the screen`);
    T.ok(s.name === 'Mira' && s.how === 0 && Object.keys(s.daily).length === 0 && /Start today’s trivia/.test(await page.locator('#dock').innerText()), 'no run has started behind it');
    await T.shot('x-how'); await T.dock(); s = await T.state();
    T.ok(s.how === 1 && /Today’s Trivia/.test(await T.text()), 'one tap and the run begins');
    await T.reload(); T.ok(!/How To Play/.test(await T.text()), 'it does not come back');
    await page.locator('.tabs button', { hasText: 'Leaderboard' }).click(); await page.waitForTimeout(300); await page.locator('.seg button', { hasText: 'Personal' }).click(); await page.waitForTimeout(300);
    await page.locator('.toggles .btn', { hasText: 'How to play' }).click(); await page.waitForTimeout(300);
    T.ok(/How To Play/.test(await T.text()) && /^Back$/.test((await page.locator('#dock').innerText()).trim()), 'Settings, in the Personal section, can show it again');
    await T.dock(); T.ok(/Hall Of Badges/.test(await T.text()) && /Settings/.test(await T.text()), 'and it leads back to the Personal section');
    fails += await T.done(); }
  { const T = await open({ state: { ...base(), view: 'run' }, anon: true, date: at(8) }); const { page } = T;
    await page.locator('#player-name').fill('Mira'); await T.dock();
    T.ok(/Build The Longest Streak/.test(await T.text()) && /Three Levels/.test(await T.text()) && !/How To Play/.test(await T.text()) && /Start the endless trivia run/.test(await page.locator('#dock').innerText()) && !(await T.state()).run, 'a visitor headed for the endless trivia run reads that run’s own rules instead');
    await T.dock(); T.ok(!!(await T.state()).run && (await T.state()).runHow === 1 && /Endless trivia, round 1/.test(await T.text()), 'and then lands in the endless trivia run');
    await page.locator('#menu').click(); await page.waitForTimeout(300); await page.locator('.tabs button', { hasText: 'Today' }).click(); await page.waitForTimeout(300);
    T.ok(/How To Play/.test(await T.text()) && /Start today’s trivia/.test(await page.locator('#dock').innerText()), 'the daily trivia run’s how-to still greets them the first time they open it');
    fails += await T.done(); }
  { const T = await open({ state: base(), date: at(8) }); const s = await T.state();
    T.ok(s.how === 1 && !/How To Play/.test(await T.text()) && /Today’s Trivia/.test(await T.text()), 'a player who already had a name is not stopped by it');
    fails += await T.done(); }

  // ---- milestones
  { // an existing player: counts are rebuilt from what is saved, quietly
    const s0 = { ...base(), view: 'me', daily: { '2026-12-06': dayOf('2026-12-06', [100, 80, 50, 100, 60]), '2026-12-07': dayOf('2026-12-07', [100, 100, 100, 40, 20]) }, run: { n: 7, d: 7, pts: 500, streak: 2, q: 7, recent: [], cur: null, mc: { geo: 1, hist: 1, lang: 1, sky: 1, est: 1, life: 1, exp: 1 } }, best: { streak: 6 } };
    const T = await open({ state: s0, date: at(8) }); const { page } = T; const s = await T.state(), L = s.life;
    T.ok(L && L.runs === 2 && L.sm === 2 && L.sn === 2 && L.sl === '2026-12-07' && L.qs === 17 && L.fin === 2 && L.top === 490, 'counts rebuilt from saved runs: ' + JSON.stringify(L));
    T.ok(s.badges['runs:1'] === 'before' && s.badges['fin:1'] === 'before' && s.badges['chain:5'] === 'before' && !s.badges['days:3'] && !s.badges['top:600'] && !s.badges.eight, 'what was already reached is marked; nothing else is');
    T.ok(await page.locator('.toast').count() === 0, 'and no announcement is made for old achievements');
    const n = Object.keys(s.badges).length, t = await T.text(); T.ok(/Hall Of Badges/.test(t) && t.includes(`${n} of 103 earned`) && await page.locator('.mdl').count() === 29 && await page.locator('.hall .cells').count() === 3, 'the Personal section of the Leaderboard tab has the hall: eight ladders, six feats and fifteen games: ' + (t.match(/\d+ of \d+ earned/) || [''])[0]);
    const line = id => page.locator(`.mdl[data-b="${id}"] span`).innerText();
    T.ok(await line('days') === '2 / 3' && await line('runs') === '2 / 10' && await line('top') === '490 / 600', 'each ladder shows how far it is from its next step');
    T.ok(await page.locator('.mdl[data-b="runs"] .medal.m-bronze').count() === 1 && await page.locator('.mdl[data-b="days"] .medal.locked').count() === 1 && await page.locator('.mdl[data-b="eight"] .medal.locked .ray').count() === 1, 'an earned step is a struck medal, an unearned badge an empty socket, and a feat sits on a star');
    await page.locator('h2', { hasText: 'Hall Of Badges' }).evaluate(e => window.scrollTo(0, e.getBoundingClientRect().top + scrollY - 70)); await T.shot('x-miles');
    await page.locator('.mdl[data-b="runs"]').click(); await page.waitForTimeout(200);
    let sh = await page.locator('.sheet').innerText().catch(() => '');
    T.ok(/Daily Trivia Runs/.test(sh) && /Next: 10 daily trivia runs\. You are at 2\./.test(sh) && await page.locator('.sheet li').count() === 5 && await page.locator('.sheet li.off').count() === 4 && /earlier/.test(sh), 'tapping a ladder opens its steps, with what was earned and what comes next: ' + sh.replace(/\n+/g, ' | ').slice(0, 160));
    await T.shot('x-sheet'); await page.keyboard.press('Escape');
    T.ok(await page.locator('.sheetwrap').count() === 0, 'Escape closes it');
    await page.locator('.mdl[data-b="board"]').click(); await page.waitForTimeout(200); sh = await page.locator('.sheet').innerText().catch(() => '');
    T.ok(/Friends Board Joined/.test(sh) && /Join or start a friends board/.test(sh) && /Not earned yet/.test(sh), 'a feat says what it takes');
    await page.locator('.sheet .btn').click(); T.ok(await page.locator('.sheetwrap').count() === 0, 'and Close closes it');
    fails += await T.done(); }
  { // a player whose counts predate the hall of badges: the newer counts and the game ladders are filled in quietly, old dates kept
    const life = { runs: 3, top: 700, fin: 1, light: 2, qs: 40, sm: 2, sn: 1, sl: '2026-12-07', sweep: 0, allin: 0, games: { geo: 12, lang: 6, sky: 3 } };
    const T = await open({ state: { ...base(), view: 'me', life, badges: { 'runs:1': '2026-12-05', 'fin:1': '2026-12-05', 'top:600': '2026-12-06', 'light:1': '2026-12-06' } }, date: at(8) }); const { page } = T; const s = await T.state();
    T.ok(s.life.hard === 0 && s.life.nohint === 0 && s.life.bolt5 === 0 && s.badges['g-geo:5'] === 'before' && s.badges['g-lang:5'] === 'before' && !s.badges['g-geo:25'] && !s.badges['g-sky:5'] && s.badges['top:600'] === '2026-12-06', 'newer counts start from the saved runs and the game ladders are marked quietly: ' + JSON.stringify(s.badges));
    T.ok(await page.locator('.toast').count() === 0 && await page.locator('.mdl[data-b="g-geo"] .medal.m-bronze').count() === 1 && await page.locator('.mdl[data-b="g-sky"] .medal.locked').count() === 1, 'with no announcement, and the hall shows them');
    fails += await T.done(); }
  { // finishing a third day in a row, with five full squares and everything wagered
    const d4 = dayOf('2026-12-08', [100, 100, 100, 100, 100], { done: false, wager: 550, total: 1100 }); d4.results[1].bonus = 50; d4.results[1].tier = 'Lightning Solve';
    const s0 = { ...base(), daily: { '2026-12-06': dayOf('2026-12-06', [100, 80, 50, 100, 60]), '2026-12-07': dayOf('2026-12-07', [100, 100, 100, 40, 20]), '2026-12-08': d4 } };
    const T = await open({ state: s0, date: at(8) }); const { page } = T; let s = await T.state();
    T.ok(s.life.runs === 2 && s.life.light === 1 && s.life.qs === 15 && s.badges['light:1'] === 'before', 'before the last tap: two runs on record, one Lightning Solve');
    await T.dock(); s = await T.state(); const L = s.life;
    T.ok(L.runs === 3 && L.sm === 3 && L.sn === 3 && L.sl === '2026-12-08' && L.top === 1100 && L.fin === 3 && L.sweep === 1 && L.allin === 1, 'the finished run is counted: ' + JSON.stringify(L));
    T.ok(['days:3', 'top:600', 'top:800', 'top:1000', 'sweep', 'allin'].every(k => s.badges[k] === '2026-12-08') && !s.badges['days:7'] && !s.badges['top:1200'], 'milestones reached today carry today’s date');
    const toast = await page.locator('.toast.wide').innerText().catch(() => '');
    T.ok(/4 Badges Earned/.test(toast) && /3 Days In A Row, 1,000 Points In A Daily Trivia Run and more/.test(toast) && await page.locator('.toast.won .medal').count() === 1, 'one announcement covers them, with a medal: ' + toast.replace(/\n/g, ' | '));
    const e = await page.locator('.earned').innerText().catch(() => '');
    T.ok(/Badges Earned/.test(e) && await page.locator('.earned .medal').count() === 4 && /3 Days In A Row/.test(e) && /1,000 Points In A Daily Trivia/.test(e) && /Five Full Squares/.test(e) && /Full Wager Won/.test(e) && !/600 Points/.test(e), 'the result screen names them, top step of each ladder only: ' + e.replace(/\n/g, ' | '));
    await T.shot('x-earned');
    await T.reload(); s = await T.state(); T.ok(s.life.runs === 3 && s.life.qs === 15, 'reloading does not count the run twice');
    T.ok(await page.locator('.toast').count() === 0, 'or announce it twice');
    fails += await T.done();
    // four days later, with days missed: nothing reached is taken away
    const T2 = await open({ state: { ...s, view: 'me', day: '2026-12-12' }, date: at(12) }); const s2 = await T2.state(), t2 = await T2.text();
    T2.ok(s2.badges['days:3'] === '2026-12-08' && s2.life.sm === 3 && /3 \/ 7/.test(t2) && /Missing a day never takes one away/.test(t2), 'a missed day costs nothing: the streak milestone stays');
    fails += await T2.done(); }
  { // a question in a single game counts toward the totals
    const T = await open({ state: { ...base(), view: 'free:lang', free: { mode: 'lang', id: 'polynesian', sv: {} } }, date: at(8) }); const { page } = T;
    const before = (await T.state()).life; await page.locator('.opt').nth(0).click(); await T.dock(); const after = (await T.state()).life;
    T.ok(before.qs === 0 && after.qs === 1 && after.games.lang === 1, 'one question answered, one counted, under its game');
    fails += await T.done(); }
  { // the eighth game completes "Eight for eight"; a pinned city counts as geography
    const life = { runs: 0, top: 0, fin: 0, light: 0, qs: 7, sm: 0, sn: 0, sl: '', sweep: 0, allin: 0, games: { hist: 1, lang: 1, sky: 1, earth: 1, est: 1, life: 1, exp: 1, arts: 1, logic: 1, field: 1, built: 1, ideas: 1, matter: 1, world: 1 } };
    const T = await open({ state: { ...base(), view: 'run', life, badges: {}, run: { n: 7, d: 0, pts: 0, streak: 0, q: 7, recent: [], cur: { id: 'q:n4:3:40:90:150', no: 8, sv: {} } } }, date: at(8) }); const { page } = T;
    await page.locator('.opt').nth(0).click(); await T.dock(); const s = await T.state();
    T.ok(s.life.games.geo === 1 && s.badges.eight === '2026-12-08' && /Every Game Played/.test(await page.locator('.toast.wide').innerText().catch(() => '')), 'answering in the last of the games reaches “Every game”: ' + JSON.stringify(s.life.games));
    fails += await T.done(); }
  { // Add to Home Screen: Settings opens a walkthrough worded for the browser in use, here Chrome on an iPhone
    const ua = 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) CriOS/131.0.6778.73 Mobile/15E148 Safari/604.1';
    const T = await open({ state: { ...base(), view: 'me', how: 1 }, date: at(8), setup: page => page.addInitScript(u => Object.defineProperty(navigator, 'userAgent', { get: () => u }), ua) }); const { page } = T;
    await page.locator('#view .btn', { hasText: 'Add to Home Screen' }).click(); await page.waitForTimeout(250);
    const t = await T.text();
    T.ok(/In Chrome On Your iPhone/.test(t) && /at the end of the address bar/.test(t) && /Edit Actions/.test(t) && await page.locator('.steps li').count() === 3, 'the walkthrough names Chrome on iPhone and gives three steps');
    T.ok(await page.locator('.a2hs img').evaluate(i => i.complete && i.naturalWidth === 180), 'and it shows the app icon');
    await T.shot('x-a2hs'); await T.dock(); await page.waitForTimeout(200);
    T.ok((await T.state()).a2hs === 1 && !/In Chrome on your iPhone/.test(await T.text()), 'Done goes back to the games');
    fails += await T.done(); }
  { // the stats page: by game, speed, hardest misses; and the nudge to rate on the result screen
    const d3 = dayOf('2026-12-07', [100, 0, 80, 40, 100]), d4 = dayOf('2026-12-08', [100, 100, 60, 0, 30]);
    d4.results.forEach((r, i) => Object.assign(r, { tier: ['Lightning Solve', 'Sprint Solve', 'Normal Solve', 'Slowww Solve', 'Normal Solve'][i], ms: 9000 + i * 4000, read: 3000, bonus: [50, 30, 10, 0, 0][i] }));
    const T = await open({ state: { ...base(), view: 'me', how: 1, daily: { '2026-12-07': d3, '2026-12-08': d4 }, life: { runs: 2, top: 0, fin: 2, light: 1, qs: 31, sm: 0, sn: 0, sl: '', sweep: 0, allin: 0, games: {} } }, date: at(8) }); const { page } = T;
    T.ok(await page.locator('.mark svg text').textContent() === 'DV', 'the header logo is the DV monogram');
    await page.locator('#view .btn', { hasText: 'Your stats' }).click(); await page.waitForTimeout(250);
    const t = (await T.text()).replace(/\n/g, ' ');
    T.ok(/Your Stats/.test(t) && /From the 2 daily trivia runs/.test(t) && /61\s*average points a round/.test(t) && /31\s*questions answered/.test(t) && /2 of 2\s*Final Clues right/.test(t), 'the stats page totals the saved runs: ' + t.slice(0, 220));
    T.ok(await page.locator('.statrow.g-geo').count() === 1 && /3 rounds, 3 solid/.test(await page.locator('.statrow.g-geo').innerText()) && (await page.locator('.statrow.g-geo .v').innerText()) === '100', 'each game shows its rounds and its average');
    T.ok(/Slow Solve/.test(t) && !/Slowww/.test(t) && /averaged 14\.0 seconds/.test(t), 'speed tiers are counted, the old tier name is shown as Slow Solve, and the clock average leaves out reading time');
    const rows = page.locator('.rows.tap button'); T.ok(await rows.count() === 4 && /^8\s*Call The Experiment/.test(await rows.nth(0).innerText()) && /Night Sky/.test(await rows.nth(2).innerText()), 'four misses, hardest first: ' + (await rows.allInnerTexts()).join(' | ').replace(/\n/g, ' '));
    await T.shot('x-stats'); await rows.nth(0).click(); await page.waitForTimeout(250); { const rt = (await T.text()).replace(/\n/g, ' '); T.ok(/Daily Trivia № 3, round 2 of 5/.test(rt) && /half-height mirror|mirror/i.test(rt), 'a miss opens its review page: ' + rt.slice(0, 160)); }
    await page.evaluate(() => { const s = JSON.parse(localStorage.getItem('dailyvibe.v1')); s.view = 'daily'; localStorage.setItem('dailyvibe.v1', JSON.stringify(s)); }); await T.reload();
    T.ok(await page.locator('.ratenudge').count() === 1, 'the result screen asks for ratings until they are given'); await page.locator('.ratenudge').click(); await page.waitForTimeout(300);
    T.ok(await page.locator('details.rate').evaluate(e => e.open && e.getBoundingClientRect().top < innerHeight), 'and the button brings the rating card into view');
    fails += await T.done(); }
  console.log(fails ? `${fails} FAILED` : 'EXTRAS PASSED'); process.exit(fails ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
