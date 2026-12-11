/* Makes every day's Daily Puzzles ahead of time and checks each one by solving it.
     node build/puzzles.js [days]      writes dist/puzzles.js (the puzzles) and dist/lex.js (the word list the Word Board checks against)
   Each puzzle comes from a seed made of the game's name and the day number, so the same command always makes the same puzzles.
   Nothing is made on a player's phone: the game deals what this script stored, and test/puz-unit.js checks every stored day again.

   What "checked" means for each game:
     One Line        a search proves the stored path is the only path that satisfies the stops and walls
     Word Board      every legal play on the board is listed; par is the best play whose main word is a common word
     Number Target   a search finds the fewest steps that reach the target exactly; days needing three or four steps are kept
     Card Square     a long search over arrangements finds a strong total for the sixteen cards; par is a set share of it
     Split It        the shape is a simple polygon (its corners go once round a centre), of fair size */
const fs = require('fs'), path = require('path'), esbuild = require('esbuild');
const ROOT = path.join(__dirname, '..'), OUT = path.join(ROOT, 'dist');
esbuild.buildSync({ entryPoints: [path.join(ROOT, 'src/puz.js')], bundle: true, format: 'cjs', platform: 'node', outfile: path.join(__dirname, '.puz.cjs'), logLevel: 'error' });
const P = require('./.puz.cjs');
const DAYS = +process.argv[2] || 400, DAY1 = '2026-12-11';
const words = f => fs.readFileSync(path.join(__dirname, 'words', f), 'utf8').split('\n').filter(Boolean);
const VALID = words('valid.txt'), COMMON = words('common.txt'), SKIP = new Set(words('skip.txt')), VSET = new Set(VALID), CSET = new Set(COMMON);
// ---- a seeded source of numbers: the same seed always gives the same run
const hash = t => { let h = 2166136261; for (let i = 0; i < t.length; i++) { h ^= t.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; };
const rng = seed => { let a = hash(seed); return () => { a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; };
const pick = (rnd, a) => a[Math.floor(rnd() * a.length)], shuffle = (rnd, a) => { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };

/* ================================================================== One Line */
// look for a complete path other than `intended`. Returns that path, null if there is none, or 'long' if the search ran out of budget
function lineOther(p, intended, budget = 4e6) {
  const n = p.n, N = n * n, stopAt = new Int8Array(N).fill(-1), K = p.stops.length, last = p.stops[K - 1]; p.stops.forEach((c, k) => { stopAt[c] = k; });
  const nbr = []; for (let c = 0; c < N; c++) nbr.push([c - n, c + n, c - 1, c + 1].filter(x => x >= 0 && x < N && P.lineNear(n, c, x) && !P.lineWall(p, c, x)));
  const vis = new Uint8Array(N), cur = [p.stops[0]], seen = new Uint8Array(N), stack = new Int16Array(N); vis[cur[0]] = 1; let nodes = 0;
  const live = (head, len) => { // can the cells still empty all be covered from here?
    let sp = 0, reached = 0; seen.fill(0);
    for (const c of nbr[head]) if (!vis[c] && !seen[c]) { seen[c] = 1; stack[sp++] = c; }
    while (sp) { const c = stack[--sp]; reached++; for (const x of nbr[c]) if (!vis[x] && !seen[x]) { seen[x] = 1; stack[sp++] = x; } }
    if (reached !== N - len) return false;
    for (let c = 0; c < N; c++) { if (vis[c]) continue; let ways = 0; for (const x of nbr[c]) if (!vis[x] || x === head) ways++; if (ways < (c === last ? 1 : 2)) return false; }
    return true; };
  const dfs = (head, len, k) => {
    if (++nodes > budget) return 'long';
    if (len === N) return head === last && cur.some((c, i) => c !== intended[i]) ? cur.slice() : null;
    for (const c of nbr[head]) { if (vis[c]) continue; const s = stopAt[c]; if (s >= 0 && (s !== k || (s === K - 1 && len !== N - 1))) continue;
      vis[c] = 1; cur.push(c); if (len + 1 === N || live(c, len + 1)) { const r = dfs(c, len + 1, s >= 0 ? k + 1 : k); if (r) return r; } cur.pop(); vis[c] = 0; }
    return null; };
  return dfs(cur[0], 1, 1);
}
function genLine(seed, n = 6) {
  const N = n * n;
  for (let attempt = 0; attempt < 400; attempt++) { const rnd = rng(`${seed}:${attempt}`);
    let sol = []; for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) sol.push(r * n + (r % 2 ? n - 1 - c : c));
    for (let k = 0; k < 700; k++) { // "backbite": turn one end of the path back on itself, many times, to reach a random path through every cell
      const head = rnd() < 0.5, end = head ? sol[0] : sol[N - 1], skip = head ? sol[1] : sol[N - 2];
      const x = pick(rnd, [end - n, end + n, end - 1, end + 1].filter(v => v >= 0 && v < N && P.lineNear(n, end, v) && v !== skip)), j = sol.indexOf(x);
      sol = head ? [...sol.slice(0, j).reverse(), ...sol.slice(j)] : [...sol.slice(0, j + 1), ...sol.slice(j + 1).reverse()]; }
    const K = 5 + Math.floor(rnd() * 3), at = new Set([0, N - 1]); // five to seven numbered stops, spread along the path
    for (let i = 1; i < K - 1; i++) at.add(Math.max(1, Math.min(N - 2, Math.round(i * (N - 1) / (K - 1) + (rnd() * 5 - 2.5)))));
    const p = { n, stops: [...at].sort((a, b) => a - b).map(i => sol[i]), walls: [], sol };
    const edge = (a, b) => a < b ? `${a}-${b}` : `${b}-${a}`, mine = new Set(sol.slice(1).map((c, i) => edge(sol[i], c)));
    let ok = false;
    for (let fix = 0; fix <= 12; fix++) { const alt = lineOther(p, sol); if (alt === null) { ok = true; break; } if (alt === 'long' || fix === 12) break;
      // another path exists. First choice: number one more cell that the other path reaches at the wrong time (before or after the wrong stop)
      const before = route => { const pos = new Map(route.map((c, i) => [c, i])); return c => p.stops.filter(x => pos.get(x) < pos.get(c)).length; }, mineAt = before(sol), altAt = before(alt);
      const late = sol.filter(c => !p.stops.includes(c) && mineAt(c) !== altAt(c));
      if (late.length && p.stops.length < 9 && rnd() < 0.7) { const c = pick(rnd, late); p.stops.splice(mineAt(c), 0, c); continue; }
      // otherwise wall off one step that the other path takes and the true path does not
      if (p.walls.length >= 5) break;
      p.walls.push(pick(rnd, alt.slice(1).map((c, i) => edge(alt[i], c)).filter(e => !mine.has(e)))); }
    if (ok && P.lineCheck(p, sol)) { p.walls.sort(); return p; } }
  throw new Error('no One Line puzzle for ' + seed);
}

/* ================================================================== Word Board */
const N7 = P.WB.N, BYLEN = {}; for (const w of VALID) (BYLEN[w.length] ||= []).push(w);
const isWord = w => VSET.has(w);
// every legal play of the rack on the board, each read by the same function the game screen uses
function wbPlays(board, rack) {
  const out = [], have = {}; for (const ch of rack) have[ch] = (have[ch] || 0) + 1;
  for (const step of [1, N7]) for (let line = 0; line < N7; line++) for (let s = 0; s < N7; s++) for (let L = 2; s + L <= N7; L++) {
    const cells = []; for (let k = 0; k < L; k++) cells.push(step === 1 ? line * N7 + s + k : (s + k) * N7 + line);
    const before = s > 0 ? (step === 1 ? cells[0] - 1 : cells[0] - N7) : -1, after = s + L < N7 ? (step === 1 ? cells[L - 1] + 1 : cells[L - 1] + N7) : -1;
    if ((before >= 0 && board[before] !== '.') || (after >= 0 && board[after] !== '.')) continue;
    const empty = cells.filter(c => board[c] === '.'); if (!empty.length || empty.length > rack.length) continue;
    const side = c => step === 1 ? [c - N7, c + N7].filter(x => x >= 0 && x < 49) : [c % N7 ? c - 1 : -1, c % N7 < N7 - 1 ? c + 1 : -1].filter(x => x >= 0);
    if (empty.length === L && !empty.some(c => side(c).some(x => board[x] !== '.'))) continue; // would touch nothing
    next: for (const w of BYLEN[L] || []) { const need = {};
      for (let k = 0; k < L; k++) { const b = board[cells[k]]; if (b !== '.') { if (b !== w[k]) continue next; } else { need[w[k]] = (need[w[k]] || 0) + 1; if (need[w[k]] > (have[w[k]] || 0)) continue next; } }
      const placed = empty.map(c => ({ i: c, ch: w[cells.indexOf(c)] })), r = P.wbRead(board, placed, isWord);
      if (r.ok && r.main === w) out.push({ w, i: cells[0], d: step === 1 ? 'a' : 'd', pts: r.pts, placed, words: r.words.map(x => x.w) }); } }
  return out;
}
const LETTERS = (() => { const f = {}; for (const w of COMMON) for (const ch of w) f[ch] = (f[ch] || 0) + 1; return f; })();
const BAG = (() => { const total = Object.values(LETTERS).reduce((a, b) => a + b, 0), bag = []; for (const ch of Object.keys(LETTERS).sort()) for (let k = 0; k < Math.max(1, Math.round(100 * LETTERS[ch] / total)); k++) bag.push(ch); return bag; })();
const SEEDW = COMMON.filter(w => w.length >= 3 && w.length <= 6);
function boardRuns(b) { const runs = []; for (const step of [1, N7]) for (let line = 0; line < N7; line++) { let w = ''; for (let k = 0; k <= N7; k++) { const ch = k < N7 ? b[step === 1 ? line * N7 + k : k * N7 + line] : '.'; if (ch !== '.') w += ch; else { if (w.length > 1) runs.push(w); w = ''; } } } return runs; }
function genWord(seed) {
  for (let attempt = 0; attempt < 600; attempt++) { const rnd = rng(`${seed}:${attempt}`), b = Array(49).fill('.');
    const put = (w, i, step) => { const cells = [...w].map((ch, k) => i + k * step); if (cells.some((c, k) => b[c] !== '.' && b[c] !== w[k])) return 0; let fresh = 0; cells.forEach((c, k) => { if (b[c] === '.') { b[c] = w[k]; fresh++; } }); return fresh; };
    const w1 = pick(rnd, SEEDW.filter(w => w.length >= 4)); put(w1, 21 + Math.floor(rnd() * (N7 - w1.length + 1)), 1); // the first word lies along the middle row
    const want = 2 + (rnd() < 0.45 ? 1 : 0); let added = 0;
    for (let t = 0; t < 400 && added < want; t++) { const w = pick(rnd, SEEDW), k = Math.floor(rnd() * w.length), filled = b.map((ch, i) => ch === '.' ? -1 : i).filter(i => i >= 0), c = pick(rnd, filled);
      if (b[c] !== w[k]) continue; const step = rnd() < 0.5 ? 1 : N7, r = Math.floor(c / N7), col = c % N7, start = step === 1 ? c - k : c - k * N7;
      if (step === 1 ? (col - k < 0 || col - k + w.length > N7) : (r - k < 0 || r - k + w.length > N7)) continue;
      const keep = b.slice(); if (put(w, start, step) < 2 || !boardRuns(b).every(x => CSET.has(x))) { b.splice(0, 49, ...keep); continue; } added++; }
    const tiles = b.filter(ch => ch !== '.').length; if (added < want || tiles < 9 || tiles > 17) continue;
    const board = b.join('');
    for (let rk = 0; rk < 12; rk++) { const rack = shuffle(rnd, BAG).slice(0, 7), vow = rack.filter(ch => 'aeiou'.includes(ch)).length, cnt = {}; rack.forEach(ch => { cnt[ch] = (cnt[ch] || 0) + 1; });
      if (vow < 2 || vow > 4 || Object.values(cnt).some(v => v > 2) || rack.filter(ch => 'jqxz'.includes(ch)).length > 1) continue;
      const plays = wbPlays(board, rack.join('')), clean = plays.filter(p => !p.words.some(w => SKIP.has(w))), fair = clean.filter(p => CSET.has(p.w) && p.w.length >= 3);
      if (plays.length < 40 || fair.length < 15) continue;
      const best = a => a.reduce((m, p) => p.pts > m.pts || (p.pts === m.pts && (p.w < m.w || (p.w === m.w && p.i < m.i))) ? p : m), par = best(fair), top = best(clean);
      if (par.pts < 14 || par.pts > 60) continue;
      const lean = p => ({ w: p.w, i: p.i, d: p.d, pts: p.pts });
      return { b: board, rack: rack.sort().join(''), par: par.pts, play: lean(par), top: lean(top), count: plays.length }; } }
  throw new Error('no Word Board for ' + seed);
}

/* ================================================================== Number Target */
// the fewest steps that make the target exactly from some of the tiles, as [[a, op, b], ...]; null if it cannot be made in `max` steps
function numSolve(nums, target, max = 5) {
  if (nums.includes(target)) return [];
  for (let depth = 1; depth <= max; depth++) { const steps = [];
    const go = (t, left) => { for (let i = 0; i < t.length; i++) for (let j = 0; j < t.length; j++) { if (i === j) continue; const a = t[i], b = t[j]; if (a < b) continue;
        for (const op of P.NUM_OPS) { if ((op === '+' || op === '×') && i > j && a === b) continue; if ((op === '×' || op === '÷') && b === 1) continue; const v = P.numApply(a, op, b); if (v == null || v === a || v === b) continue;
          steps.push([a, op, b]); if (v === target) return true;
          if (left > 1) { const rest = t.filter((x, q) => q !== i && q !== j); rest.push(v); if (go(rest, left - 1)) return true; }
          steps.pop(); } }
      return false; };
    if (go(nums, depth)) return steps; }
  return null;
}
function genNum(seed) {
  for (let attempt = 0; attempt < 400; attempt++) { const rnd = rng(`${seed}:${attempt}`), big = 1 + Math.floor(rnd() * 2);
    const nums = shuffle(rnd, [...shuffle(rnd, [25, 50, 75, 100]).slice(0, big), ...shuffle(rnd, [1, 1, 2, 2, 3, 3, 4, 4, 5, 5, 6, 6, 7, 7, 8, 8, 9, 9, 10, 10]).slice(0, 6 - big)]);
    const target = 101 + Math.floor(rnd() * 899), sol = numSolve(nums, target, 4);
    if (!sol || sol.length < 3) continue; // one or two steps is too easy; more than four is kept out
    const end = P.numReplay(nums, sol); if (!end || !end.includes(target)) throw new Error('number solver disagrees with the rules: ' + seed);
    return { nums, target, sol }; }
  throw new Error('no Number Target for ' + seed);
}

/* ================================================================== Card Square */
const DECK = []; for (const s of P.SUITS) for (const r of P.RANKS) DECK.push(r + s);
const HANDPTS = (() => { const t = new Uint8Array(1 << 24); for (let a = 0; a < 24; a++) for (let b = a + 1; b < 24; b++) for (let c = b + 1; c < 24; c++) for (let d = c + 1; d < 24; d++) t[(1 << a) | (1 << b) | (1 << c) | (1 << d)] = P.hand4([DECK[a], DECK[b], DECK[c], DECK[d]]).pts; return t; })();
// a strong total for these sixteen cards with the whole deal in view: swap pairs of cards, keeping swaps that help and, early on, some that do not
function cardBest(deal, rnd) {
  const bit = deal.map(c => 1 << DECK.indexOf(c)), L = P.CARD_LINES, of = Array.from({ length: 16 }, (_, i) => L.map((l, k) => l.includes(i) ? k : -1).filter(k => k >= 0));
  const UN = of.map(a => of.map(b => [...new Set([...a, ...b])]));
  const lineScore = (g, k) => HANDPTS[g[L[k][0]] | g[L[k][1]] | g[L[k][2]] | g[L[k][3]]]; let best = 0, bestG = null;
  for (let run = 0; run < 8; run++) { const g = shuffle(rnd, bit); let total = 0; for (let k = 0; k < 8; k++) total += lineScore(g, k);
    for (let it = 0, IT = 40000; it < IT; it++) { const i = Math.floor(rnd() * 16), j = Math.floor(rnd() * 16); if (i === j) continue;
      const ks = UN[i][j]; let was = 0, now = 0; for (const k of ks) was += lineScore(g, k); [g[i], g[j]] = [g[j], g[i]]; for (const k of ks) now += lineScore(g, k);
      const T = 12 * (1 - it / IT) + 0.05; if (now >= was || rnd() < Math.exp((now - was) / T)) { total += now - was; if (total > best) { best = total; bestG = g.slice(); } } else [g[i], g[j]] = [g[j], g[i]]; } }
  return { best, grid: bestG.map(b => DECK[Math.log2(b)]) };
}
const CARD_PAR = 0.6; // par as a share of the strong total. A player sees one card ahead, not the whole deal, so the full total is out of reach
function genCard(seed) { const rnd = rng(seed), deal = shuffle(rnd, DECK).slice(0, 16), { best, grid } = cardBest(deal, rnd);
  if (P.cardRead(grid).total !== best) throw new Error('card search disagrees with the rules: ' + seed);
  return { deal, best, par: Math.round(best * CARD_PAR) }; }

/* ================================================================== Split It */
function genSplit(seed) {
  for (let attempt = 0; attempt < 200; attempt++) { const rnd = rng(`${seed}:${attempt}`), k = 6 + Math.floor(rnd() * 5), raw = [];
    // corners placed in turn around a centre, each at its own distance: the outline never crosses itself
    for (let i = 0; i < k; i++) { const ang = (i + 0.15 + rnd() * 0.7) / k * Math.PI * 2, rad = rnd() < 0.22 ? 0.28 + rnd() * 0.2 : 0.55 + rnd() * 0.45; raw.push([Math.cos(ang) * rad, Math.sin(ang) * rad]); }
    const xs = raw.map(p => p[0]), ys = raw.map(p => p[1]), x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys), sc = 880 / Math.max(x1 - x0, y1 - y0);
    const pts = raw.map(([x, y]) => [Math.round(500 + (x - (x0 + x1) / 2) * sc), Math.round(500 + (y - (y0 + y1) / 2) * sc)]);
    if (P.polyArea(pts) < 230000 || new Set(pts.map(String)).size !== k) continue; // big enough to cut with a fingertip
    return { pts }; }
  throw new Error('no Split It shape for ' + seed);
}

/* ================================================================== all the days */
if (require.main === module) {
  const t0 = Date.now(), days = [];
  for (let d = 1; d <= DAYS; d++) days.push({ line: genLine('line:' + d), word: genWord('word:' + d), num: genNum('num:' + d), card: genCard('card:' + d), split: genSplit('split:' + d) });
  fs.writeFileSync(path.join(OUT, 'puzzles.js'), '/* Daily Puzzles: every day\'s five puzzles, made and checked by build/puzzles.js */\nwindow.OXBOW_PUZ=' + JSON.stringify({ day1: DAY1, days }) + ';\n');
  const lex = {}; for (const w of VALID) lex[w.length] = (lex[w.length] || '') + w;
  fs.writeFileSync(path.join(OUT, 'lex.js'), '/* The Word Board word list: words of two to seven letters, packed by length in alphabetical order. Sources and licenses: build/words/README.md */\nwindow.OXBOW_LEX=' + JSON.stringify(lex) + ';\n');
  const sz = f => Math.round(fs.statSync(path.join(OUT, f)).size / 1024);
  console.log(`${DAYS} days of puzzles in ${((Date.now() - t0) / 1000).toFixed(1)} s | puzzles.js ${sz('puzzles.js')} KB, lex.js ${sz('lex.js')} KB`);
  const avg = f => (days.reduce((a, d) => a + f(d), 0) / days.length).toFixed(1);
  console.log(`one line: ${avg(d => d.line.stops.length)} stops, ${avg(d => d.line.walls.length)} walls | word board: par ${avg(d => d.word.par)}, top ${avg(d => d.word.top.pts)}, ${avg(d => d.word.count)} plays | numbers: ${avg(d => d.num.sol.length)} steps | cards: best ${avg(d => d.card.best)}, par ${avg(d => d.card.par)} | split: ${avg(d => d.split.pts.length)} corners`);
}
module.exports = { genLine, genWord, genNum, genCard, genSplit, lineOther, wbPlays, numSolve, cardBest, rng, DECK, VALID, COMMON, SKIP, LETTERS, DAY1 };
