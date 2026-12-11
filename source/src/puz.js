/* Daily Puzzles: the rules of the five games, with no screen code. The build script that makes each day's puzzles, the game screens
   and the tests all use these same functions, so a puzzle is checked by the rules it will be played under.

   The five games, always in this order:
     line   One Line        draw one path through every cell, passing the numbered stops in order
     word   Word Board      a part-filled board, seven tiles and a clock: place the best-scoring word
     num    Number Target   six number tiles and a target: combine them to hit it or land close
     card   Card Square     sixteen cards arrive one at a time; every row and column scores as a four-card hand
     split  Split It        cut a shape into two equal halves with one straight line

   Every game is worth 0 to 100 points, so a day is worth 500. */
export const PGAMES = ['line', 'word', 'num', 'card', 'split'];
export const PNAME = { line: 'One Line', word: 'Word Board', num: 'Number Target', card: 'Card Square', split: 'Split It' };
export const WORD_SECS = 45, NUM_SECS = 60, SPLIT_SECS = 30; // the three clocks
export const pband = s => s >= 85 ? 2 : s >= 40 ? 1 : 0; // the same three squares as the trivia run

/* ------------------------------------------------------------------ One Line
   A puzzle is { n, stops, walls, sol }: an n by n grid of cells numbered row by row from 0; stops are the numbered cells in order;
   walls are blocked edges written "a-b" with a < b; sol is the one path that works. A path starts on the first stop, moves between
   side-by-side cells, never crosses a wall, never visits a cell twice, reaches the stops in order and ends on the last stop having
   covered every cell. */
export const lineNear = (n, a, b) => { const d = Math.abs(a - b); return d === n || (d === 1 && Math.floor(a / n) === Math.floor(b / n)); };
export const lineWall = (p, a, b) => p.walls.includes(a < b ? `${a}-${b}` : `${b}-${a}`);
// may the path, as it stands, step onto cell c?
export function lineCanStep(p, path, c) {
  if (!path.length) return c === p.stops[0];
  const head = path[path.length - 1], cells = p.n * p.n;
  if (c < 0 || c >= cells || !lineNear(p.n, head, c) || lineWall(p, head, c) || path.includes(c)) return false;
  const k = p.stops.indexOf(c);
  if (k < 0) return true;
  if (k === p.stops.length - 1) return path.length === cells - 1; // the last stop is where the line ends
  return p.stops.slice(0, k).every(s => path.includes(s)) && p.stops.filter(s => path.includes(s)).length === k;
}
export const lineDone = (p, path) => path.length === p.n * p.n && path[path.length - 1] === p.stops[p.stops.length - 1];
// is this whole path legal and complete? (used on the stored answer, and on a finished game)
export function lineCheck(p, path) { const sofar = []; for (const c of path) { if (!lineCanStep(p, sofar, c)) return false; sofar.push(c); } return lineDone(p, sofar); }
// solved: 100 inside half a minute, then 10 less for each further half minute down to 50; each hint costs 15. Not solved: nothing.
export function lineScore(secs, hints, solved) { if (!solved) return 0; const t = secs <= 30 ? 100 : Math.max(50, 100 - 10 * Math.ceil((secs - 30) / 30)); return Math.max(10, t - 15 * (hints || 0)); }

/* ------------------------------------------------------------------ Word Board
   A 7 by 7 board, part filled, and a rack of seven tiles. A play puts one or more rack tiles in a single row or column so that they
   make one unbroken word with the letters already there, touching at least one of them; every other word the new tiles complete must
   be a word too. Tile values and bonus squares are this game's own (see WB below): the values come from how often each letter turns up
   in common English words, and the bonus squares sit in a pattern made for this board. Bonus squares count only under a new tile. */
export const WB = { N: 7,
  // rarer letter, bigger number: 1.5 x log2(how often e appears / how often the letter appears) in the 17,773 common words of two to
  // seven letters (build/words/common.txt), rounded and kept between 1 and 9. test/puz-unit.js recomputes the table from that file.
  VAL: { a: 1, e: 1, i: 1, r: 1, s: 1, d: 2, l: 2, n: 2, o: 2, t: 2, c: 3, g: 3, m: 3, p: 3, u: 3, b: 4, f: 4, h: 4, y: 4, k: 5, v: 5, w: 5, j: 8, x: 8, z: 8, q: 9 },
  // 2L and 3L multiply the tile; 2W doubles the word. Sixteen squares in a four-way pattern made for a 7 by 7 board:
  // triple letter in the corners, double word one step in from each corner, double letter at the middle of each edge and around the centre
  PREM: { 0: '3L', 6: '3L', 42: '3L', 48: '3L', 8: '2W', 12: '2W', 36: '2W', 40: '2W', 3: '2L', 21: '2L', 27: '2L', 45: '2L', 16: '2L', 18: '2L', 30: '2L', 32: '2L' } };
// read a set of newly placed tiles, [{ i, ch }], against a board string ('.' for empty). isWord says whether a string is a word.
export function wbRead(board, placed, isWord) {
  const N = WB.N, bad = why => ({ ok: false, why, pts: 0, words: [] });
  if (!placed.length) return bad('Place a tile');
  const at = new Map(placed.map(t => [t.i, t.ch]));
  if (at.size !== placed.length || placed.some(t => board[t.i] !== '.')) return bad('That square is taken');
  const L = i => at.get(i) || (board[i] !== '.' ? board[i] : ''), row = i => Math.floor(i / N), col = i => i % N;
  const rows = new Set(placed.map(t => row(t.i))), cols = new Set(placed.map(t => col(t.i)));
  if (rows.size > 1 && cols.size > 1) return bad('Keep the tiles in one row or one column');
  // the run of letters through cell i in one direction (step 1 across, N down)
  const run = (i, step) => { let a = i, b = i; const same = (x, y) => step === 1 ? row(x) === row(y) : true;
    while (a - step >= 0 && same(a - step, i) && L(a - step)) a -= step; while (b + step < N * N && same(b + step, i) && L(b + step)) b += step;
    const cells = []; for (let c = a; c <= b; c += step) cells.push(c); return cells; };
  const first = placed[0].i;
  let step = rows.size === 1 && cols.size === 1 ? (run(first, 1).length >= run(first, N).length ? 1 : N) : rows.size === 1 ? 1 : N;
  const main = run(first, step);
  if (placed.some(t => !main.includes(t.i))) return bad('Leave no gaps between the tiles');
  if (main.length < 2) return bad('A word needs at least two letters');
  const lines = [main]; for (const t of placed) { const x = run(t.i, step === 1 ? N : 1); if (x.length > 1) lines.push(x); }
  if (!lines.some(cells => cells.some(c => !at.has(c)))) return bad('Join the letters already on the board');
  const words = lines.map(cells => { let pts = 0, mult = 1; for (const c of cells) { const pr = at.has(c) ? WB.PREM[c] : null; pts += WB.VAL[L(c)] * (pr === '2L' ? 2 : pr === '3L' ? 3 : 1); if (pr === '2W') mult *= 2; } return { w: cells.map(L).join(''), pts: pts * mult, cells }; });
  const wrong = words.find(x => !isWord(x.w));
  if (wrong) return { ok: false, why: `${wrong.w.toUpperCase()} is not in the word list`, pts: 0, words };
  return { ok: true, pts: words.reduce((a, x) => a + x.pts, 0), words, main: words[0].w };
}
// points for the game: the share of par reached, where par is the best play whose main word is a common one
export const wordScore = (pts, par) => Math.max(0, Math.min(100, Math.round(100 * pts / par)));
// the word list arrives as one string per length, the words packed end to end in alphabetical order
export function lexLookup(LEX) { return w => { const s = LEX[w.length]; if (!s) return false; const k = w.length; let lo = 0, hi = s.length / k - 1; while (lo <= hi) { const m = (lo + hi) >> 1, x = s.substr(m * k, k); if (x === w) return true; if (x < w) lo = m + 1; else hi = m - 1; } return false; }; }

/* ------------------------------------------------------------------ Number Target
   Six number tiles and a target. Any two tiles combine with + − × ÷ into one new tile; whole numbers above zero only, so a subtraction
   must leave something and a division must come out even. The tile closest to the target counts. */
export function numApply(a, op, b) {
  if (op === '+') return a + b; if (op === '×') return a * b;
  if (op === '−') return a > b ? a - b : null;
  if (op === '÷') return b > 0 && a % b === 0 ? a / b : null;
  return null;
}
export const NUM_OPS = ['+', '−', '×', '÷'];
export const numScore = d => d === 0 ? 100 : d <= 2 ? 85 : d <= 5 ? 70 : d <= 10 ? 50 : d <= 25 ? 25 : 0;
// replay a list of steps, [[a, op, b], ...], from the starting tiles; returns the tiles left, or null if a step is not possible
export function numReplay(nums, steps) { const t = nums.slice(); for (const [a, op, b] of steps) { const i = t.indexOf(a); if (i < 0) return null; t.splice(i, 1); const j = t.indexOf(b); if (j < 0) return null; t.splice(j, 1); const v = numApply(a, op, b); if (v == null) return null; t.push(v); } return t; }

/* ------------------------------------------------------------------ Card Square
   The deck is the 24 cards from nine to ace in four suits. Sixteen of them are dealt one at a time into a 4 by 4 square. Each of the
   four rows and four columns then scores as a four-card hand. The points follow how rare each hand is among all 10,626 four-card
   hands from this deck (counted in test/puz-unit.js): four of a kind 6, straight flush 12, flush 48, three of a kind 480,
   two pair 540, straight 756, a pair 5,760, nothing 3,024. A card is written rank then suit: 9 T J Q K A and s h d c. */
export const RANKS = '9TJQKA', SUITS = 'shdc';
export const HANDS = [['Four of a kind', 60], ['Straight flush', 50], ['Flush', 30], ['Three of a kind', 15], ['Two pair', 12], ['Straight', 10], ['Pair', 2], ['No hand', 0]];
export function hand4(cards) {
  const r = cards.map(c => RANKS.indexOf(c[0])).sort((a, b) => a - b), flush = cards.every(c => c[1] === cards[0][1]);
  const count = {}; for (const x of r) count[x] = (count[x] || 0) + 1; const groups = Object.values(count).sort((a, b) => b - a);
  const straight = groups.length === 4 && r[3] - r[0] === 3;
  const k = groups[0] === 4 ? 0 : straight && flush ? 1 : flush ? 2 : groups[0] === 3 ? 3 : groups[0] === 2 && groups[1] === 2 ? 4 : straight ? 5 : groups[0] === 2 ? 6 : 7;
  return { k, name: HANDS[k][0], pts: HANDS[k][1] };
}
export const CARD_LINES = [[0, 1, 2, 3], [4, 5, 6, 7], [8, 9, 10, 11], [12, 13, 14, 15], [0, 4, 8, 12], [1, 5, 9, 13], [2, 6, 10, 14], [3, 7, 11, 15]];
// the eight lines of a square (an array of 16 cards, or null where empty): a line scores once all four cards are down
export function cardRead(grid) { const lines = CARD_LINES.map(l => l.every(i => grid[i]) ? hand4(l.map(i => grid[i])) : null); return { lines, total: lines.reduce((a, h) => a + (h ? h.pts : 0), 0) }; }
export const cardScore = (total, par) => Math.max(0, Math.min(100, Math.round(100 * total / par)));

/* ------------------------------------------------------------------ Split It
   A shape is a list of corner points in a 1,000 by 1,000 box. The player draws one straight line; the share of the shape's area on
   each side of the line is measured, and the nearer the two are to equal the better. */
const shoelace = pts => { let a = 0; for (let i = 0; i < pts.length; i++) { const [x1, y1] = pts[i], [x2, y2] = pts[(i + 1) % pts.length]; a += x1 * y2 - x2 * y1; } return a / 2; };
export const polyArea = pts => Math.abs(shoelace(pts));
// the part of the polygon on the left of the line from a to b (a half-plane cut: correct for dented shapes too, as areas)
function clipLeft(pts, a, b) { const side = p => (b[0] - a[0]) * (p[1] - a[1]) - (b[1] - a[1]) * (p[0] - a[0]), out = [];
  for (let i = 0; i < pts.length; i++) { const p = pts[i], q = pts[(i + 1) % pts.length], sp = side(p), sq = side(q);
    if (sp >= 0) out.push(p);
    if ((sp > 0 && sq < 0) || (sp < 0 && sq > 0)) { const t = sp / (sp - sq); out.push([p[0] + t * (q[0] - p[0]), p[1] + t * (q[1] - p[1])]); } }
  return out; }
// the share of the shape, from 0 to 1, lying to the left of the line through a and b
export function splitShare(pts, a, b) { if (a[0] === b[0] && a[1] === b[1]) return 0; const part = clipLeft(pts, a, b); return part.length < 3 ? 0 : Math.min(1, Math.abs(shoelace(part)) / polyArea(pts)); }
// the two parts as outlines, for drawing: [left of the line, right of the line]
export const splitHalves = (pts, a, b) => [clipLeft(pts, a, b), clipLeft(pts, b, a)];
// off is how many percentage points the bigger part is above 50
export const splitScore = off => off <= 0.5 ? 100 : Math.max(0, Math.round(100 - 9 * (off - 0.5)));
