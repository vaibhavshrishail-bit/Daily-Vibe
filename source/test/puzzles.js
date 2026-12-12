// Daily Puzzles in a phone-sized browser: the five games played through on day 1 with the stored answers, then the rules (no game has a clock),
// refreshes and the result. Answers come from dist/puzzles.js and the rules from src/puz.js, the same files the game uses.
const path = require('path'), { open } = require('./lib'); const G = require('../build/puzzles.js'), P = require('../build/.puz.cjs');
global.window = global; require('../dist/puzzles.js'); const PUZ = window.OXBOW_PUZ, D1 = PUZ.days[0];
const DAY = '2026-12-11', at = new Date(2026, 11, 11, 10, 0, 0), flat = t => t.replace(/\s+/g, ' ').trim();
const base = (more = {}) => ({ v: 1, mute: true, calm: true, seen: { geo: [], lang: [], est: [], exp: [] }, daily: {}, free: null, view: 'home', day: DAY, how: 1, ...more });
const run = (idx, res, cur = {}) => ({ [DAY]: { n: 1, idx, go: 1, cur, res, done: false } });
const R = (g, score, note = 'x') => ({ g, score, note });
let fails = 0;
// ---- helpers that play each game
const cellXY = async (page, sel, n, c) => { const b = await page.locator(sel).boundingBox(); return [b.x + (c % n + 0.5) * b.width / n, b.y + (Math.floor(c / n) + 0.5) * b.height / n]; };
async function drawPath(page, pz, cells) { const [x0, y0] = await cellXY(page, '.ol', pz.n, cells[0]); await page.mouse.move(x0, y0); await page.mouse.down(); for (const c of cells.slice(1)) { const [x, y] = await cellXY(page, '.ol', pz.n, c); await page.mouse.move(x, y, { steps: 2 }); } await page.mouse.up(); await page.waitForTimeout(120); }
async function spell(page, w) { for (const ch of w) await page.locator('.rack .tile:not(.used)', { hasText: new RegExp('^' + ch.toUpperCase()) }).first().click(); await page.waitForTimeout(100); }
async function doSteps(page, steps) { for (const [a, op, b] of steps) { if (!(await page.locator('.ntile.sel', { hasText: new RegExp(`^${a}$`) }).count())) await page.locator('.ntile', { hasText: new RegExp(`^${a}$`) }).first().click(); await page.locator('.nop', { hasText: op }).click(); const second = page.locator('.ntile:not(.sel)', { hasText: new RegExp(`^${b}$`) }).first(); await second.click(); await page.waitForTimeout(60); } }
function levelCut(pts) { let lo = 0, hi = 1000; for (let i = 0; i < 40; i++) { const m = (lo + hi) / 2; if (P.splitShare(pts, [0, m], [1000, m]) > 0.5) lo = m; else hi = m; } return Math.round(lo); }
async function drawCut(page, y, x1 = 60, x2 = 940) { const b = await page.locator('.sp').boundingBox(), px = v => b.x + v / 1000 * b.width, py = v => b.y + v / 1000 * b.height; await page.mouse.move(px(x1), py(y)); await page.mouse.down(); await page.mouse.move(px((x1 + x2) / 2), py(y), { steps: 3 }); await page.mouse.move(px(x2), py(y), { steps: 3 }); await page.mouse.up(); await page.waitForTimeout(120); }

(async () => {
  // ================= 1. the whole run, played with the stored answers
  { const T = await open({ state: base(), date: at, full: false }), { page } = T, st = async () => (await T.state()).puz[DAY];
    T.ok(/Daily Puzzles № 1/.test(await T.text()) && /Five games, the same for everyone today/.test(await T.text()) && await page.locator('.today.puz .btn').innerText() === 'Start today’s puzzles', 'the Games tab offers Daily Puzzles № 1'); await T.shot('p-home');
    await page.locator('.today.puz .btn').click(); await page.waitForTimeout(400);
    { const t = flat(await T.text()); T.ok(/Today’s Puzzles/.test(t) && ['One Line', 'Seven Tiles', 'Number Target', 'Card Square', 'Split It'].every((g, i) => t.indexOf(g) > 0 && (i === 0 || t.indexOf(g) > t.indexOf(['One Line', 'Seven Tiles', 'Number Target', 'Card Square', 'Split It'][i - 1]))) && /Each is worth 100 points/.test(t) && /No game has a clock, so take the time you want/.test(t) && !/seconds/.test(t) && await page.locator('.pgames li').count() === 5, 'the start screen lists the five games in order and says there is no clock'); await T.shot('p-start'); }
    await T.dock(); T.ok(/One Line/.test(await T.text()) && /game 1 of 5/.test(await T.text()) && await page.locator('.rules li').count() === 3 && /Solving it scores 100, and a hint costs 15\. There is no clock\./.test(flat(await T.text())) && await page.locator('#dock .btn').innerText() === 'Start' && !(await st()).cur.on, 'One Line opens on its rules: 100 for solving it, 15 off per hint, no clock'); await T.shot('p-line-rules');
    await T.dock(); T.ok(await page.locator('svg.ol .cell').count() === 36 && await page.locator('svg.ol .stop').count() === D1.line.stops.length && await page.locator('svg.ol .walls line').count() === D1.line.walls.length && /1 of 36 cells/.test(await T.text()), `the grid shows ${D1.line.stops.length} numbered stops and ${D1.line.walls.length} walls`); await T.shot('p-line-0');
    // a third of the way, then a refresh
    await drawPath(page, D1.line, D1.line.sol.slice(0, 13)); T.ok((await st()).cur.path.join() === D1.line.sol.slice(0, 13).join() && /13 of 36 cells/.test(await T.text()), 'dragging along the path covers its cells');
    await T.reload(); T.ok((await st()).cur.path.length === 13 && await page.locator('svg.ol .cell.on').count() === 13 && (await st()).cur.t === undefined && await page.locator('.ptime, .pclock, [role=timer]').count() === 0, 'a refresh keeps the line, and no time is shown or kept'); await T.shot('p-line-1');
    await drawPath(page, D1.line, D1.line.sol.slice(12)); await page.waitForTimeout(300);
    let d = await st(); T.ok(d.cur.r && d.cur.r.g === 'line' && d.cur.r.solved && d.cur.r.score === 100 && d.cur.r.note === 'Solved, no hints' && d.cur.r.secs === undefined && !/Solved in/.test(await T.text()) && /only path that works/.test(await T.text()), 'finishing the path ends the game: 100 points: ' + JSON.stringify(d.cur.r && d.cur.r.note)); await T.shot('p-line-done');
    await T.dock(); T.ok(/Seven Tiles/.test(await T.text()) && new RegExp(`Par today is ${D1.word.par} points: the best everyday word of five letters or fewer`).test(flat(await T.text())) && /There is no clock\. Every word is scored as you spell it/.test(flat(await T.text())) && await page.locator('.rules li').count() === 4, 'next comes Seven Tiles, with par stated and no clock'); await T.shot('p-word-rules');
    await page.waitForFunction(() => { const b = document.querySelector('#dock .btn'); return b && !b.disabled && b.innerText.trim() === 'Start'; }, null, { timeout: 8000 }); await T.dock();
    T.ok(await page.locator('.wrow .wsq').count() === 7 && await page.locator('.wsq.on').count() === 0 && (await page.locator('.wsq').evaluateAll(a => a.map(x => x.classList.contains('bd') ? 'd' : x.classList.contains('bt') ? 't' : x.classList.contains('bw') ? 'w' : '.').join(''))) === D1.word.bonus && flat(await page.locator('.rack').innerText()).replace(/[\d ]/g, '') === D1.word.rack.toUpperCase() && await page.locator('.ptime, .pclock, [role=timer]').count() === 0, 'the row, its three bonus squares and the seven tiles are as stored, and there is no clock'); await T.shot('p-word-0');
    await spell(page, D1.word.parw);
    T.ok(new RegExp(`^${D1.word.parw.toUpperCase()}: ${D1.word.par} points$`).test(flat(await page.locator('.wstatus').innerText())) && new RegExp(`Best so far: ${D1.word.par} \\(${D1.word.parw.toUpperCase()}\\)`).test(flat(await page.locator('.wbest').innerText())) && await page.locator('.wsq.on').count() === D1.word.parw.length, 'spelling the par word reads as par: ' + await page.locator('.wstatus').innerText()); await T.shot('p-word-1');
    await page.locator('#dock .btn', { hasText: 'Lock in' }).click(); await page.waitForTimeout(350);
    d = await st(); T.ok(d.cur.r.g === 'word' && d.cur.r.score === 100 && d.cur.r.best.w === D1.word.parw && /That is the par word/.test(await T.text()) && await page.locator('.wrow.done .wsq.on').count() === D1.word.parw.length, 'locking it in scores 100'); await T.shot('p-word-done');
    await T.dock(); await T.dock(); T.ok(await page.locator('.ntile').count() === 6 && flat(await page.locator('.ntarget').innerText()) === `Target ${D1.num.target}`, 'Number Target shows six tiles and the target'); await T.shot('p-num-0');
    await doSteps(page, D1.num.sol.slice(0, -1)); await T.shot('p-num-1'); await doSteps(page, D1.num.sol.slice(-1)); await page.waitForTimeout(350);
    d = await st(); T.ok(d.cur.r.g === 'num' && d.cur.r.score === 100 && d.cur.r.d === 0 && new RegExp(`Exactly ${D1.num.target}`).test(await T.text()) && new RegExp(`One Way To Make ${D1.num.target}`).test(await T.text()), 'reaching the target ends the game at once with 100'); await T.shot('p-num-done');
    await T.dock(); await T.dock(); T.ok(/Card 1 of 16/.test(await T.text()) && await page.locator('.cslot').count() === 16 && new RegExp(`Par ${D1.card.par}`).test(await T.text()), 'Card Square deals the first card and shows par'); await T.shot('p-card-0');
    for (let i = 0; i < 16; i++) { await page.locator(`.cslot[data-i="${i}"]`).click(); if (i === 7) await T.shot('p-card-1'); }
    const want = P.cardRead(D1.card.deal).total;
    T.ok(new RegExp(`All sixteen cards are down: ${want} points`).test(flat(await T.text())) && parseInt(await page.locator('.ctotal b').innerText()) === want, `sixteen cards placed in order total ${want}`); await T.shot('p-card-2');
    await page.locator('#dock .btn', { hasText: 'See the score' }).click(); await page.waitForTimeout(350);
    d = await st(); T.ok(d.cur.r.g === 'card' && d.cur.r.total === want && d.cur.r.score === P.cardScore(want, D1.card.par), `that scores ${P.cardScore(want, D1.card.par)} against par ${D1.card.par}`); await T.shot('p-card-done');
    await T.dock(); await T.dock(); T.ok(await page.locator('svg.sp .shape').count() === 1 && await page.locator('#dock .btn').isDisabled(), 'Split It shows the shape, and nothing can be locked before a cut is drawn'); await T.shot('p-split-0');
    await drawCut(page, levelCut(D1.split.pts)); T.ok(!(await page.locator('#dock .btn').isDisabled()), 'a line across the shape can be locked in'); await T.shot('p-split-1');
    await T.dock(); d = await st(); T.ok(d.cur.r.g === 'split' && d.cur.r.score >= 96 && Math.abs(d.cur.r.share - 0.5) < 0.006 && /% and /.test(await T.text()), 'a level cut at the halfway height scores 96 or more: ' + d.cur.r.note); await T.shot('p-split-done');
    await T.dock(); const all = await T.state(); d = all.puz[DAY];
    T.ok(d.done && d.res.length === 5 && d.total === d.res.reduce((a, r) => a + r.score, 0) && d.res.map(r => r.g).join() === 'line,word,num,card,split' && new RegExp(`${d.total} of a possible 500`).test(flat(await T.text())), `the result adds up: ${d.total} of 500`);
    T.ok(all.out.some(e => e.mode === 'puzzle' && e.day === DAY && e.score === d.total && /^[0-2]{5}$/.test(e.detail)) || all.sent[DAY + '|puzzle'] === d.total, 'the score is queued for the Daily Puzzles leaderboard with its five squares'); await T.shot('p-result');
    await T.reload(); T.ok(/of a possible 500/.test(await T.text()), 'a refresh stays on the result');
    await page.locator('.tabs button', { hasText: 'Games' }).click(); await page.waitForTimeout(300); T.ok(new RegExp(`Finished with ${d.total} of 500 points`).test(flat(await T.text())) && await page.locator('.today.puz .btn').innerText() === 'See today’s puzzle result', 'the Games tab shows the day as finished');
    fails += await T.done(); }
  const L = D1.line, sol = L.sol, W = D1.word, NU = D1.num, C = D1.card, SP = D1.split.pts;
  const WF = G.rowFacts(W.rack, W.bonus), LOW = WF.ev.filter(p => p.pts < W.par).sort((a, b) => a.pts - b.pts || (a.w < b.w ? -1 : 1))[0], VS = new Set(G.VALID);
  const game = (idx, cur, res) => ({ ...base({ view: 'puz' }), puz: run(idx, res || ['line', 'word', 'num', 'card', 'split'].slice(0, idx).map(g => R(g, 100)), { on: 1, ...cur }) });
  const st = async T => (await T.state()).puz[DAY], tap = async (page, sel, n, c) => { const [x, y] = await cellXY(page, sel, n, c); await page.mouse.click(x, y); await page.waitForTimeout(80); };
  // ================= 2. One Line: the rules of the path
  { const T = await open({ state: game(0), date: at, full: false }), { page } = T;
    const far = sol[20]; await tap(page, '.ol', 6, far); T.ok((await st(T)).cur.path.length === 1, 'tapping a far cell does nothing: the line grows one neighbour at a time');
    await drawPath(page, L, sol.slice(0, 10)); await tap(page, '.ol', 6, sol[4]); T.ok((await st(T)).cur.path.join() === sol.slice(0, 5).join(), 'tapping a cell on the line cuts back to it');
    await drawPath(page, L, [sol[4], sol[5], sol[6], sol[5]]); T.ok((await st(T)).cur.path.join() === sol.slice(0, 6).join(), 'dragging back over the last step undoes it');
    // a wall: stand on the earlier of its two cells and try to cross
    const w = L.walls.map(x => x.split('-').map(Number)).map(([p, q]) => sol.indexOf(p) < sol.indexOf(q) ? [p, q] : [q, p]).sort((x, y) => sol.indexOf(x[0]) - sol.indexOf(y[0]))[0];
    if (w) { await tap(page, '.ol', 6, sol[0]); await drawPath(page, L, sol.slice(0, sol.indexOf(w[0]) + 1)); const len = (await st(T)).cur.path.length; await tap(page, '.ol', 6, w[1]); T.ok((await st(T)).cur.path.length === len && len === sol.indexOf(w[0]) + 1, 'a wall cannot be crossed (' + w.join(' to ') + ')'); } else console.log('  note: day 1 has no wall to test');
    // a numbered stop out of turn: find a point on the true path that touches a later stop
    let early = null; for (let i = 0; i < 30 && !early; i++) for (let k = 2; k < L.stops.length; k++) { const s2 = L.stops[k]; if (sol.indexOf(s2) > i + 1 && L.stops.filter(x => sol.indexOf(x) <= i).length < k && P.lineNear(6, sol[i], s2) && !P.lineWall(L, sol[i], s2)) { early = [i, s2, k + 1]; break; } }
    if (early) { await tap(page, '.ol', 6, sol[0]); await drawPath(page, L, sol.slice(0, early[0] + 1)); await tap(page, '.ol', 6, early[1]); T.ok((await st(T)).cur.path.length === early[0] + 1, 'stop ' + early[2] + ' cannot be entered before the stops ahead of it'); } else console.log('  note: day 1 has no early stop to test');
    await tap(page, '.ol', 6, sol[0]); await drawPath(page, L, sol.slice(0, 5)); await page.locator('#dock .btn', { hasText: 'Hint' }).click(); await page.waitForTimeout(150);
    let d = await st(T); T.ok(d.cur.path.join() === sol.slice(0, 8).join() && d.cur.h === 1, 'a hint lays down the next three cells of the true path');
    await drawPath(page, L, sol.slice(7)); await page.waitForTimeout(300); d = await st(T);
    T.ok(d.cur.r.solved && d.cur.r.score === 85 && d.cur.r.hints === 1 && /1 hint taken, 15 points each/.test(await T.text()), 'solved with one hint: 85'); fails += await T.done(); }
  // a game saved by the first version, with 95 seconds on its clock: the time plays no part now
  { const T = await open({ state: game(0, { t: 95000, path: sol.slice(0, 35) }), date: at, full: false }); await T.page.waitForTimeout(600); T.ok(await T.page.locator('.ptime, .pclock, [role=timer]').count() === 0 && !/\d:\d\d/.test(await T.page.locator('#view').innerText()), 'One Line shows no time');
    await drawPath(T.page, L, sol.slice(34)); await T.page.waitForTimeout(300);
    const d = await st(T); T.ok(d.cur.r.solved && d.cur.r.score === 100 && d.cur.r.secs === undefined && /^Solved$/m.test(await T.page.locator('.verdict').innerText()), 'solved after a long time: still 100 (' + d.cur.r.note + ')'); fails += await T.done(); }
  { const T = await open({ state: game(0), date: at, full: false }); await T.page.locator('#dock .btn', { hasText: 'Give up' }).click(); await T.page.waitForTimeout(300);
    const d = await st(T); T.ok(d.cur.r.score === 0 && !d.cur.r.solved && /The path/.test(await T.text()) && await T.page.locator('svg.ol.done .cell.on').count() === 36 && /Next: Seven Tiles/.test(await T.page.locator('#dock').innerText()), 'giving up scores 0 and shows the path'); await T.shot('p-line-giveup'); fails += await T.done(); }
  // ================= 3. Seven Tiles: spelling, reading, refusing, and no clock
  { const T = await open({ state: game(1), date: at, full: false }), { page } = T, status = async () => flat(await page.locator('.wstatus').innerText()), tool = t => page.locator('.wtools .btn', { hasText: t }), lockOff = async () => await page.locator('#dock .btn', { hasText: 'Lock in' }).count() === 0 && await page.locator('#dock .btn', { hasText: 'Give up' }).count() === 1;
    await page.waitForSelector('.wrow'); T.ok(await lockOff() && /Tap tiles to spell a word/.test(await status()) && await page.locator('.wsq').count() === 7 && await page.locator('.rack .tile').count() === 7 && /2L doubles the tile/.test(await T.text()), 'a refresh into the game loads the word list and shows an empty row and seven tiles; with no word yet the button reads Give up, not Lock in');
    await page.locator('.rack .tile').nth(0).click();
    let d = await st(T); T.ok(d.cur.row.length === 1 && await page.locator('.wsq.on').count() === 1 && await page.locator('.rack .tile.used').count() === 1 && /two letters or more/.test(await status()) && await page.locator('.wstatus.no').count() === 0 && !d.cur.best, 'one tile on the row asks for more and is not marked wrong');
    await page.locator('.rack .tile').nth(0).click(); T.ok((await st(T)).cur.row.length === 0 && await page.locator('.rack .tile.used').count() === 0, 'tapping a tile that is on the row takes it back');
    const rk = [...W.rack]; let bad = null; for (let i = 0; i < 7 && !bad; i++) for (let j = 0; j < 7 && !bad; j++) for (let k = 0; k < 7 && !bad; k++) if (i !== j && j !== k && i !== k && !VS.has(rk[i] + rk[j]) && !VS.has(rk[i] + rk[k]) && !VS.has(rk[i] + rk[j] + rk[k])) bad = [i, j, k]; // no word on the way or after one tile is lifted, since any word spelled is banked
    for (const k of bad) await page.locator('.rack .tile').nth(k).click();
    d = await st(T); T.ok(d.cur.row.join() === bad.join() && /is not in the word list/.test(await status()) && await page.locator('.wstatus.no').count() === 1 && !d.cur.best && await lockOff(), 'three tiles that spell no word are refused by name: ' + await status());
    await page.locator('.wsq.on').nth(1).click(); d = await st(T); T.ok(d.cur.row.join() === [bad[0], bad[2]].join() && await page.locator('.wsq.on').count() === 2, 'tapping a tile on the row lifts it and closes the gap');
    await tool('Back').click(); T.ok((await st(T)).cur.row.length === 1, 'Back takes off the last tile');
    await tool('Clear').click(); T.ok((await st(T)).cur.row.length === 0 && await page.locator('.rack .tile.used').count() === 0, 'Clear returns every tile');
    const letters = t => t.replace(/[\d ]/g, '').split('').sort().join(''), before = flat(await page.locator('.rack').innerText()); let changed = false;
    for (let i = 0; i < 8 && !changed; i++) { await tool('Shuffle').click(); changed = flat(await page.locator('.rack').innerText()) !== before; }
    T.ok(changed && letters(flat(await page.locator('.rack').innerText())) === letters(before) && (await st(T)).cur.order.slice().sort().join() === '0,1,2,3,4,5,6', 'Shuffle rearranges the same seven tiles');
    // a modest word, then the par word, then the modest word again: each is scored as it is spelled and the best one stays
    await spell(page, LOW.w); d = await st(T);
    T.ok(d.cur.best.w === LOW.w && d.cur.best.pts === LOW.pts && LOW.pts === P.rowPts(W.bonus, LOW.w) && new RegExp(`^${LOW.w.toUpperCase()}: ${LOW.pts} points$`).test(await status()) && await page.locator('.wstatus.ok').count() === 1 && !(await lockOff()), `a real word is scored as soon as it is spelled, with nothing to press: ${await status()}`); await T.shot('p-word-low');
    await tool('Clear').click(); await spell(page, W.parw); d = await st(T); T.ok(d.cur.best.w === W.parw && d.cur.best.pts === W.par, 'a better word replaces it');
    await tool('Clear').click(); await spell(page, LOW.w); await tool('Clear').click();
    d = await st(T); T.ok(d.cur.best.pts === W.par && d.cur.row.length === 0 && new RegExp('Best so far: ' + W.par).test(flat(await page.locator('.wbest').innerText())) && !(await lockOff()), 'the best word stays banked after a weaker one and after the row is cleared');
    await T.reload(); await page.waitForSelector('.wrow'); d = await st(T); T.ok(d.cur.best.pts === W.par && d.cur.t === undefined && await page.locator('.ptime, .pclock, [role=timer]').count() === 0 && !/seconds|clock/i.test(await page.locator('#view').innerText()), 'a refresh keeps the banked word; no time is kept or shown'); fails += await T.done(); }
  // nothing ends by itself. These two states were saved by the timed version a second before its 60 seconds ran out.
  { const T = await open({ state: game(1, { t: 58800, row: [], order: [0, 1, 2, 3, 4, 5, 6], best: { pts: LOW.pts, w: LOW.w } }), date: at, full: false }), { page } = T; await page.waitForSelector('.wrow'); await page.waitForTimeout(2600);
    T.ok(await page.locator('.stamp').count() === 0 && !(await st(T)).cur.r && await page.locator('.wrow').count() === 1, 'two and a half seconds on, the game is still open: nothing times out');
    await page.locator('#dock .btn', { hasText: 'Lock in' }).click(); await page.waitForTimeout(350);
    const d = await st(T); T.ok(d.cur.r.g === 'word' && d.cur.r.score === P.wordScore(LOW.pts, W.par) && d.cur.r.score < 100 && new RegExp('Par was ' + W.par + ': ' + W.parw.toUpperCase()).test(flat(await T.text())) && await page.locator('.wrow.done .wsq.on').count() === LOW.w.length, `locking in a modest word scores its share: ${LOW.pts} against par ${W.par} = ${d.cur.r.score}`); await T.shot('p-word-under'); fails += await T.done(); }
  { const T = await open({ state: game(1, { t: 59200 }), date: at, full: false }), { page } = T; await page.waitForSelector('.wrow'); await page.waitForTimeout(2600);
    T.ok(await page.locator('.stamp').count() === 0 && await page.locator('#dock .btn').count() === 1 && await page.locator('#dock .btn').innerText() === 'Give up', 'with nothing spelled the game waits, and offers Give up');
    await page.locator('#dock .btn', { hasText: 'Give up' }).click(); await page.waitForTimeout(350);
    const d = await st(T); T.ok(d.cur.r.score === 0 && /No word made/.test(await T.text()) && await page.locator('.wrow.done .wsq.on').count() === W.parw.length && new RegExp('Shown above: ' + W.parw.toUpperCase() + ' for ' + W.par).test(flat(await T.text())), 'giving up with nothing spelled: 0, and the par word is shown on the row'); await T.shot('p-word-timeout'); fails += await T.done(); }
  // a word that beats par
  if (W.top.pts > W.par) { const T = await open({ state: game(1), date: at, full: false }), { page } = T; await page.waitForSelector('.wrow'); await spell(page, W.top.w); await page.locator('#dock .btn', { hasText: 'Lock in' }).click(); await page.waitForTimeout(350);
    const d = await st(T); T.ok(d.cur.r.score === 100 && d.cur.r.best.pts === W.top.pts && /That beats par/.test(await T.text()) && !/The highest-scoring word in the full list/.test(await T.text()), 'the highest word of all scores 100 and is told it beat par'); fails += await T.done(); }
  // saved from the board version this game replaced on its first day: a game in progress starts again, a finished one keeps its score
  { const T = await open({ state: game(1, { t: 30000, placed: [{ i: 3, ch: 'a', k: 0 }], at: 4, dir: 1, best: { pts: 12, w: 'tea', placed: [], words: ['tea'] } }), date: at, full: false }), { page } = T; await page.waitForSelector('.wrow');
    const d = await st(T); T.ok(Array.isArray(d.cur.row) && d.cur.row.length === 0 && d.cur.t === undefined && !d.cur.best && !d.cur.placed && await page.locator('#dock .btn', { hasText: 'Lock in' }).count() === 0, 'a game left half played on the old board starts again as Seven Tiles'); fails += await T.done(); }
  { const T = await open({ state: game(1, { on: 0, r: { g: 'word', score: 40, best: { pts: 12, w: 'tea', placed: [{ i: 3, ch: 't' }], words: ['tea'] }, note: 'TEA, 12 points (par 30)' } }), date: at, full: false }), { page } = T; await page.waitForFunction(() => !!document.querySelector('.stamp'), null, { timeout: 9000 });
    T.ok(/TEA: 12 points/i.test(flat(await T.text())) && /board version of the game/.test(await T.text()) && await page.locator('.wrow').count() === 0, 'a result from the old board still shows, with its score');
    await T.dock(); const d = await st(T); T.ok(d.res.length === 2 && d.res[1].score === 40 && d.idx === 2 && /Number Target/.test(await T.text()), 'and the run carries on to Number Target with that score kept'); fails += await T.done(); }
  // ================= 4. Number Target
  { const T = await open({ state: game(2), date: at, full: false }), { page } = T, small = Math.min(...NU.nums), big = Math.max(...NU.nums), toastText = async () => flat(await page.locator('.toast').innerText().catch(() => ''));
    await page.locator('.nop', { hasText: '+' }).click(); T.ok(/Tap a number first/.test(await toastText()), 'an operation needs a number first');
    await page.locator('.ntile', { hasText: new RegExp('^' + small + '$') }).first().click(); await page.locator('.nop', { hasText: '−' }).click(); await page.locator('.ntile', { hasText: new RegExp('^' + big + '$') }).first().click();
    T.ok(/must leave more than zero/.test(await toastText()) && (await st(T)).cur.steps.length === 0 && await page.locator('.ntile').count() === 6, 'a subtraction that would not stay above zero is refused');
    const odd = NU.nums.find(x => big % x !== 0 && x !== big);
    if (odd) { await page.locator('.ntile.sel').click().catch(() => {}); await page.locator('.ntile', { hasText: new RegExp('^' + big + '$') }).first().click(); await page.locator('.nop', { hasText: '÷' }).click(); await page.locator('.ntile:not(.sel)', { hasText: new RegExp('^' + odd + '$') }).first().click(); T.ok(/does not divide evenly/.test(await toastText()) && (await st(T)).cur.steps.length === 0, big + ' ÷ ' + odd + ' is refused: it does not come out even'); }
    await page.reload(); await page.waitForTimeout(500); await doSteps(page, [NU.sol[0]]);
    let d = await st(T); const v1 = P.numApply(...NU.sol[0]), tiles1 = P.numReplay(NU.nums, [NU.sol[0]]), near1 = tiles1.reduce((m, v) => Math.abs(v - NU.target) < Math.abs(m - NU.target) ? v : m);
    T.ok(d.cur.steps.length === 1 && await page.locator('.ntile').count() === 5 && await page.locator('.ntile.sel').innerText() === String(v1) && d.cur.best.v === near1, 'one step leaves five tiles with the new one in hand; the closest tile so far is ' + near1);
    await page.locator('#dock .btn', { hasText: 'Undo' }).click(); d = await st(T); T.ok(d.cur.steps.length === 0 && await page.locator('.ntile').count() === 6 && d.cur.best.v === near1, 'Undo takes the step back; the closest tile made still counts');
    await page.locator('#dock .btn', { hasText: 'Lock in' }).click(); await page.waitForTimeout(300); d = await st(T);
    T.ok(d.cur.r.score === P.numScore(Math.abs(near1 - NU.target)) && d.cur.r.d === Math.abs(near1 - NU.target) && new RegExp(near1 + ': ' + d.cur.r.d + ' away from ' + NU.target).test(flat(await T.text())), 'locking in scores the closest tile: ' + d.cur.r.note + ' = ' + d.cur.r.score); fails += await T.done(); }
  { const near = NU.target - 4, T = await open({ state: game(2, { t: 59000, steps: [NU.sol[0]], best: { v: near, d: 4 } }), date: at, full: false }), { page } = T; await page.waitForTimeout(2600);
    T.ok(await page.locator('.stamp').count() === 0 && await page.locator('.ptime, .pclock, [role=timer]').count() === 0 && await page.locator('.ntile').count() === 5, 'Number Target has no clock: a game saved a second before the old time limit is still open');
    await page.locator('#dock .btn', { hasText: 'Lock in' }).click(); await page.waitForTimeout(300);
    const d = await st(T); T.ok(d.cur.r.score === 70 && d.cur.r.d === 4, 'locking in a tile 4 away scores 70'); fails += await T.done(); }
  { const T = await open({ state: game(2, { t: 59300 }), date: at, full: false }), { page } = T; await page.waitForTimeout(2600);
    T.ok(await page.locator('.stamp').count() === 0 && await page.locator('#dock .btn', { hasText: 'Lock in' }).isDisabled() && await page.locator('.ntile').count() === 6, 'with no tile made the game waits; there is nothing to lock in yet'); fails += await T.done(); }
  // ================= 5. Card Square
  { const T = await open({ state: game(3), date: at, full: false }), { page } = T, name = c => ({ 9: '9', T: '10', J: 'J', Q: 'Q', K: 'K', A: 'A' })[c[0]];
    T.ok(await page.locator('#dock .btn', { hasText: 'Undo last card' }).isDisabled(), 'nothing to undo before the first card');
    await page.locator('.cslot[data-i="5"]').click(); let d = await st(T); T.ok(d.cur.grid[5] === C.deal[0] && /Card 2 of 16/.test(await T.text()) && await page.locator('.cslot[data-i="5"]').isDisabled(), 'the first card goes where it is tapped, and that square is then closed');
    await page.locator('#dock .btn', { hasText: 'Undo last card' }).click(); d = await st(T); T.ok(d.cur.grid.every(x => !x) && /Card 1 of 16/.test(await T.text()) && await page.locator('#dock .btn', { hasText: 'Undo last card' }).isDisabled(), 'Undo takes the last card back, once');
    for (const i of [0, 1, 2, 3]) await page.locator('.cslot[data-i="' + i + '"]').click();
    const h = P.hand4(C.deal.slice(0, 4)); T.ok(flat(await page.locator('.chand').first().innerText()) === h.name + ' ' + h.pts && parseInt(await page.locator('.ctotal b').innerText()) === h.pts, 'a filled row is scored at once: ' + h.name + ' ' + h.pts);
    await T.reload(); d = await st(T); T.ok(d.cur.grid.filter(Boolean).length === 4 && /Card 5 of 16/.test(await T.text()) && (await page.locator('.cnow .pc').first().getAttribute('aria-label')).startsWith(name(C.deal[4])), 'a refresh keeps the square and deals the same next card'); fails += await T.done(); }
  // ================= 6. Split It
  { const T = await open({ state: game(4), date: at, full: false }), { page } = T, lock = page.locator('#dock .btn');
    const b = await page.locator('.sp').boundingBox(); await page.mouse.click(b.x + b.width / 2, b.y + b.height / 2); T.ok(await lock.isDisabled(), 'a tap with no drag draws no cut');
    const xs = SP.map(p => p[0]), cx = Math.round((Math.min(...xs) * 3 + Math.max(...xs)) / 4), px = v => b.x + v / 1000 * b.width, py = v => b.y + v / 1000 * b.height;
    await page.mouse.move(px(cx), py(40)); await page.mouse.down(); await page.mouse.move(px(cx), py(500), { steps: 3 }); await page.mouse.move(px(cx), py(960), { steps: 3 }); await page.mouse.up(); await page.waitForTimeout(120);
    let d = await st(T); const share = P.splitShare(SP, d.cur.a, d.cur.b), off = Math.max(share, 1 - share) * 100 - 50;
    T.ok(!(await lock.isDisabled()) && Math.abs(d.cur.a[0] - cx) <= 2 && Math.abs(d.cur.b[0] - cx) <= 2 && off > 3, 'an upright cut a quarter of the way across is ' + off.toFixed(1) + ' points off even');
    // drag the lower grip across to the far side: the cut tilts
    await page.mouse.move(px(d.cur.b[0]), py(d.cur.b[1])); await page.mouse.down(); await page.mouse.move(px(900), py(900), { steps: 4 }); await page.mouse.up(); await page.waitForTimeout(120);
    const d2 = await st(T); T.ok(d2.cur.a.join() === d.cur.a.join() && Math.abs(d2.cur.b[0] - 900) <= 3, 'dragging one end moves that end only');
    await T.reload(); const d3 = await st(T); T.ok(d3.cur.a.join() === d2.cur.a.join() && d3.cur.b.join() === d2.cur.b.join() && await page.locator('.sp .cut').isVisible(), 'a refresh keeps the cut');
    await page.locator('#dock .btn').click(); await page.waitForTimeout(300); d = await st(T); const s2 = P.splitShare(SP, d3.cur.a, d3.cur.b), off2 = Math.max(s2, 1 - s2) * 100 - 50;
    T.ok(d.cur.r.score === P.splitScore(off2) && Math.abs(d.cur.r.share - s2) < 1e-9 && await page.locator('.sp.done .half').count() === 2 && await page.locator('.sp.done text').count() === 2, 'locked in: ' + d.cur.r.note + ' scores ' + d.cur.r.score); await T.shot('p-split-uneven'); fails += await T.done(); }
  { const T = await open({ state: game(4, { t: 29300 }), date: at, full: false }), { page } = T; await page.waitForTimeout(2600);
    T.ok(await page.locator('.stamp').count() === 0 && await page.locator('.ptime, .pclock, [role=timer]').count() === 0 && await page.locator('#dock .btn').isDisabled(), 'Split It has no clock: with no cut drawn the game waits'); fails += await T.done(); }
  { const y = levelCut(SP), T = await open({ state: game(4, { t: 29200, a: [60, y], b: [940, y] }), date: at, full: false }), { page } = T; await page.waitForTimeout(2600);
    T.ok(await page.locator('.stamp').count() === 0 && await page.locator('.sp .cut').evaluate(e => e.style.display !== 'none' && e.getAttribute('y1') != null) && !(await page.locator('#dock .btn').isDisabled()), 'a cut drawn and left alone is not locked in for you'); // a level line has no height, so it is checked by its attributes
    await page.locator('#dock .btn').click(); await page.waitForTimeout(300); const d = await st(T); T.ok(d.cur.r.score >= 96, 'locking in a level halving cut scores ' + d.cur.r.score); fails += await T.done(); }
  // every game's rules screen: no clock, and a plain Start button
  for (let idx = 0; idx < 5; idx++) { const T = await open({ state: game(idx, { on: 0 }), date: at, full: false }), { page } = T;
    await page.waitForFunction(() => { const b = document.querySelector('#dock .btn'); return b && !b.disabled && b.innerText.trim() === 'Start'; }, null, { timeout: 8000 }).catch(() => {});
    const t = flat(await T.text()); T.ok(/no clock/i.test(t) && !/seconds|half a minute|half minute/i.test(t) && await page.locator('#dock .btn').innerText() === 'Start', `game ${idx + 1}: the rules say there is no clock, and the button reads Start`); fails += await T.done(); }
  // ================= 7. Getting in, getting about
  { const T = await open({ anon: true, state: { ...base({ view: 'puz', how: 0 }) }, date: at, full: false }), { page } = T;
    T.ok(/Welcome To Daily Vibe/.test(await T.text()) && /Start today’s puzzles/.test(await page.locator('#dock').innerText()), 'a new visitor headed for the puzzles is asked for a name first');
    await page.fill('#player-name', 'Puzzler'); await T.dock(); await page.waitForTimeout(400);
    T.ok(/Today’s Puzzles/.test(await T.text()) && !/How To Play/.test(await T.text()), 'then lands on the puzzles’ own start screen, not the trivia how-to'); fails += await T.done(); }
  { const T = await open({ state: game(1, { on: 0 }, [R('line', 100)]), date: at, full: false }), { page } = T;
    T.ok(await page.locator('#trail .pip').count() === 5 && await page.locator('#trail .pip.s2').count() === 1 && /100/.test(await page.locator('#pts').innerText()), 'the header shows five pips, one filled, and the points so far');
    await page.locator('#menu').click(); await page.waitForTimeout(300);
    T.ok(/In progress: game 2 of 5, 100 points so far/.test(flat(await T.text())) && await page.locator('.today.puz .btn').innerText() === 'Pick up where you left off', 'the Games tab shows the run in progress');
    await page.locator('.today.puz .btn').click(); await page.waitForTimeout(300); T.ok(/Seven Tiles/.test(await T.text()) && /game 2 of 5/.test(await T.text()), 'and picks it up at the same game'); fails += await T.done(); }
  { const T = await open({ state: base({ day: '2026-12-05' }), full: false }); // December 5: before the first puzzle day
    T.ok(/Daily Puzzles/.test(await T.text()) && /No puzzles are set for today yet/.test(await T.text()) && await T.page.locator('.today.puz .btn').count() === 0, 'a date with no puzzles says so and offers no button'); fails += await T.done(); }
  { const fin = { n: 1, idx: 5, go: 1, cur: {}, res: [R('line', 100, 'Solved, no hints'), R('word', 60, 'TEA, 19 points (par 32)'), R('num', 25, '590, 24 away from 614'), R('card', 100, '120 points (par 96)'), R('split', 87, '52.0% and 48.0%')], done: true, total: 372 };
    const T = await open({ state: { ...base({ view: 'puz' }), puz: { [DAY]: fin } }, date: at, full: false }), { page } = T;
    await page.evaluate(() => { window.__shared = null; navigator.share = d => { window.__shared = d; return Promise.resolve(); }; });
    await page.locator('#dock .btn', { hasText: 'Share result' }).click(); const sh = await page.evaluate(() => window.__shared);
    T.ok(sh && sh.text.split('\n')[0] === 'Daily Vibe Puzzles № 1: 372 of 500' && sh.text.split('\n')[1] === '■ ◧ □ ■ ■' && !/TEA|590|614/.test(sh.text), 'the share text carries the total and five squares, and no answers: ' + JSON.stringify(sh && sh.text));
    T.ok(await page.locator('.bigsq .sq i').count() === 5 && await page.locator('.bigsq .sq i.b2').count() === 3 && await page.locator('.rows li').count() === 5, 'the result shows five squares and the five games');
    await page.locator('#dock .btn', { hasText: 'Leaderboard' }).click(); await page.waitForTimeout(400);
    T.ok(await page.locator('.seg button[aria-pressed="true"]').innerText() === 'Daily Puzzles' && /Today, Daily Puzzles № 1/.test(flat(await T.text())) && /Your score on this device: 372/.test(flat(await T.text())), 'the Leaderboard button opens the Daily Puzzles board for today'); await T.shot('p-board'); fails += await T.done(); }
  console.log(fails ? `${fails} FAILED` : 'DAILY PUZZLES IN THE BROWSER: ALL CHECKS PASSED'); process.exit(fails ? 1 : 0);
})();
