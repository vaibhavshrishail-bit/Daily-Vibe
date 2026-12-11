/* Daily Puzzles: the screens. Five games in a fixed order, the same puzzles for everyone that day, 100 points each.
   The rules live in puz.js and the day's puzzles in dist/puzzles.js (made and checked by build/puzzles.js); nothing is made up here.
   A day's progress is kept in S.puz[day]: { n, idx, go, cur, res, done, total }. cur holds the game in hand (including its clock), so a
   refresh in the middle of a game carries on where it was. */
import { PGAMES, PNAME, WORD_SECS, NUM_SECS, SPLIT_SECS, pband, lineCanStep, lineDone, lineNear, lineScore, WB, wbRead, wordScore, lexLookup, numApply, NUM_OPS, numScore, numReplay, RANKS, cardRead, cardScore, CARD_LINES, splitShare, splitScore, splitHalves } from './puz.js';

export function makePuzzles(A) {
  const { S, save, mount, dock, button, el, P, tabs, metaRow, toast, esc, fmt, go, render, today, dayLabel, queueScore, stamp, sfx, copyText, SQ } = A;
  const DATA = () => window.OXBOW_PUZ || { day1: '2026-12-11', days: [] };
  const noOf = k => Math.round((new Date(k + 'T12:00:00') - new Date(DATA().day1 + 'T12:00:00')) / 864e5) + 1;
  const puzzleOf = n => DATA().days[n - 1] || null;
  const BLURB = { line: 'Draw one path through every cell, passing the numbers in order.', word: `Seven tiles and ${WORD_SECS} seconds: place the best-scoring word you can.`, num: `Six numbers and ${NUM_SECS} seconds: combine them to hit the target.`, card: 'Sixteen cards, one at a time. Every row and column scores as a hand.', split: `Cut the shape into two equal halves with one line. ${SPLIT_SECS} seconds.` };
  function dayOf(k = today()) {
    S.puz ||= {}; const n = noOf(k); if (n < 1 || !puzzleOf(n)) return null;
    if (!S.puz[k]) { S.puz[k] = { n, idx: 0, go: 0, cur: {}, res: [], done: false }; const keys = Object.keys(S.puz).sort(); while (keys.length > 60) delete S.puz[keys.shift()]; save(); }
    return S.puz[k];
  }
  const total = D => D.res.reduce((a, r) => a + r.score, 0), pattern = D => D.res.map(r => pband(r.score)).join('');
  const sq = p => `<span class="sq" role="img" aria-label="Game by game: ${[...p].map(c => ['missed', 'partly', 'solid'][c]).join(', ')}">${[...p].map(c => `<i class="b${c}"></i>`).join('')}</span>`;
  const mmss = ms => { const s = Math.max(0, Math.ceil(ms / 1000)); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; };

  /* ---- one clock for whichever game is on screen. It runs only while the game is in view, and D.cur.t keeps the time used. */
  let tick = 0;
  const stopClock = () => { clearInterval(tick); tick = 0; };
  function runClock(D, root, onTick) { stopClock(); let last = performance.now(), saved = 0;
    tick = setInterval(() => { const now = performance.now(), dt = now - last; last = now;
      if (!root.isConnected || S.view !== 'puz') return stopClock();
      if (document.hidden) return; D.cur.t = (D.cur.t || 0) + Math.min(dt, 1000); if (D.cur.t - saved > 1000) { saved = D.cur.t; save(); } onTick(D.cur.t); }, 100); }
  const clockBar = (secs, t) => el(`<div class="pclock" role="timer" aria-label="Time left"><i style="width:${Math.max(0, 100 - (t || 0) / (secs * 10))}%"></i><b>${mmss(secs * 1000 - (t || 0))}</b></div>`);
  const paintBar = (bar, secs, t) => { const left = secs * 1000 - t; bar.firstChild.style.width = Math.max(0, 100 * left / (secs * 1000)) + '%'; bar.lastChild.textContent = mmss(left); bar.classList.toggle('low', left <= 10000); };

  /* ---- the Games tab card */
  function card() {
    const k = today(), n = noOf(k), pz = puzzleOf(n), D = S.puz && S.puz[k];
    const box = el(`<div class="today puz"><p class="n">Daily Puzzles${pz ? ` № ${n}` : ''}</p><p>${!pz ? 'No puzzles are set for today yet.' : D && D.done ? `Finished with ${fmt(D.total)} of 500 points.` : D && (D.idx > 0 || D.go) ? `In progress: game ${Math.min(D.idx + 1, 5)} of 5, ${fmt(total(D))} points so far.` : 'Five games, the same for everyone today: a path, a word board, a number target, a card square and a shape to cut. 100 points each.'}</p></div>`);
    if (pz) box.append(button(D && D.done ? 'See today’s puzzle result' : D && (D.idx > 0 || D.go) ? 'Pick up where you left off' : 'Start today’s puzzles', () => go('puz')));
    return box;
  }

  /* ---- the run */
  function ui() {
    stopClock(); const D = dayOf();
    if (!D) { mount([tabs('home'), el('<h1 class="h1">Daily Puzzles</h1>'), P('explain', 'No puzzles are set for today yet.')]); dock(button('Back to Games', () => go('home'))); return; }
    if (D.done) return resultUI(D);
    if (!D.go) return startUI(D);
    const g = PGAMES[D.idx], pz = puzzleOf(D.n)[g];
    if (D.cur.r) return revealUI(D, g, pz);
    if (!D.cur.on) return introUI(D, g, pz);
    if (g === 'word' && !window.OXBOW_LEX) { // back in the middle of a Word Board (a refresh): the word list has to arrive before the board can check anything
      mount([metaRow(where(D), PNAME[g]), P('explain', 'Loading the word list…')]); dock();
      return void loadLex().then(() => { if (S.view === 'puz') ui(); }, () => { mount([metaRow(where(D), PNAME[g]), P('explain', 'The word list did not load. Check your connection.')]); dock(button('Try again', () => ui())); }); }
    GAME[g](D, pz);
  }
  const where = D => `Daily Puzzles № ${D.n}, game ${D.idx + 1} of 5`;
  function startUI(D) {
    mount([tabs('home'), metaRow(`Daily Puzzles № ${D.n}`, dayLabel(new Date())), el('<h1 class="h1">Today’s puzzles</h1>'),
      P('explain', 'Five games, always in this order, and the same puzzles for everyone today. Each is worth 100 points.'),
      el(`<ol class="pgames">${PGAMES.map(g => `<li><b>${PNAME[g]}</b><span>${esc(BLURB[g])}</span></li>`).join('')}</ol>`),
      P('fine', 'Two of the games and the last one run against a clock, which starts only when you tap Start on that game. Your score posts to the Daily Puzzles leaderboard once, when you finish all five.')]);
    dock(button('Start today’s puzzles', () => { D.go = 1; save(); ui(); }));
  }
  const RULES = {
    line: () => ['Start on 1 and drag through the cells. Every cell must be covered once.', 'Pass the numbers in order and finish on the last one. Thick bars are walls.', 'Solved inside 30 seconds scores 100; every further half minute costs 10, down to 50. A hint costs 15.'],
    word: pz => ['Tap a square on the board, then tap tiles to spell from there. Tap the square again to switch between across and down.', 'Your word must join the letters already on the board, and every word it completes must be a real word.', `You have ${WORD_SECS} seconds. Your best valid word counts, scored against par: the best common word available (${pz.par} points today).`],
    num: () => ['Tap a number, an operation, then another number. The two become one new tile.', 'Whole numbers above zero only: a subtraction must leave something and a division must come out even.', `You have ${NUM_SECS} seconds. The closest tile you make counts: exact scores 100, within 2 scores 85, within 5 scores 70, within 10 scores 50, within 25 scores 25.`],
    card: pz => ['The deck is nine to ace in four suits. Sixteen cards arrive one at a time; tap an empty square to place each one.', 'When a row or column fills, it scores as a four-card hand: four of a kind 60, straight flush 50, flush 30, three of a kind 15, two pair 12, straight 10, pair 2.', `No clock. Par for today’s deal is ${pz.par}: reach it for 100 points.`],
    split: () => ['Drag across the shape to draw one straight line. Drag either end to adjust it.', 'The closer the two parts are to equal, the better: within half a point of 50/50 scores 100, and each point further off costs 9.', `You have ${SPLIT_SECS} seconds, and you see the split only after you lock it in.`] };
  let lexP = null;
  const loadLex = () => lexP ||= new Promise((ok, no) => { if (window.OXBOW_LEX) return ok(); const s = document.createElement('script'); s.src = 'lex.js?v=' + A.BUILD; s.onload = () => window.OXBOW_LEX ? ok() : no(); s.onerror = () => { lexP = null; s.remove(); no(); }; document.head.append(s); });
  function introUI(D, g, pz) {
    mount([metaRow(where(D), PNAME[g]), el(`<h1 class="h1">${PNAME[g]}</h1>`), el(`<ul class="rules">${RULES[g](pz).map(t => `<li>${esc(t)}</li>`).join('')}</ul>`)]);
    const start = button(g === 'card' || g === 'line' ? 'Start' : 'Start the clock', () => { D.cur = { on: 1, t: 0 }; save(); ui(); });
    dock(start);
    if (g === 'word') { const wait = () => { start.disabled = true; start.textContent = 'Loading the word list…'; loadLex().then(() => { start.disabled = false; start.textContent = 'Start the clock'; }, () => { start.disabled = false; start.textContent = 'Word list did not load. Tap to try again'; start.onclick = e => { e.stopImmediatePropagation(); start.onclick = null; wait(); }; }); }; wait(); }
  }
  // a game is over: keep its result, show what happened
  function finish(D, g, score, detail) { stopClock(); D.cur = { r: { g, score, ...detail } }; save(); (score >= 85 ? sfx.good : score >= 40 ? sfx.mid : sfx.miss)(); ui(); }
  function revealUI(D, g, pz) {
    const r = D.cur.r, parts = [metaRow(where(D), PNAME[g]), stamp(r.score, 100), ...REVEAL[g](r, pz)];
    mount(parts);
    dock(button(D.idx === 4 ? 'See the result' : `Next: ${PNAME[PGAMES[D.idx + 1]]}`, () => {
      D.res.push(r); D.cur = {}; D.idx++;
      if (D.idx >= 5) { D.done = true; D.total = total(D); queueScore('puzzle', today(), D.total, pattern(D)); }
      save(); ui(); A.header(); }));
    A.header();
  }
  const shareText = D => [`Daily Vibe Puzzles № ${D.n}: ${fmt(D.total)} of 500`, D.res.map(r => SQ[pband(r.score)]).join(' '), ...(A.SITE() ? [A.SITE()] : [])].join('\n');
  function resultUI(D) {
    const rows = el(`<ol class="rows">${D.res.map((r, i) => `<li><span class="k">${i + 1}</span> <span>${PNAME[r.g]}<br><span class="d">${esc(r.note || '')}</span></span> <span class="v">${r.score}</span></li>`).join('')}</ol>`);
    mount([tabs('home'), metaRow(`Daily Puzzles № ${D.n}`, dayLabel(new Date())), el(`<div class="total">${fmt(D.total)} <small>of a possible 500</small></div>`), el(`<div class="bigsq">${sq(pattern(D))}</div>`), rows,
      P('fine', 'Your score is on the Daily Puzzles leaderboard. Tomorrow’s five puzzles unlock at midnight, your time.')]);
    const share = button('Share result', () => { const t = shareText(D); if (navigator.share) navigator.share({ text: t }).catch(() => {}); else copyText(t, 'Result copied'); });
    dock(share, button('Leaderboard', () => { A.board('puzzle'); }, 'ghost'));
  }

  /* ================================================================== One Line */
  function lineGame(D, pz) {
    const n = pz.n, N = n * n, C = 100, cur = D.cur; cur.path ||= [pz.stops[0]]; cur.h ||= 0;
    const xy = c => [(c % n) * C + C / 2, Math.floor(c / n) * C + C / 2];
    const walls = pz.walls.map(w => { const [a, b] = w.split('-').map(Number), [ax, ay] = xy(a); return b - a === 1 ? `<line x1="${ax + 50}" y1="${ay - 46}" x2="${ax + 50}" y2="${ay + 46}"/>` : `<line x1="${ax - 46}" y1="${ay + 50}" x2="${ax + 46}" y2="${ay + 50}"/>`; }).join('');
    const svg = el(`<svg class="ol" viewBox="0 0 ${n * C} ${n * C}" role="img" aria-label="A ${n} by ${n} grid. Drag from 1 through every cell.">${Array.from({ length: N }, (_, c) => { const [x, y] = xy(c); return `<rect class="cell" data-c="${c}" x="${x - 46}" y="${y - 46}" width="92" height="92" rx="12"/>`; }).join('')}<polyline class="trail"/><g class="walls">${walls}</g>${pz.stops.map((c, k) => { const [x, y] = xy(c); return `<g class="stop" data-s="${c}"><circle cx="${x}" cy="${y}" r="31"/><text x="${x}" y="${y + 11}">${k + 1}</text></g>`; }).join('')}<circle class="head" r="13"/></svg>`);
    const cells = [...svg.querySelectorAll('.cell')], trail = svg.querySelector('.trail'), head = svg.querySelector('.head'), stops = [...svg.querySelectorAll('.stop')];
    const timer = el('<b class="ptime">0:00</b>'), count = el('<span></span>'), info = el('<div class="pinfo"></div>'); info.append(count, timer);
    const paint = () => { const on = new Set(cur.path); cells.forEach((r, c) => r.classList.toggle('on', on.has(c))); stops.forEach(g => g.classList.toggle('on', on.has(+g.dataset.s)));
      trail.setAttribute('points', cur.path.map(c => xy(c).join(',')).join(' ')); const [hx, hy] = xy(cur.path[cur.path.length - 1]); head.setAttribute('cx', hx); head.setAttribute('cy', hy);
      count.textContent = `${cur.path.length} of ${N} cells`; };
    const done = solved => finish(D, 'line', lineScore((cur.t || 0) / 1000, cur.h, solved), { solved, secs: Math.round((cur.t || 0) / 1000), hints: cur.h, path: solved ? cur.path.slice() : null, note: solved ? `Solved in ${mmss(cur.t || 0)}${cur.h ? `, ${cur.h} hint${cur.h === 1 ? '' : 's'}` : ''}` : 'Not solved' });
    const cellAt = e => { const b = svg.getBoundingClientRect(), x = Math.floor((e.clientX - b.left) / b.width * n), y = Math.floor((e.clientY - b.top) / b.height * n); return x < 0 || y < 0 || x >= n || y >= n ? -1 : y * n + x; };
    const reach = (c, tap) => { const p = cur.path, at = p.indexOf(c); let moved = false;
      if (at >= 0) { if (at === p.length - 1) return; if (tap || at === p.length - 2) { p.length = at + 1; moved = true; } }
      else { // step towards c along a straight row or column, as far as the rules allow
        for (let guard = 0; guard < n; guard++) { const h = p[p.length - 1]; if (h === c) break; const hr = Math.floor(h / n), hc = h % n, cr = Math.floor(c / n), cc = c % n;
          const nx = hr === cr ? h + Math.sign(cc - hc) : hc === cc ? h + n * Math.sign(cr - hr) : -1; if (nx < 0 || !lineCanStep(pz, p, nx)) break; p.push(nx); moved = true; } }
      if (!moved) return; sfx.pin(); paint(); save(); if (lineDone(pz, p)) done(true); };
    let down = false;
    svg.addEventListener('pointerdown', e => { e.preventDefault(); down = true; try { svg.setPointerCapture(e.pointerId); } catch (x) { /* older browsers */ } const c = cellAt(e); if (c >= 0) reach(c, true); });
    svg.addEventListener('pointermove', e => { if (!down) return; const c = cellAt(e); if (c >= 0) reach(c, false); });
    const up = () => { down = false; }; svg.addEventListener('pointerup', up); svg.addEventListener('pointercancel', up);
    const hint = button('Hint −15', () => { const p = cur.path; let k = 0; while (k < p.length && p[k] === pz.sol[k]) k++; cur.path = pz.sol.slice(0, Math.min(N - 1, k + 3)); cur.h++; sfx.hint(); paint(); save(); }, 'ghost');
    mount([metaRow(where(D), PNAME.line), info, svg, P('fine', 'Drag from 1. Tap any cell on your line to cut back to it.')]);
    dock(hint, button('Give up', () => done(false), 'ghost'));
    const showTime = t => { const sec = Math.floor(t / 1000); timer.textContent = `${Math.floor(sec / 60)}:${String(sec % 60).padStart(2, '0')}`; };
    paint(); save(); showTime(cur.t || 0); runClock(D, svg, showTime);
  }
  function lineReveal(r, pz) {
    const n = pz.n, C = 100, xy = c => [(c % n) * C + C / 2, Math.floor(c / n) * C + C / 2], path = pz.sol;
    const walls = pz.walls.map(w => { const [a, b] = w.split('-').map(Number), [ax, ay] = xy(a); return b - a === 1 ? `<line x1="${ax + 50}" y1="${ay - 46}" x2="${ax + 50}" y2="${ay + 46}"/>` : `<line x1="${ax - 46}" y1="${ay + 50}" x2="${ax + 46}" y2="${ay + 50}"/>`; }).join('');
    const svg = el(`<svg class="ol done" viewBox="0 0 ${n * C} ${n * C}" role="img" aria-label="The path">${Array.from({ length: n * n }, (_, c) => { const [x, y] = xy(c); return `<rect class="cell on" x="${x - 46}" y="${y - 46}" width="92" height="92" rx="12"/>`; }).join('')}<polyline class="trail" points="${path.map(c => xy(c).join(',')).join(' ')}"/><g class="walls">${walls}</g>${pz.stops.map((c, k) => { const [x, y] = xy(c); return `<g class="stop on"><circle cx="${x}" cy="${y}" r="31"/><text x="${x}" y="${y + 11}">${k + 1}</text></g>`; }).join('')}</svg>`);
    return [el(`<h1 class="verdict">${r.solved ? `Solved in ${mmss(r.secs * 1000)}` : 'The path'}</h1>`), svg, P('sub', r.solved ? (r.hints ? `${r.hints} hint${r.hints === 1 ? '' : 's'} taken, 15 points each.` : 'No hints taken.') + ' This is the only path that works.' : 'This is the only path that covers every cell and meets the numbers in order.')];
  }

  /* ================================================================== Word Board */
  const tileHTML = ch => `<b>${ch.toUpperCase()}</b><sub>${WB.VAL[ch]}</sub>`;
  function boardEl(b, extra = new Map(), cls = '') {
    const g = el(`<div class="wb ${cls}" role="grid" aria-label="Word board, 7 by 7"></div>`);
    for (let i = 0; i < 49; i++) { const ch = extra.get(i) || (b[i] !== '.' ? b[i] : ''), pr = WB.PREM[i];
      g.append(el(`<button type="button" class="wc${b[i] !== '.' ? ' set' : extra.has(i) ? ' new' : pr ? ' p' + pr : ''}" data-i="${i}" aria-label="Row ${Math.floor(i / 7) + 1}, column ${i % 7 + 1}${ch ? ', ' + ch.toUpperCase() : pr ? ', ' + (pr === '2W' ? 'double word' : pr === '2L' ? 'double letter' : 'triple letter') : ''}">${ch ? tileHTML(ch) : pr ? `<i>${pr}</i>` : ''}</button>`)); }
    return g;
  }
  function wordGame(D, pz) {
    const cur = D.cur, isWord = lexLookup(window.OXBOW_LEX), rack = [...pz.rack]; cur.placed ||= []; cur.best ||= null; let at = cur.at ?? -1, dir = cur.dir || 1; // the cursor: a square and a direction (1 across, 7 down)
    const wrap = el('<div></div>'), status = el('<p class="wstatus" role="status"></p>'), bestP = el('<p class="wbest"></p>'), bar = clockBar(WORD_SECS, cur.t), rk = el('<div class="rack" role="group" aria-label="Your tiles"></div>');
    const used = () => new Set(cur.placed.map(t => t.k));
    const end = () => finish(D, 'word', cur.best ? wordScore(cur.best.pts, pz.par) : 0, { best: cur.best, note: cur.best ? `${cur.best.w.toUpperCase()}, ${cur.best.pts} points (par ${pz.par})` : 'No word placed' });
    const lock = button('Lock in', end);
    const paint = () => {
      const extra = new Map(cur.placed.map(t => [t.i, t.ch])), g = boardEl(pz.b, extra); if (at >= 0) { const c = g.children[at]; c.classList.add('cursor'); c.dataset.dir = dir === 1 ? '→' : '↓'; }
      g.addEventListener('click', e => { const b = e.target.closest('.wc'); if (!b) return; const i = +b.dataset.i;
        if (pz.b[i] !== '.') return; const mine = cur.placed.findIndex(t => t.i === i);
        if (mine >= 0) { cur.placed.splice(mine, 1); at = i; } else if (at === i) dir = dir === 1 ? 7 : 1; else at = i;
        sfx.pin(); cur.at = at; cur.dir = dir; paint(); });
      wrap.replaceChildren(g);
      const u = used(); rk.replaceChildren(...rack.map((ch, k) => { const b = el(`<button type="button" class="tile${u.has(k) ? ' used' : ''}" aria-label="${ch.toUpperCase()}, ${WB.VAL[ch]} point${WB.VAL[ch] === 1 ? '' : 's'}${u.has(k) ? ', placed' : ''}">${tileHTML(ch)}</button>`);
        b.addEventListener('click', () => { if (u.has(k)) { cur.placed = cur.placed.filter(t => t.k !== k); paint(); return; }
          if (at < 0 || pz.b[at] !== '.' || cur.placed.some(t => t.i === at)) { toast('Tap an empty square first'); return; }
          cur.placed.push({ i: at, ch, k }); // move on to the next empty square in the direction of writing
          let nx = at; for (;;) { nx += dir; if (nx > 48 || (dir === 1 && nx % 7 === 0)) { nx = -1; break; } if (pz.b[nx] === '.' && !cur.placed.some(t => t.i === nx)) break; }
          at = nx; cur.at = at; sfx.pin(); paint(); }); return b; }));
      const r = cur.placed.length ? wbRead(pz.b, cur.placed, isWord) : null;
      if (r && r.ok && (!cur.best || r.pts > cur.best.pts)) cur.best = { pts: r.pts, w: r.main, placed: cur.placed.map(t => ({ i: t.i, ch: t.ch })), words: r.words.map(x => x.w) };
      status.className = 'wstatus' + (r ? (r.ok ? ' ok' : ' no') : ''); status.textContent = !r ? 'Tap a square, then your tiles.' : r.ok ? `${r.words.map(x => x.w.toUpperCase()).join(' + ')}: ${r.pts} points` : r.why;
      bestP.innerHTML = cur.best ? `Best so far: <b>${cur.best.pts}</b> (${esc(cur.best.w.toUpperCase())}). Par is ${pz.par}.` : `Par is ${pz.par}.`;
      lock.disabled = !cur.best; save(); };
    mount([metaRow(where(D), PNAME.word), bar, wrap, status, rk, bestP]);
    dock(button('Clear', () => { cur.placed = []; paint(); }, 'ghost'), lock);
    paint(); runClock(D, wrap, t => { paintBar(bar, WORD_SECS, t); if (t >= WORD_SECS * 1000) end(); });
  }
  function wordReveal(r, pz) {
    const b = r.best, mine = b ? new Map(b.placed.map(t => [t.i, t.ch])) : new Map();
    const parCells = () => { const m = new Map(), p = pz.play; [...p.w].forEach((ch, k) => { const i = p.i + k * (p.d === 'a' ? 1 : 7); if (pz.b[i] === '.') m.set(i, ch); }); return m; };
    const same = b && b.w === pz.play.w && b.pts === pz.play.pts;
    return [el(`<h1 class="verdict">${b ? `${esc(b.w.toUpperCase())}: ${b.pts} points` : 'No word placed'}</h1>`), boardEl(pz.b, b ? mine : parCells(), 'done'),
      P('sub', b ? (same ? 'That is the par word: the best common word on this board.' : `Par was ${pz.par}: ${esc(pz.play.w.toUpperCase())}, the best common word on this board.`) : `Shown above: ${esc(pz.play.w.toUpperCase())} for ${pz.par}, the best common word on this board.`),
      P('fine', `${pz.top.pts > pz.par ? `The highest play in the full word list was ${esc(pz.top.w.toUpperCase())} for ${pz.top.pts}. ` : ''}There were ${fmt(pz.count)} legal plays.`)];
  }

  /* ================================================================== Number Target */
  function numGame(D, pz) {
    const cur = D.cur; cur.steps ||= []; cur.best ||= null; let a = -1, op = null; // the tile and the operation in hand
    const bar = clockBar(NUM_SECS, cur.t), tilesEl = el('<div class="ntiles" role="group" aria-label="Number tiles"></div>'), opsEl = el('<div class="nops" role="group" aria-label="Operations"></div>'), log = el('<ol class="nlog"></ol>'), near = el('<p class="wbest"></p>');
    const end = () => { const d = cur.best ? cur.best.d : 999; finish(D, 'num', numScore(d), { v: cur.best ? cur.best.v : null, d, steps: cur.steps.slice(), note: d === 0 ? `Exactly ${pz.target}` : cur.best ? `${cur.best.v}, ${d} away from ${pz.target}` : 'No tile made' }); };
    const lock = button('Lock in', end);
    const paint = () => { const t = numReplay(pz.nums, cur.steps) || pz.nums.slice();
      if (cur.steps.length) for (const v of t) { const d = Math.abs(v - pz.target); if (!cur.best || d < cur.best.d) cur.best = { v, d }; }
      tilesEl.replaceChildren(...t.map((v, i) => { const b = el(`<button type="button" class="ntile${i === a ? ' sel' : ''}">${v}</button>`);
        b.addEventListener('click', () => {
          if (a < 0 || !op) { a = a === i ? -1 : i; sfx.pin(); return paint(); }
          if (i === a) { a = -1; op = null; return paint(); }
          const x = t[a], y = v, r = numApply(x, op, y);
          if (r == null) { toast(op === '−' ? 'A subtraction must leave more than zero' : 'That does not divide evenly'); return; }
          cur.steps.push([x, op, y]); op = null; a = (numReplay(pz.nums, cur.steps) || []).length - 1; sfx.pin(); paint(); if (r === pz.target) end(); }); return b; }));
      opsEl.replaceChildren(...NUM_OPS.map(o => { const b = el(`<button type="button" class="nop${o === op ? ' sel' : ''}" aria-label="${{ '+': 'plus', '−': 'minus', '×': 'times', '÷': 'divided by' }[o]}">${o}</button>`); b.addEventListener('click', () => { if (a < 0) { toast('Tap a number first'); return; } op = op === o ? null : o; paint(); }); return b; }));
      log.innerHTML = cur.steps.map(([x, o, y]) => `<li>${x} ${o} ${y} = <b>${numApply(x, o, y)}</b></li>`).join('');
      near.innerHTML = cur.best ? `Closest so far: <b>${cur.best.v}</b>${cur.best.d ? `, ${cur.best.d} away` : ''}.` : 'Tap a number, an operation, then another number.';
      lock.disabled = !cur.best; save(); };
    mount([metaRow(where(D), PNAME.num), bar, el(`<div class="ntarget"><small>Target</small><b>${pz.target}</b></div>`), tilesEl, opsEl, near, log]);
    dock(button('Undo', () => { if (cur.steps.length) { cur.steps.pop(); a = -1; op = null; paint(); } }, 'ghost'), lock);
    paint(); runClock(D, tilesEl, t => { paintBar(bar, NUM_SECS, t); if (t >= NUM_SECS * 1000) end(); });
  }
  const numReveal = (r, pz) => [el(`<h1 class="verdict">${r.d === 0 ? `Exactly ${pz.target}` : r.v != null ? `${r.v}: ${r.d} away from ${pz.target}` : `The target was ${pz.target}`}</h1>`),
    el(`<div class="card"><h3>One way to make ${pz.target}</h3><ol class="nlog">${pz.sol.map(([x, o, y]) => `<li>${x} ${o} ${y} = <b>${numApply(x, o, y)}</b></li>`).join('')}</ol></div>`),
    P('fine', `The tiles were ${pz.nums.join(', ')}. This way uses the fewest steps there are: ${pz.sol.length}.`)];

  /* ================================================================== Card Square */
  const SUIT = { s: '♠', h: '♥', d: '♦', c: '♣' }, RNAME = { 9: '9', T: '10', J: 'J', Q: 'Q', K: 'K', A: 'A' }, SNAME = { s: 'spades', h: 'hearts', d: 'diamonds', c: 'clubs' };
  const cardHTML = c => c ? `<span class="pc s-${c[1]}" aria-label="${RNAME[c[0]]} of ${SNAME[c[1]]}"><b>${RNAME[c[0]]}</b><i>${SUIT[c[1]]}</i></span>` : '';
  function squareEl(grid, live) {
    const read = cardRead(grid), box = el('<div class="csq"></div>');
    for (let r = 0; r < 4; r++) { for (let c = 0; c < 4; c++) { const i = r * 4 + c; box.append(el(`<button type="button" class="cslot${grid[i] ? ' full' : ''}" data-i="${i}"${grid[i] || !live ? ' disabled' : ''} aria-label="Row ${r + 1}, column ${c + 1}${grid[i] ? '' : ', empty'}">${cardHTML(grid[i])}</button>`)); }
      const h = read.lines[r]; box.append(el(`<span class="chand${h ? (h.pts ? ' won' : ' nil') : ''}">${h ? `${esc(h.name)}<b>${h.pts}</b>` : ''}</span>`)); }
    for (let c = 0; c < 4; c++) { const h = read.lines[4 + c]; box.append(el(`<span class="chand col${h ? (h.pts ? ' won' : ' nil') : ''}">${h ? `${esc(h.name)}<b>${h.pts}</b>` : ''}</span>`)); }
    box.append(el(`<span class="ctotal"><small>Total</small><b>${read.total}</b></span>`));
    return { box, read };
  }
  function cardGame(D, pz) {
    const cur = D.cur; cur.grid ||= Array(16).fill(null); cur.last ??= -1; const wrap = el('<div></div>'), now = el('<div class="cnow"></div>');
    const undo = button('Undo last card', () => { if (cur.last < 0) return; cur.grid[cur.last] = null; cur.last = -1; paint(); }, 'ghost'), fin = button('See the score', () => { const read = cardRead(cur.grid); finish(D, 'card', cardScore(read.total, pz.par), { total: read.total, grid: cur.grid.slice(), note: `${read.total} points (par ${pz.par})` }); });
    const paint = () => { const k = cur.grid.filter(Boolean).length, { box, read } = squareEl(cur.grid, true);
      box.addEventListener('click', e => { const b = e.target.closest('.cslot'); if (!b || b.disabled) return; const i = +b.dataset.i; cur.grid[i] = pz.deal[k]; cur.last = i; sfx.pin(); paint(); });
      wrap.replaceChildren(box);
      now.innerHTML = k < 16 ? `<div><small>Card ${k + 1} of 16</small>${cardHTML(pz.deal[k])}</div><div class="nextc"><small>Next</small>${k < 15 ? cardHTML(pz.deal[k + 1]) : '<span class="pc none">Last card</span>'}</div><p>Par ${pz.par}</p>` : '';
      if (k === 16) now.innerHTML = `<p class="cdone">All sixteen cards are down: <b>${read.total}</b> points. Par ${pz.par}.</p>`;
      undo.disabled = cur.last < 0; if (k === 16) dock(undo, fin); else dock(undo); save(); };
    mount([metaRow(where(D), PNAME.card), now, wrap]); paint();
  }
  const cardReveal = (r, pz) => [el(`<h1 class="verdict">${r.total} points</h1>`), squareEl(r.grid, false).box,
    P('sub', `Par for this deal was ${pz.par}.${r.total >= pz.par ? ' You reached it.' : ''}`), P('fine', `With every card known in advance, a long search found a square worth ${pz.best}. Par is six tenths of that, because you see only one card ahead.`)];

  /* ================================================================== Split It */
  const polyPts = pts => pts.map(p => p.join(',')).join(' ');
  function splitGame(D, pz) {
    const cur = D.cur, bar = clockBar(SPLIT_SECS, cur.t);
    const svg = el(`<svg class="sp" viewBox="0 0 1000 1000" role="img" aria-label="A shape. Drag across it to draw the cut."><polygon class="shape" points="${polyPts(pz.pts)}"/><line class="cut"/><circle class="grip a" r="34"/><circle class="grip b" r="34"/></svg>`);
    const cut = svg.querySelector('.cut'), ga = svg.querySelector('.grip.a'), gb = svg.querySelector('.grip.b');
    const valid = () => { if (!cur.a || !cur.b) return false; const s = splitShare(pz.pts, cur.a, cur.b); return s > 0.002 && s < 0.998; };
    const end = () => { if (!valid()) return finish(D, 'split', 0, { share: null, note: 'No cut made' }); const s = splitShare(pz.pts, cur.a, cur.b), big = Math.max(s, 1 - s) * 100, off = big - 50;
      finish(D, 'split', splitScore(off), { a: cur.a, b: cur.b, share: s, note: `${big.toFixed(1)}% and ${(100 - big).toFixed(1)}%` }); };
    const lock = button('Lock in the cut', end);
    const paint = () => { const on = !!(cur.a && cur.b); cut.style.display = ga.style.display = gb.style.display = on ? '' : 'none'; lock.disabled = !valid(); if (!on) return;
      const [ax, ay] = cur.a, [bx, by] = cur.b, dx = bx - ax, dy = by - ay, len = Math.hypot(dx, dy) || 1, k = 1600 / len; // the line runs right across the box, beyond the two grips
      cut.setAttribute('x1', ax - dx * k); cut.setAttribute('y1', ay - dy * k); cut.setAttribute('x2', bx + dx * k); cut.setAttribute('y2', by + dy * k);
      ga.setAttribute('cx', ax); ga.setAttribute('cy', ay); gb.setAttribute('cx', bx); gb.setAttribute('cy', by); };
    const at = e => { const r = svg.getBoundingClientRect(); return [Math.round(Math.max(0, Math.min(1000, (e.clientX - r.left) / r.width * 1000))), Math.round(Math.max(0, Math.min(1000, (e.clientY - r.top) / r.height * 1000)))]; };
    let drag = null;
    svg.addEventListener('pointerdown', e => { e.preventDefault(); try { svg.setPointerCapture(e.pointerId); } catch (x) { /* older browsers */ } const p = at(e), nearTo = q => q && Math.hypot(q[0] - p[0], q[1] - p[1]) < 90;
      if (nearTo(cur.a)) drag = 'a'; else if (nearTo(cur.b)) drag = 'b'; else { cur.a = p; cur.b = p; drag = 'b'; } paint(); });
    svg.addEventListener('pointermove', e => { if (!drag) return; cur[drag] = at(e); paint(); });
    const up = () => { if (drag) { drag = null; save(); } }; svg.addEventListener('pointerup', up); svg.addEventListener('pointercancel', up);
    mount([metaRow(where(D), PNAME.split), bar, svg, P('fine', 'Drag across the shape to draw the cut. Drag either end to adjust it.')]);
    dock(lock); paint(); runClock(D, svg, t => { paintBar(bar, SPLIT_SECS, t); if (t >= SPLIT_SECS * 1000) end(); });
  }
  function splitReveal(r, pz) {
    if (r.share == null) return [el('<h1 class="verdict">No cut made</h1>'), el(`<svg class="sp done" viewBox="0 0 1000 1000" role="img" aria-label="The shape"><polygon class="shape" points="${polyPts(pz.pts)}"/></svg>`)];
    const [L, R] = splitHalves(pz.pts, r.a, r.b), big = Math.max(r.share, 1 - r.share) * 100, mid = pts => { const n = pts.length || 1; return [pts.reduce((s, p) => s + p[0], 0) / n, pts.reduce((s, p) => s + p[1], 0) / n]; };
    const label = (pts, v) => { const [x, y] = mid(pts); return `<text x="${x.toFixed(0)}" y="${y.toFixed(0)}">${v.toFixed(1)}%</text>`; };
    return [el(`<h1 class="verdict">${big.toFixed(1)}% and ${(100 - big).toFixed(1)}%</h1>`),
      el(`<svg class="sp done" viewBox="0 0 1000 1000" role="img" aria-label="The two parts"><polygon class="half l" points="${polyPts(L)}"/><polygon class="half r" points="${polyPts(R)}"/><polygon class="shape outline" points="${polyPts(pz.pts)}"/>${label(L, r.share * 100)}${label(R, (1 - r.share) * 100)}</svg>`),
      P('sub', big - 50 <= 0.5 ? 'Within half a point of an even split.' : `${(big - 50).toFixed(1)} points off an even split.`)];
  }

  const GAME = { line: lineGame, word: wordGame, num: numGame, card: cardGame, split: splitGame }, REVEAL = { line: lineReveal, word: wordReveal, num: numReveal, card: cardReveal, split: splitReveal };
  return { card, ui, dayOf, noOf, puzzleOf, total, pattern, sq, stop: stopClock, shareText };
}
