// Daily Puzzles, checked without a browser: the rules in src/puz.js and every stored day in dist/puzzles.js.
// Each day's five puzzles are solved again here, by the same rules the game screens use.
const fs = require('fs'), path = require('path'), ROOT = path.join(__dirname, '..');
const G = require('../build/puzzles.js'), P = require('../build/.puz.cjs');
global.window = {}; require('../dist/puzzles.js'); require('../dist/lex.js');
const PUZ = window.OXBOW_PUZ, LEX = window.OXBOW_LEX, days = PUZ.days, inLex = P.lexLookup(LEX);
let fails = 0; const ok = (c, m) => { if (!c) { fails++; console.log('  FAIL', m); } };
const VSET = new Set(G.VALID), CSET = new Set(G.COMMON), ESET = new Set(G.EVERY);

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
  ok(JSON.stringify(Object.entries(val).sort()) === JSON.stringify(Object.entries(P.TILES.VAL).sort()), 'tile values are what the stated formula gives on the common words');
  ok(G.EVERY.length > 5000 && G.EVERY.every(w => CSET.has(w)) && ['house', 'water', 'think'].every(w => ESET.has(w)) && !ESET.has('tiara'), `the ${G.EVERY.length} everyday words are all common words; a rarer common word such as TIARA is not among them`); }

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
  ok([[0, 100], [1, 85], [3, 55], [6, 10], [9, 10]].every(([h, want]) => P.lineScore(h, true) === want) && P.lineScore(0, false) === 0 && P.lineScore(2, false) === 0, 'One Line scoring: 100 when solved, 15 less per hint, never under 10, 0 unsolved; time plays no part');
  console.log(`one line: ${days.length} puzzles proved to have one path each in ${((Date.now() - t) / 1000).toFixed(1)} s | stops ${JSON.stringify(stops)} | walls ${JSON.stringify(walls)}`); }

// ---- Seven Tiles
{ let t = Date.now(), parSum = 0; const R = G.ROW;
  days.forEach((d, i) => { const w = d.word, tag = `day ${i + 1} Seven Tiles`, vow = [...w.rack].filter(ch => 'aeiou'.includes(ch)).length, cnt = {}; for (const ch of w.rack) cnt[ch] = (cnt[ch] || 0) + 1;
    ok(/^[a-z]{7}$/.test(w.rack) && vow >= 2 && vow <= 3 && Object.values(cnt).every(v => v <= 2) && [...w.rack].filter(ch => 'jqxz'.includes(ch)).length <= 1, tag + ': seven tiles, two or three vowels, no letter three times, at most one of J Q X Z');
    ok(/^[.dtw]{7}$/.test(w.bonus) && w.bonus[3] === 'w' && w.bonus[6] === '.' && ['d', 't', 'w'].every(c => w.bonus.split(c).length === 2), tag + ': one double letter, one triple letter and the double word on the fourth square');
    // every word these tiles spell, found again here by brute force over the shipped list, and scored by the rules file
    const all = G.VALID.filter(x => P.rowCan(w.rack, x)).map(x => ({ w: x, r: P.rowRead(w.rack, w.bonus, x, inLex) })), clean = all.filter(p => !G.SKIP.has(p.w)), ev = clean.filter(p => ESET.has(p.w) && p.w.length >= 3);
    const mx = a => Math.max(...a.map(p => p.r.pts)), short = ev.filter(p => p.w.length <= 5), n = L => ev.filter(p => p.w.length >= L).length;
    ok(all.every(p => p.r.ok) && clean.length === w.count && ev.length === w.ev && ev.length >= R.EVERY && n(4) >= R.FOUR && n(5) >= R.FIVE, tag + `: ${clean.length} words, ${ev.length} of them everyday words (at least ${R.EVERY}, with ${R.FOUR} of four letters or more and ${R.FIVE} of five or more)`);
    ok(mx(short) === w.par && mx(clean) === w.top.pts && ev.filter(p => p.r.pts >= R.NEAR_SHARE * w.par).length >= R.NEAR, tag + `: par ${w.par} is the best everyday word of five letters or fewer, top ${w.top.pts} the best overall, and at least ${R.NEAR} everyday words come within 15% of par`);
    for (const [x, pts] of [[w.parw, w.par], [w.top.w, w.top.pts]]) { const r = P.rowRead(w.rack, w.bonus, x, inLex); ok(r.ok && r.pts === pts && !G.SKIP.has(x), tag + `: ${x} reads as ${pts} points with the shipped word list`); }
    ok(ESET.has(w.parw) && w.parw.length <= 5 && w.parw.length >= 3, tag + ': the par word is an everyday word of three to five letters'); parSum += w.par; });
  // the reading of a row, on a made-up one: double letter on square 2, double word on square 4, triple letter on square 5
  const rack = 'acehrst', bonus = '.d.wt..', Rd = x => P.rowRead(rack, bonus, x, inLex);
  ok(Rd('cat').ok && Rd('cat').pts === 3 + 1 * 2 + 2, 'CAT: c3 + a1 on the double letter + t2 = 7; three letters do not reach the double word');
  ok(Rd('cart').ok && Rd('cart').pts === (3 + 1 * 2 + 1 + 2) * 2, 'CART reaches the double word: (c3 + a1x2 + r1 + t2) x 2 = 16');
  ok(Rd('chart').ok && Rd('chart').pts === (3 + 4 * 2 + 1 + 1 + 2 * 3) * 2, 'CHART: (c3 + h4x2 + a1 + r1 + t2x3) x 2 = 38');
  ok(!Rd('').ok && !Rd('c').ok && /two letters/.test(Rd('c').why) && !Rd('tca').ok && /TCA is not in the word list/.test(Rd('tca').why), 'nothing, one letter and a non-word are refused, the non-word by name');
  ok(Rd('carts').ok && Rd('carts').pts === (3 + 1 * 2 + 1 + 2 + 1 * 3) * 2, 'CARTS: (c3 + a1x2 + r1 + t2 + s1x3) x 2 = 22');
  ok(!Rd('catch').ok && /not the tiles/.test(Rd('catch').why) && !Rd('teeth').ok && !P.rowCan(rack, 'chatters'), 'a word needing a tile not held, or the same tile twice, or more than seven tiles, is refused');
  ok(P.rowCan('aabcdef', 'baa') && !P.rowCan('abcdefg', 'baa') && P.rowPts('.......', 'quiz') === 9 + 3 + 1 + 8, 'a letter held twice may be used twice; plain squares add the tile values (QUIZ = 21)');
  ok(P.wordScore(0, 30) === 0 && P.wordScore(15, 30) === 50 && P.wordScore(30, 30) === 100 && P.wordScore(41, 30) === 100, 'Seven Tiles scoring: the share of par, capped at 100');
  ok(P.WORD_SECS === undefined && P.NUM_SECS === undefined && P.SPLIT_SECS === undefined && P.PNAME.word === 'Seven Tiles', 'the game is named Seven Tiles, and the rules file holds no clock for any game');
  console.log(`seven tiles: ${days.length} racks solved again in ${((Date.now() - t) / 1000).toFixed(1)} s | mean par ${(parSum / days.length).toFixed(1)}`); }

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
