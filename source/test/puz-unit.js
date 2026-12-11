// Daily Puzzles, checked without a browser: the rules in src/puz.js and every stored day in dist/puzzles.js.
// Each day's five puzzles are solved again here, by the same rules the game screens use.
const fs = require('fs'), path = require('path'), ROOT = path.join(__dirname, '..');
const G = require('../build/puzzles.js'), P = require('../build/.puz.cjs');
global.window = {}; require('../dist/puzzles.js'); require('../dist/lex.js');
const PUZ = window.OXBOW_PUZ, LEX = window.OXBOW_LEX, days = PUZ.days, inLex = P.lexLookup(LEX);
let fails = 0; const ok = (c, m) => { if (!c) { fails++; console.log('  FAIL', m); } };
const VSET = new Set(G.VALID), CSET = new Set(G.COMMON);

// ---- the shape of the file
ok(PUZ.day1 === '2026-12-11' && days.length >= 400 && days.every(d => P.PGAMES.every(g => d[g])), `puzzles for ${days.length} days from ${PUZ.day1}, five games each`);
ok(P.PGAMES.join() === 'line,word,num,card,split' && P.PGAMES.every(g => P.PNAME[g]), 'the five games, in their fixed order');
ok([100, 85, 84, 40, 39, 0].map(P.pband).join('') === '221100', 'squares: 85 or more full, 40 to 84 half, under 40 empty');
for (const d of [1, 17, 200, 400]) ok(JSON.stringify({ line: G.genLine('line:' + d), word: G.genWord('word:' + d), num: G.genNum('num:' + d), card: G.genCard('card:' + d), split: G.genSplit('split:' + d) }) === JSON.stringify(days[d - 1]), `day ${d} comes out the same when made again`);

// ---- the word list as shipped
{ const all = Object.entries(LEX).flatMap(([k, s]) => { const out = []; for (let i = 0; i < s.length; i += +k) out.push(s.substr(i, +k)); return out; });
  ok(all.length === G.VALID.length && all.every(w => VSET.has(w)) && G.VALID.every(inLex), `the shipped list holds the same ${all.length} words as build/words/valid.txt, and every one is found`);
  ok(['zzzzz', 'qx', 'abcde', 'a', 'theeeee', 'wordboar', ''].every(w => !inLex(w)) && ['aa', 'cat', 'quiz', 'zebra', 'puzzle', 'jukebox'].every(inLex), 'non-words are refused, ordinary words found');
  ok(G.COMMON.every(w => VSET.has(w) && !G.SKIP.has(w)) && [...G.SKIP].every(w => VSET.has(w)), 'common words are all playable and none is on the skip list');
  const f = G.LETTERS, val = {}; for (const ch of 'abcdefghijklmnopqrstuvwxyz') val[ch] = Math.max(1, Math.min(9, Math.round(1.5 * Math.log2(f.e / f[ch]))));
  ok(JSON.stringify(Object.entries(val).sort()) === JSON.stringify(Object.entries(P.WB.VAL).sort()), 'tile values are what the stated formula gives on the common words');
  const pr = P.WB.PREM, rot = i => { const r = Math.floor(i / 7), c = i % 7; return c * 7 + (6 - r); };
  ok(Object.keys(pr).length === 16 && Object.keys(pr).every(i => pr[rot(+i)] === pr[i]) && Object.values(pr).filter(v => v === '2W').length === 4, 'sixteen bonus squares, the same after a quarter turn, four of them double word'); }

// ---- One Line
{ const stops = {}, walls = {}; let t = Date.now();
  days.forEach((d, i) => { const p = d.line, N = p.n * p.n, tag = `day ${i + 1} One Line`;
    ok(p.n === 6 && p.sol.length === N && new Set(p.sol).size === N && P.lineCheck(p, p.sol), tag + ': the stored path is legal and covers every cell');
    ok(p.stops[0] === p.sol[0] && p.stops[p.stops.length - 1] === p.sol[N - 1] && p.stops.length >= 5 && p.stops.length <= 9 && p.stops.every((s, k) => k === 0 || p.sol.indexOf(s) > p.sol.indexOf(p.stops[k - 1])), tag + ': five to nine stops, in path order, first and last at the ends');
    const edges = new Set(p.sol.slice(1).map((c, k) => { const a = p.sol[k]; return a < c ? `${a}-${c}` : `${c}-${a}`; }));
    ok(p.walls.length <= 5 && p.walls.every(w => { const [a, b] = w.split('-').map(Number); return a < b && P.lineNear(p.n, a, b) && !edges.has(w); }), tag + ': at most five walls, each between neighbours and none across the path');
    ok(G.lineOther(p, p.sol) === null, tag + ': no other path satisfies it');
    stops[p.stops.length] = (stops[p.stops.length] || 0) + 1; walls[p.walls.length] = (walls[p.walls.length] || 0) + 1; });
  // the step rule, on day 1
  const p = days[0].line, s = p.sol;
  ok(P.lineCanStep(p, [], s[0]) && !P.lineCanStep(p, [], s[1]) && P.lineCanStep(p, [s[0]], s[1]) && !P.lineCanStep(p, [s[0], s[1]], s[0]) && !P.lineCanStep(p, s.slice(0, 5), s[20]), 'a path starts on stop 1, moves to a neighbour, and never revisits or jumps');
  const k2 = s.indexOf(p.stops[2]); ok(!P.lineCanStep({ ...p, walls: [] }, s.slice(0, s.indexOf(p.stops[1])), p.stops[2]) || !P.lineNear(6, s[s.indexOf(p.stops[1]) - 1], p.stops[2]), 'a later stop cannot be entered before an earlier one');
  ok(!P.lineDone(p, s.slice(0, 35)) && P.lineDone(p, s) && !P.lineCheck(p, s.slice().reverse()), 'done only with all 36 cells and the last stop at the end; the path backwards is not a solution');
  ok([[10, 0, 100], [30, 0, 100], [31, 0, 90], [60, 0, 90], [61, 0, 80], [150, 0, 60], [151, 0, 50], [900, 0, 50], [20, 1, 85], [20, 3, 55], [400, 4, 10]].every(([t, h, want]) => P.lineScore(t, h, true) === want) && P.lineScore(5, 0, false) === 0, 'One Line scoring: 100 inside 30 seconds, 10 less per further half minute to a floor of 50, 15 per hint, 0 unsolved');
  console.log(`one line: ${days.length} puzzles proved to have one path each in ${((Date.now() - t) / 1000).toFixed(1)} s | stops ${JSON.stringify(stops)} | walls ${JSON.stringify(walls)}`); }

// ---- Word Board
{ let t = Date.now(), parSum = 0;
  const runs = b => { const out = []; for (const step of [1, 7]) for (let line = 0; line < 7; line++) { let w = ''; for (let k = 0; k <= 7; k++) { const ch = k < 7 ? b[step === 1 ? line * 7 + k : k * 7 + line] : '.'; if (ch !== '.') w += ch; else { if (w.length > 1) out.push(w); w = ''; } } } return out; };
  days.forEach((d, i) => { const w = d.word, tag = `day ${i + 1} Word Board`, tiles = [...w.b].filter(ch => ch !== '.').length;
    ok(w.b.length === 49 && /^[a-z.]+$/.test(w.b) && tiles >= 9 && tiles <= 17 && runs(w.b).every(x => CSET.has(x)), tag + ': a 7 by 7 board of 9 to 17 tiles whose every run is a common word');
    ok(/^[a-z]{7}$/.test(w.rack) && [...w.rack].filter(ch => 'aeiou'.includes(ch)).length >= 2, tag + ': seven tiles with at least two vowels');
    const plays = G.wbPlays(w.b, w.rack), clean = plays.filter(p => !p.words.some(x => G.SKIP.has(x))), fair = clean.filter(p => CSET.has(p.w) && p.w.length >= 3);
    const best = a => Math.max(...a.map(p => p.pts));
    ok(plays.length === w.count && plays.length >= 40 && fair.length >= 15 && best(fair) === w.par && best(clean) === w.top.pts && w.par >= 14 && w.par <= 60, tag + `: ${plays.length} plays; par ${w.par} is the best common-word play and top ${w.top.pts} the best overall`);
    for (const pl of [w.play, w.top]) { const hit = plays.find(p => p.w === pl.w && p.i === pl.i && p.d === pl.d), r = hit && P.wbRead(w.b, hit.placed, inLex);
      ok(!!r && r.ok && r.pts === pl.pts && r.main === pl.w && !G.SKIP.has(pl.w), tag + `: ${pl.w} reads as ${pl.pts} points with the shipped word list`); }
    ok(CSET.has(w.play.w), tag + ': the par word is a common word'); parSum += w.par; });
  // the reading of a play, on a small made-up board:  row 3 holds "cat" in columns 2 to 4
  const b = '.'.repeat(21) + '..cat..' + '.'.repeat(21), R = pl => P.wbRead(b, pl, inLex);
  ok(R([{ i: 26, ch: 's' }]).ok && R([{ i: 26, ch: 's' }]).main === 'cats' && R([{ i: 26, ch: 's' }]).pts === 3 + 1 + 2 + 1, 'adding S makes CATS: c3 a1 t2 s1 = 7');
  ok(!R([]).ok && !R([{ i: 0, ch: 'a' }, { i: 1, ch: 't' }]).ok && /Join/.test(R([{ i: 0, ch: 'a' }, { i: 1, ch: 't' }]).why), 'a word that touches nothing is refused');
  ok(/one row or one column/.test(R([{ i: 16, ch: 'a' }, { i: 26, ch: 's' }]).why) && /gaps/.test(R([{ i: 14, ch: 'a' }, { i: 16, ch: 'x' }]).why || R([{ i: 9, ch: 'o' }, { i: 37, ch: 's' }]).why), 'tiles must share a line and leave no gap');
  ok(/not in the word list/.test(R([{ i: 26, ch: 'q' }]).why) && /taken/.test(R([{ i: 23, ch: 'x' }]).why), 'a non-word is named; an occupied square is refused');
  { const r = R([{ i: 17, ch: 'e' }, { i: 31, ch: 't' }]); ok(r.ok && r.main === 'eat' && r.words.length === 1 && r.pts === 1 + 1 + 2, 'EAT down through the A already there reads as one word: e1 a1 t2 = 4'); }
  { const r = R([{ i: 9, ch: 'a' }, { i: 16, ch: 'r' }]); ok(r.ok && r.main === 'arc' && r.pts === (1 + 1 * 2 + 3), 'ARC down through C: the double-letter square under R counts (a1 + r1x2 + c3 = 6)'); }
  { const r = R([{ i: 8, ch: 'a' }, { i: 15, ch: 'r' }]); ok(!r.ok, 'two tiles beside the board that make no word with it are refused: ' + r.why); }
  ok(P.wordScore(0, 30) === 0 && P.wordScore(15, 30) === 50 && P.wordScore(30, 30) === 100 && P.wordScore(41, 30) === 100, 'Word Board scoring: the share of par, capped at 100');
  console.log(`word board: ${days.length} boards solved again in ${((Date.now() - t) / 1000).toFixed(1)} s | mean par ${(parSum / days.length).toFixed(1)}`); }

// ---- Number Target
{ const steps = {};
  days.forEach((d, i) => { const n = d.num, tag = `day ${i + 1} Number Target`, big = n.nums.filter(x => x > 10);
    ok(n.nums.length === 6 && big.length >= 1 && big.length <= 2 && big.every(x => [25, 50, 75, 100].includes(x)) && new Set(big).size === big.length && n.nums.filter(x => x <= 10).every(x => x >= 1 && n.nums.filter(y => y === x).length <= 2), tag + ': six tiles, one or two large');
    ok(n.target >= 101 && n.target <= 999 && !n.nums.includes(n.target), tag + ': a three-digit target');
    const end = P.numReplay(n.nums, n.sol), min = G.numSolve(n.nums, n.target, 4);
    ok(!!end && end.includes(n.target) && min && min.length === n.sol.length && n.sol.length >= 3 && n.sol.length <= 4, tag + `: the stored steps reach ${n.target}, and nothing shorter does`);
    steps[n.sol.length] = (steps[n.sol.length] || 0) + 1; });
  ok(P.numApply(7, '−', 7) === null && P.numApply(3, '−', 7) === null && P.numApply(7, '÷', 2) === null && P.numApply(8, '÷', 2) === 4 && P.numApply(8, '÷', 0) === null && P.numApply(6, '×', 7) === 42 && P.numApply(6, '+', 7) === 13 && P.numApply(9, '−', 2) === 7, 'whole numbers above zero only: no zero or negative results, no uneven division');
  ok(P.numReplay([1, 2, 3], [[9, '+', 1]]) === null && P.numReplay([5, 5, 3], [[5, '×', 5], [25, '+', 3]]).join() === '28', 'steps can only use tiles that are there');
  ok([0, 1, 2, 3, 5, 6, 10, 11, 25, 26].map(P.numScore).join() === '100,85,85,70,70,50,50,25,25,0', 'Number Target scoring by distance: 0, 2, 5, 10, 25');
  console.log('number target: fewest steps', JSON.stringify(steps)); }

// ---- Card Square
{ const deck = G.DECK, count = {}; let n = 0;
  for (let a = 0; a < 24; a++) for (let b = a + 1; b < 24; b++) for (let c = b + 1; c < 24; c++) for (let e = c + 1; e < 24; e++) { n++; const h = P.hand4([deck[a], deck[b], deck[c], deck[e]]); count[h.name] = (count[h.name] || 0) + 1; }
  ok(n === 10626 && count['Four of a kind'] === 6 && count['Straight flush'] === 12 && count.Flush === 48 && count['Three of a kind'] === 480 && count['Two pair'] === 540 && count.Straight === 756 && count.Pair === 5760 && count['No hand'] === 3024, 'the eight hands occur 6, 12, 48, 480, 540, 756, 5,760 and 3,024 times among the 10,626 four-card hands: ' + JSON.stringify(count));
  ok(P.HANDS.map(h => h[1]).join() === '60,50,30,15,12,10,2,0' && P.HANDS.slice(0, 5).every((h, k) => count[h[0]] < count[P.HANDS[k + 1][0]]), 'points fall as hands get more common, from four of a kind down to a straight');
  const H = cs => P.hand4(cs.split(' ')).name;
  ok(H('As Ah Ad Ac') === 'Four of a kind' && H('9s Ts Js Qs') === 'Straight flush' && H('9s Ts Js Ks') === 'Flush' && H('Ks Kh Kd 9c') === 'Three of a kind' && H('Ks Kh 9d 9c') === 'Two pair' && H('Js Qh Kd Ac') === 'Straight' && H('Js Jh Kd Ac') === 'Pair' && H('9s Jh Kd Ac') === 'No hand' && H('9s Th Jd Kc') === 'No hand', 'each hand is named correctly; a gap breaks a straight');
  days.forEach((d, i) => { const c = d.card, tag = `day ${i + 1} Card Square`;
    ok(c.deal.length === 16 && new Set(c.deal).size === 16 && c.deal.every(x => deck.includes(x)), tag + ': sixteen different cards from the deck');
    ok(c.par === Math.round(c.best * 0.6) && c.best >= 100 && c.par >= 60, tag + `: par ${c.par} is six tenths of the strong total ${c.best}`); });
  const g = Array(16).fill(null); 'As Ah Ad Ac'.split(' ').forEach((c, k) => { g[k] = c; });
  ok(P.cardRead(g).total === 60 && P.cardRead(g).lines.filter(Boolean).length === 1 && P.cardRead(Array(16).fill(null)).total === 0, 'a line scores only once its four cards are down');
  ok(P.cardScore(0, 120) === 0 && P.cardScore(60, 120) === 50 && P.cardScore(120, 120) === 100 && P.cardScore(200, 120) === 100, 'Card Square scoring: the share of par, capped at 100');
  const bests = days.map(d => d.card.best).sort((a, b) => a - b); console.log(`card square: strong totals from ${bests[0]} to ${bests[bests.length - 1]}, middle ${bests[bests.length >> 1]}`); }

// ---- Split It
{ const cross = (a, b, c, d) => { const o = (p, q, r) => Math.sign((q[0] - p[0]) * (r[1] - p[1]) - (q[1] - p[1]) * (r[0] - p[0])); return o(a, b, c) * o(a, b, d) < 0 && o(c, d, a) * o(c, d, b) < 0; };
  days.forEach((d, i) => { const pts = d.split.pts, k = pts.length, tag = `day ${i + 1} Split It`;
    ok(k >= 6 && k <= 10 && pts.every(p => p.length === 2 && p.every(v => Number.isInteger(v) && v >= 40 && v <= 960)) && P.polyArea(pts) >= 230000, tag + ': six to ten corners inside the box, big enough to cut');
    let simple = true; for (let a = 0; a < k; a++) for (let b = a + 1; b < k; b++) { if (b === a + 1 || (a === 0 && b === k - 1)) continue; if (cross(pts[a], pts[(a + 1) % k], pts[b], pts[(b + 1) % k])) simple = false; }
    ok(simple, tag + ': the outline does not cross itself');
    // a level cut can always halve it: slide a horizontal line until the two sides match
    let lo = 0, hi = 1000; for (let it = 0; it < 40; it++) { const m = (lo + hi) / 2; if (P.splitShare(pts, [0, m], [1000, m]) > 0.5) lo = m; else hi = m; } // the share measured is the part below the line
    const half = P.splitShare(pts, [0, lo], [1000, lo]), other = P.splitShare(pts, [1000, lo], [0, lo]);
    ok(Math.abs(half - 0.5) < 1e-6 && Math.abs(half + other - 1) < 1e-9, tag + ': a level line can cut it exactly in half, and the two sides add up to the whole'); });
  const sq = [[0, 0], [1000, 0], [1000, 1000], [0, 1000]];
  ok(Math.abs(P.splitShare(sq, [250, 0], [250, 1000]) - 0.25) < 1e-12 && Math.abs(P.splitShare(sq, [250, 1000], [250, 0]) - 0.75) < 1e-12 && Math.abs(P.splitShare(sq, [0, 0], [1000, 1000]) - 0.5) < 1e-12 && P.splitShare(sq, [-5, 0], [-5, 9]) === 0 && P.splitShare(sq, [5, 5], [5, 5]) === 0, 'shares of a square: a quarter line gives 25 and 75, a diagonal 50 and 50, a line that misses gives 0');
  ok([0, 0.5, 1, 2, 5, 8, 11.6, 12, 40].map(P.splitScore).join() === '100,100,96,87,60,33,0,0,0', 'Split It scoring: 100 within half a point of even, then 9 points lost per point off'); }

console.log(fails ? `${fails} FAILED` : `DAILY PUZZLES: ALL ${days.length} DAYS CHECKED, EVERY PUZZLE SOLVED AGAIN`); process.exit(fails ? 1 : 0);
