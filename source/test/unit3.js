// Process Of Elimination: every puzzle is solved again here with separate code, by trying every possibility, and must have exactly one
// answer, the one the round marks as correct. Also checks the wording basics and the spread of answers.
const path = require('path'), esbuild = require('esbuild'), ROOT = path.join(__dirname, '..');
esbuild.buildSync({ entryPoints: [path.join(ROOT, 'src/logic.js')], bundle: true, format: 'cjs', platform: 'node', outfile: path.join(ROOT, 'test/.logic.cjs'), logLevel: 'error' });
const { LOGIC, logicRound, logicIds } = require('./.logic.cjs');
let fails = 0, total = 0; const ok = (c, m) => { if (!c) { fails++; if (fails < 20) console.log('FAIL', m); } };
const perms = a => a.length < 2 ? [a] : a.flatMap((x, i) => perms([...a.slice(0, i), ...a.slice(i + 1)]).map(p => [x, ...p]));
const DAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];
// each solver returns the list of answers (as option indexes or option text) that are consistent with the clues
const SOLVE = {
  liar: ({ S, one }) => [0, 1, 2].filter(c => { let t = 0; for (const [about, says] of S) if ((about === c) === says) t++; return t === (one ? 1 : S.length - 1); }),
  order: ({ clues, ask }) => [...new Set(perms([0, 1, 2, 3]).filter(pos => clues.every(([k, a, b]) => k === 'b' ? pos[a] < pos[b] : k === 'j' ? pos[a] - pos[b] === 1 : k === 'n' ? pos[a] !== b : Math.abs(pos[a] - pos[b]) !== 1)).map(pos => pos.indexOf(ask)))],
  scale: ({ clues, ask }) => [...new Set(perms([1, 2, 3, 4]).filter(w => clues.every(c => c[0] === 'h' ? w[c[1]] > w[c[2]] : c[0] === 'd' ? w[c[1]] === w[c[2]] * 2 : c[0] === 's' ? w[c[1]] + w[c[2]] === c[3] : c[0] === 'e' ? w[c[1]] + w[c[2]] === w[c[3]] + w[c[4]] : w[c[1]] + w[c[2]] > w[c[3]] + w[c[4]])).map(w => w[ask] - 1))],
  grid: ({ clues, ask }) => [...new Set(perms([0, 1, 2]).filter(own => clues.every(c => c[0] === 'n' ? own[c[1]] !== c[2] : (own[c[1]] === c[2]) === (own[c[3]] === c[4]))).map(own => own.indexOf(ask)))],
  digits: ({ clues }) => { const out = []; for (let v = 10; v <= 99; v++) { const t = Math.trunc(v / 10), o = v % 10; if (clues.every(([k, x]) => k === 's' ? t + o === x : k === 'p' ? t * o === x : k === 'd' ? t - o === x : k === 'o' ? (v % 2 === 1) === x : k === 'm' ? v % x === 0 : k === 'r' ? o * 10 + t - v === x : (v > 50) === x)) out.push(String(v)); } return out; },
  days: ({ given, known, asked }) => { const out = []; for (let today = 0; today < 7; today++) if ((((today + given) % 7) + 7) % 7 === known) out.push(DAYS[(((today + asked) % 7) + 7) % 7]); return out; },
};
const seenText = new Set();
for (const kind of LOGIC) {
  const rounds = logicIds(kind).map(logicRound).filter(Boolean), pos = {}; total += rounds.length;
  ok(rounds.length >= 80 && rounds.length === logicIds(kind).length, `${kind}: every listed id is a puzzle, and there are plenty (${rounds.length})`);
  for (const r of rounds) {
    const sol = SOLVE[kind](r.check), right = r.choices[r.correct].t;
    ok(sol.length === 1, `${r.id}: exactly one answer fits (${sol.length})`);
    ok(typeof sol[0] === 'number' ? sol[0] === r.correct : sol[0] === right, `${r.id}: the marked answer is the one that fits (${sol[0]} vs ${right})`);
    ok(r.mode === 'logic' && r.engine === 'lang' && r.clues.length >= 1 && r.clues.length <= 4 && r.hints.length === 2 && r.explain.startsWith(right.replace(/ kg$/, '')) && new Set(r.choices.map(c => c.t)).size === r.choices.length, `${r.id}: well formed`);
    ok(!/undefined|NaN|null/.test(JSON.stringify([r.prompt, r.clues, r.explain, r.hints, r.choices])), `${r.id}: no holes in the wording`);
    const sig = r.prompt + '|' + r.clues.join('|'); ok(!seenText.has(sig), `${r.id}: not a repeat of another puzzle`); seenText.add(sig);
    ok(logicRound(r.id).explain === r.explain, `${r.id}: the same puzzle every time`);
    pos[r.correct] = (pos[r.correct] || 0) + 1;
  }
  const share = Object.values(pos).map(v => v / rounds.length); ok(Math.max(...share) < 0.5, `${kind}: no answer position holds half the answers (${JSON.stringify(pos)})`);
  console.log(kind.padEnd(7), String(rounds.length).padStart(4), 'puzzles, each with exactly one answer; answer positions', JSON.stringify(pos));
}
ok(logicRound('q:liar:x') === null && logicRound('q:nope:1') === null && logicRound('q:liar:1:2') === null && logicRound('q:liar:99999') === null, 'ids outside the bank are not questions');
console.log(fails ? `${fails} FAILED` : `ALL ${total} LOGIC PUZZLES CHECKED: ONE ANSWER EACH`); process.exit(fails ? 1 : 0);
