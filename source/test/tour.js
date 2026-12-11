// A picture tour for design review: the main screens, light and dark, tiled onto contact sheets in test/. Not a pass/fail test.
const { open } = require('./lib'); const sharp = require('sharp'), path = require('path');
const dark = process.argv.includes('dark'), tag = dark ? 'd' : 'l';
const base = { v: 1, mute: true, calm: true, seen: { geo: [], lang: [], est: [], exp: [] }, daily: {}, free: null, view: 'daily', day: '2026-12-08' };
(async () => {
  const shots = [];
  const snap = async (T, name) => { await T.page.waitForTimeout(350); const f = path.join(__dirname, 'shots', `tour-${tag}-${name}.png`); await T.page.screenshot({ path: f, fullPage: false }); shots.push(f); };
  // a new visitor: the name screen, then the start screen
  let T = await open({ state: base, anon: true, dark, date: new Date(2026, 11, 8, 10, 0, 0) }); await snap(T, '1name');
  await T.page.fill('#player-name', 'Vaibhav'); await T.dock(); await snap(T, '2how');
  await T.dock(); await snap(T, '2start');
  await T.dock(); await T.page.waitForTimeout(600); await snap(T, '3round1');
  await T.page.locator('.tabs button', { hasText: 'Games' }).click().catch(() => {}); await T.browser.close();
  // games tab with some history, the endless trivia run, an estimate, a choice round and its reveal
  const life = { runs: 12, top: 1040, fin: 7, light: 3, qs: 131, sm: 9, sn: 4, sl: '2026-12-07', sweep: 0, allin: 1, games: { geo: 30, hist: 14, lang: 15, sky: 14, est: 16, life: 14, exp: 14, arts: 14 } };
  const badges = Object.fromEntries(['days:3', 'days:7', 'runs:1', 'runs:10', 'top:600', 'top:800', 'top:1000', 'fin:1', 'fin:5', 'light:1', 'chain:5', 'chain:10', 'qs:50', 'allin', 'eight'].map(k => [k, 'before']));
  T = await open({ state: { ...base, view: 'home', life, badges, best: { streak: 12 } }, dark, date: new Date(2026, 11, 8, 10, 0, 0) }); await snap(T, '4games'); await T.page.evaluate(() => window.scrollTo(0, 620)); await snap(T, '5games2');
  await T.page.locator('.tabs button', { hasText: 'Leaderboard' }).click(); await T.page.waitForTimeout(300); await T.page.locator('.seg button', { hasText: 'Personal' }).click(); await T.page.waitForTimeout(300);
  await T.page.locator('h2', { hasText: 'Hall Of Badges' }).evaluate(e => window.scrollTo(0, e.getBoundingClientRect().top + scrollY - 70)); await snap(T, '5miles'); await T.page.evaluate(() => window.scrollBy(0, 560)); await snap(T, '5miles2');
  await T.page.evaluate(() => window.scrollTo(0, 0));
  const play = async (id, name) => { await T.page.evaluate(i => { const s = JSON.parse(localStorage.getItem('dailyvibe.v1')); s.view = 'run'; s.run = { n: 3, d: 3, pts: 240, streak: 3, q: 3, recent: [], cur: { id: i, no: 4, sv: {} } }; localStorage.setItem('dailyvibe.v1', JSON.stringify(s)); }, id); await T.reload(); await snap(T, name); };
  await play('q:n4:3:40:90:150', '6choice'); await T.page.locator('.opt').nth(1).click(); await snap(T, '7picked'); await T.dock(); await snap(T, '8reveal');
  await T.browser.close();
  T = await open({ state: { ...base, view: 'run', run: { n: 3, d: 3, pts: 240, streak: 3, q: 3, recent: [], cur: { id: 'q:math:convert:77', no: 4, sv: {} } } }, dark, date: new Date(2026, 11, 8, 10, 0, 0) }); await snap(T, '9est');
  const inp = T.page.locator('.entry input'); if (await inp.count()) { await inp.fill('12'); await snap(T, '9est2'); }
  await T.browser.close();
  T = await open({ state: { ...base, view: 'board' }, dark, date: new Date(2026, 11, 8, 10, 0, 0) }); await snap(T, 'Aboard'); await T.browser.close();
  // a finished daily: the result and the share sheet
  T = await open({ state: base, dark, date: new Date(2026, 11, 5, 10, 0, 0), wait: 600 });
  await T.page.evaluate(() => { const s = JSON.parse(localStorage.getItem('dailyvibe.v1')); s.day = '2026-12-05'; s.view = 'daily'; s.daily['2026-12-05'] = { n: 1, rounds: ['nile-fan', 'tokyo-metro', 'free-throws', 'hoop', 'wakhan'], fid: 'f-kailash', idx: 5, go: 1, done: true, total: 721, wager: 150, fs: 'done', fin: { ok: true }, results: [{ id: 'nile-fan', mode: 'geo', score: 100, detail: '12 km off', hints: 0 }, { id: 'tokyo-metro', mode: 'lang', score: 60, detail: 'right, 2 hints', hints: 2 }, { id: 'free-throws', mode: 'est', score: 71, detail: '6.1 points off', hints: 0 }, { id: 'hoop', mode: 'exp', score: 0, detail: 'missed', hints: 0 }, { id: 'wakhan', mode: 'geo', score: 90, detail: '40 km off', hints: 0 }] }; localStorage.setItem('dailyvibe.v1', JSON.stringify(s)); });
  await T.reload(); await snap(T, 'Bsummary'); await T.page.evaluate(() => window.scrollTo(0, 500)); await snap(T, 'Csummary2');
  const sh = T.page.locator('.rate'); if (await sh.count()) { await sh.first().evaluate(e => window.scrollTo(0, e.getBoundingClientRect().top + scrollY - 80)); await snap(T, 'Drate'); }
  { const more = T.page.locator('details.more'); if (await more.count()) { await more.first().evaluate(e => { e.open = true; }); const b = T.page.locator('details.more .btn', { hasText: 'Picture' }); if (await b.count()) { await b.first().click(); await T.page.waitForTimeout(900); await snap(T, 'Dshare'); } } }
  await T.browser.close();
  // contact sheet
  const W = 312, H = 531, per = 6, rows = Math.ceil(shots.length / per);
  const tiles = await Promise.all(shots.map(f => sharp(f).resize(W, H, { fit: 'cover', position: 'top' }).toBuffer()));
  await sharp({ create: { width: per * (W + 8) + 8, height: rows * (H + 8) + 8, channels: 3, background: '#888' } }).composite(tiles.map((b, i) => ({ input: b, left: 8 + (i % per) * (W + 8), top: 8 + Math.floor(i / per) * (H + 8) }))).jpeg({ quality: 80 }).toFile(path.join(__dirname, `tour-${tag}.jpg`));
  console.log('sheet written:', `test/tour-${tag}.jpg`, shots.length, 'screens');
})().catch(e => { console.error(e); process.exit(1); });
