// Process of Elimination: small logic puzzles with exactly one answer.
// Every puzzle is built from the number in its id, then checked by trying every possibility. A number whose puzzle does not come out
// with exactly one solution is simply not a question. Nothing here rests on outside facts.
// Each round also carries its puzzle in plain data (`check`), so that test/unit3.js can solve it again with separate code.
const mulberry = seed => () => { seed |= 0; seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
const NAMES = ['Ana', 'Ben', 'Chloe', 'Dev', 'Elif', 'Farid', 'Grace', 'Hugo', 'Ines', 'Jonas', 'Kavya', 'Liam', 'Mei', 'Noor', 'Omar', 'Priya', 'Quinn', 'Rosa', 'Sven', 'Tara'];
const take = (rnd, arr, k) => { const a = arr.slice(), out = []; while (out.length < k) out.push(a.splice(Math.floor(rnd() * a.length), 1)[0]); return out; };
const mix = (rnd, arr) => take(rnd, arr, arr.length);
const perms = n => { const out = [], go = (cur, rest) => { if (!rest.length) return out.push(cur); rest.forEach((x, i) => go([...cur, x], [...rest.slice(0, i), ...rest.slice(i + 1)])); }; go([], [...Array(n).keys()]); return out; };
const P3 = perms(3), P4 = perms(4);
const list = a => a.length < 2 ? a.join('') : a.slice(0, -1).join(', ') + ' and ' + a[a.length - 1];
const ORD = ['first', 'second', 'third', 'last'], cap = t => t.charAt(0).toUpperCase() + t.slice(1);
const R = (id, o) => ({ id, mode: 'logic', engine: 'lang', quick: true, sources: [], ...o });
// keep adding true clues, in the order given, until only the hidden arrangement fits; then drop any clue that turns out not to be needed
function narrow(cands, clues, fits, max) {
  let left = cands, used = [];
  for (const c of clues) { const next = left.filter(x => fits(c, x)); if (next.length < left.length) { used.push(c); left = next; } if (left.length === 1) break; }
  if (left.length !== 1 || used.length > max) return null;
  for (let i = used.length - 1; i >= 0; i--) { const rest = used.filter((_, j) => j !== i); if (cands.filter(x => rest.every(c => fits(c, x))).length === 1) used = rest; }
  return used;
}

/* ---- who did it: three statements, and a count of how many are true */
const DEEDS = ['ate the last slice of cake', 'left the gate open', 'finished the milk', 'borrowed the bicycle', 'hid the remote control', 'broke the blue mug', 'left muddy footprints in the hall', 'forgot to water the plants'];
export const liarFits = (S, one, c) => { const t = S.filter(([a, pos]) => (a === c) === pos).length; return one ? t === 1 : t === S.length - 1; };
function liar(id, n) {
  const rnd = mulberry(n * 7919 + 11), P = take(rnd, NAMES, 3), deed = DEEDS[Math.floor(rnd() * DEEDS.length)], one = rnd() < 0.5;
  const S = P.map(() => [Math.floor(rnd() * 3), rnd() < 0.5]);
  if (new Set(S.map(s => s.join())).size < 3) return null; // three different statements
  const sol = [0, 1, 2].filter(c => liarFits(S, one, c)); if (sol.length !== 1) return null;
  const say = (i, [a, pos]) => a === i ? (pos ? 'I did it.' : 'It was not me.') : pos ? `${P[a]} did it.` : `It was not ${P[a]}.`;
  const count = c => S.filter(([a, pos]) => (a === c) === pos).length, rule = one ? 'Exactly one of them is telling the truth' : 'Exactly one of them is lying';
  const walk = [0, 1, 2].map(c => `If ${P[c]} did it, ${count(c) === 0 ? 'none' : count(c) === 3 ? 'all three' : count(c)} of the statements ${count(c) === 1 ? 'is' : 'are'} true.`).join(' ');
  const other = [0, 1, 2].find(c => c !== sol[0]);
  return R(id, { title: 'Who did it?', tag: 'Truth and lies', clues: S.map((s, i) => `${P[i]}: “${say(i, s)}”`), prompt: `One of these three ${deed}. ${rule}. Who did it?`,
    choices: P.map(t => ({ t })), correct: sol[0], hints: ['Take each person in turn as the one who did it, and count how many of the three statements would then be true.', `If ${P[other]} did it, ${count(other) === 0 ? 'none' : count(other) === 3 ? 'all three' : count(other)} of the statements would be true.`],
    explain: `${P[sol[0]]}. ${walk} Only ${P[sol[0]]} leaves exactly ${one ? 'one true statement' : 'one lie'}.`, check: { kind: 'liar', S, one } });
}

/* ---- the order of four finishers */
export const orderFits = (c, pos) => c[0] === 'b' ? pos[c[1]] < pos[c[2]] : c[0] === 'j' ? pos[c[1]] === pos[c[2]] + 1 : c[0] === 'n' ? pos[c[1]] !== c[2] : Math.abs(pos[c[1]] - pos[c[2]]) > 1;
function order(id, n) {
  const rnd = mulberry(n * 6007 + 5), P = take(rnd, NAMES, 4), pos = mix(rnd, [0, 1, 2, 3]); // pos[i] is where person i finished
  const all = [];
  for (let a = 0; a < 4; a++) for (let b = 0; b < 4; b++) if (a !== b) { all.push(['b', a, b], ['j', a, b], ['x', a, b]); }
  for (let a = 0; a < 4; a++) all.push(['n', a, 0], ['n', a, 3]);
  const truths = mix(rnd, all.filter(c => orderFits(c, pos))).sort((x, y) => (x[0] === 'j') - (y[0] === 'j')); // "right behind" settles a lot at once, so it is tried last
  let seenX = false; const used = narrow(P4, truths.filter(c => c[0] !== 'x' || (!seenX && (seenX = true))), orderFits, 4); if (!used || used.length < 3) return null; // at most one "not next to each other" clue
  const text = c => c[0] === 'b' ? `${P[c[1]]} finished ahead of ${P[c[2]]}.` : c[0] === 'j' ? `${P[c[1]]} finished right behind ${P[c[2]]}.` : c[0] === 'n' ? `${P[c[1]]} did not finish ${c[2] === 0 ? 'first' : 'last'}.` : `${P[c[1]]} and ${P[c[2]]} did not finish next to each other.`;
  const ask = 1 + Math.floor(rnd() * 2), by = [0, 1, 2, 3].map(k => pos.indexOf(k)); // ask for second or third place
  return R(id, { title: 'Four runners', tag: 'Put them in order', clues: used.map(text), prompt: `Four friends ran a race, with no ties. Who finished ${ORD[ask]}?`, choices: P.map(t => ({ t })), correct: by[ask],
    hints: ['Look for the clue that pins down the most, and work outward from it.', `${P[by[0]]} finished first.`],
    explain: `${P[by[ask]]}. The only order that fits every clue is ${list(by.map(i => P[i]))}. Try any other order and at least one clue breaks.`, check: { kind: 'order', clues: used, ask } });
}

/* ---- four boxes that weigh 1, 2, 3 and 4 kg */
const BOX = ['red', 'blue', 'green', 'yellow'];
export const scaleFits = (c, w) => c[0] === 'h' ? w[c[1]] > w[c[2]] : c[0] === 'e' ? w[c[1]] + w[c[2]] === w[c[3]] + w[c[4]] : c[0] === 'g' ? w[c[1]] + w[c[2]] > w[c[3]] + w[c[4]] : c[0] === 'd' ? w[c[1]] === 2 * w[c[2]] : w[c[1]] + w[c[2]] === c[3];
function scale(id, n) {
  const rnd = mulberry(n * 4513 + 3), w = mix(rnd, [1, 2, 3, 4]), all = []; // w[i] is the weight of box i
  for (let a = 0; a < 4; a++) for (let b = 0; b < 4; b++) if (a !== b) { all.push(['h', a, b], ['d', a, b]); if (a < b) { all.push(['s', a, b, w[a] + w[b]]); const [c, d] = [0, 1, 2, 3].filter(k => k !== a && k !== b); all.push(['e', a, b, c, d], ['g', a, b, c, d]); } }
  const used = narrow(P4.map(p => p.map(k => k + 1)), mix(rnd, all.filter(c => scaleFits(c, w))), scaleFits, 3); if (!used || used.length < 2) return null;
  const B = k => `the ${BOX[k]} box`, two = (a, b) => `the ${BOX[a]} and ${BOX[b]} boxes together`;
  const text = c => cap(c[0] === 'h' ? `${B(c[1])} is heavier than ${B(c[2])}.` : c[0] === 'd' ? `${B(c[1])} weighs exactly twice as much as ${B(c[2])}.` : c[0] === 's' ? `${two(c[1], c[2])} weigh ${c[3]} kg.` : c[0] === 'e' ? `${two(c[1], c[2])} weigh the same as ${two(c[3], c[4])}.` : `${two(c[1], c[2])} weigh more than ${two(c[3], c[4])}.`);
  const ask = Math.floor(rnd() * 4);
  return R(id, { title: 'Four boxes', tag: 'On the scales', clues: used.map(text), prompt: `Four boxes weigh 1, 2, 3 and 4 kg, one of each. How much does ${B(ask)} weigh?`, choices: [1, 2, 3, 4].map(k => ({ t: `${k} kg` })), correct: w[ask] - 1,
    hints: ['The four weights add up to 10 kg. Two pairs that weigh the same must each weigh 5 kg.', (k => `${cap(B(k))} is the ${w[k] === 4 ? 'heaviest' : 'lightest'}.`)([w.indexOf(4), w.indexOf(1)].find(k => k !== ask))],
    explain: `${w[ask]} kg. Only one arrangement fits every clue: ${list([0, 1, 2, 3].map(k => `${BOX[k]} ${w[k]} kg`))}.`, check: { kind: 'scale', clues: used, ask } });
}

/* ---- three people, three pets */
const PETS = ['cat', 'dog', 'parrot', 'rabbit', 'goldfish', 'tortoise'];
export const gridFits = (c, own) => c[0] === 'n' ? own[c[1]] !== c[2] : (own[c[1]] === c[2]) === (own[c[3]] === c[4]);
function grid(id, n) {
  const rnd = mulberry(n * 3301 + 7), P = take(rnd, NAMES, 3), pets = take(rnd, PETS, 3), own = mix(rnd, [0, 1, 2]), all = []; // own[i] is the pet of person i
  for (let a = 0; a < 3; a++) for (let p = 0; p < 3; p++) { all.push(['n', a, p]); for (let b = 0; b < 3; b++) for (let q = 0; q < 3; q++) if (a < b && p !== q) all.push(['i', a, p, b, q]); }
  const truths = mix(rnd, all.filter(c => gridFits(c, own) && !(c[0] === 'i' && own[c[1]] === c[2]))); // an "if and only if" clue is used only when both halves are false, so it never states an answer outright
  let seenI = false; const used = narrow(P3, truths.filter(c => c[0] !== 'i' || (!seenI && (seenI = true))), gridFits, 3); if (!used || used.length < 2) return null; // at most one "either both or neither" clue
  const text = c => c[0] === 'n' ? `${P[c[1]]} does not own the ${pets[c[2]]}.` : `Either ${P[c[1]]} owns the ${pets[c[2]]} and ${P[c[3]]} owns the ${pets[c[4]]}, or neither of those is true.`;
  const ask = Math.floor(rnd() * 3), who = own.indexOf(ask);
  return R(id, { title: 'Whose pet?', tag: 'Who owns what', clues: used.map(text), prompt: `${list(P)} each own one pet: a ${pets[0]}, a ${pets[1]} and a ${pets[2]}. Who owns the ${pets[ask]}?`, choices: P.map(t => ({ t })), correct: who,
    hints: ['Write the three pets under each name and cross out what the clues rule out.', `${P[(who + 1) % 3]} owns the ${pets[own[(who + 1) % 3]]}.`],
    explain: `${P[who]}. Only one arrangement fits every clue: ${list(P.map((p, i) => `${p} has the ${pets[own[i]]}`))}.`, check: { kind: 'grid', clues: used, ask } });
}

/* ---- a two-digit number from a few facts about it */
export const digitFits = (c, v) => { const t = Math.floor(v / 10), o = v % 10; return c[0] === 's' ? t + o === c[1] : c[0] === 'p' ? t * o === c[1] : c[0] === 'd' ? t - o === c[1] : c[0] === 'o' ? (v % 2 === 1) === c[1] : c[0] === 'm' ? v % c[1] === 0 : c[0] === 'r' ? (o * 10 + t) - v === c[1] : (v > 50) === c[1]; };
const TWO = Array.from({ length: 90 }, (_, k) => k + 10);
function digits(id, n) {
  const rnd = mulberry(n * 2203 + 13), v = 10 + Math.floor(rnd() * 90), t = Math.floor(v / 10), o = v % 10;
  const all = [['s', t + o], ['p', t * o], ['d', t - o], ['o', v % 2 === 1], ['h', v > 50], ...[3, 4, 7, 9].filter(k => v % k === 0).map(k => ['m', k]), ...(o > 0 ? [['r', (o * 10 + t) - v]] : [])];
  const used = narrow(TWO, mix(rnd, all), digitFits, 3); if (!used || used.length < 2) return null;
  const text = c => c[0] === 's' ? `Its two digits add up to ${c[1]}.` : c[0] === 'p' ? `Its two digits multiply to ${c[1]}.` : c[0] === 'd' ? (c[1] === 0 ? 'Its two digits are the same.' : `Its first digit is ${Math.abs(c[1])} ${c[1] > 0 ? 'more' : 'less'} than its second.`) : c[0] === 'o' ? `It is ${c[1] ? 'odd' : 'even'}.` : c[0] === 'm' ? `It can be divided exactly by ${c[1]}.` : c[0] === 'r' ? (c[1] === 0 ? 'Swapping its digits leaves it unchanged.' : `Swapping its two digits makes it ${Math.abs(c[1])} ${c[1] > 0 ? 'larger' : 'smaller'}.`) : `It is ${c[1] ? 'more than 50' : '50 or less'}.`;
  const near = mix(rnd, TWO.filter(x => x !== v && used.filter(c => digitFits(c, x)).length === used.length - 1)), far = mix(rnd, TWO.filter(x => x !== v && !near.includes(x) && used.some(c => digitFits(c, x))));
  const wrong = [...near, ...far].slice(0, 3); if (wrong.length < 3) return null;
  const opts = mix(rnd, [v, ...wrong]).sort((a, b) => a - b);
  return R(id, { title: 'Name the number', tag: 'A number from its clues', clues: used.map(text), prompt: 'A whole number has two digits. What is it?', choices: opts.map(x => ({ t: String(x) })), correct: opts.indexOf(v),
    hints: ['Test each of the four numbers against every clue. Three of them fail at least one.', `The number is ${v % 2 ? 'odd' : 'even'}.`],
    explain: `${v}. It passes every clue, and no other two-digit number does: each of the other three choices breaks at least one of them.`, check: { kind: 'digits', clues: used } });
}

/* ---- days of the week */
const DAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];
const REL = [[-2, 'the day before yesterday'], [-1, 'yesterday'], [1, 'tomorrow'], [2, 'the day after tomorrow'], [3, 'three days from now'], [-3, 'three days ago'], [5, 'five days from now'], [10, 'ten days from now'], [-10, 'ten days ago'], [100, 'a hundred days from now']];
export const dayAnswer = (given, known, asked) => (((known - given + asked) % 7) + 7) % 7; // today = known − given; the answer is today + asked
function days(id, n) {
  const g = Math.floor(n / 7) % REL.length, q = Math.floor(n / 70) % REL.length, known = n % 7; if (g === q || n >= 7 * REL.length * REL.length) return null;
  const [dg, tg] = REL[g], [dq, tq] = REL[q], ans = dayAnswer(dg, known, dq), today = (((known - dg) % 7) + 7) % 7;
  const tense = d => d < 0 ? 'was' : 'is', near = [...new Set([ans, (ans + 1) % 7, (ans + 6) % 7, today, (ans + 2) % 7])].slice(0, 4).sort((a, b) => a - b);
  return R(id, { title: 'What day is it?', tag: 'Days of the week', clues: [`${cap(tg)} ${tense(dg)} a ${DAYS[known]}.`], prompt: `What day of the week ${dq < 0 ? 'was' : 'is'} ${tq}?`, choices: near.map(d => ({ t: DAYS[d] })), correct: near.indexOf(ans),
    hints: ['Work out what day today is first.', 'Seven days later is the same day of the week, so whole weeks can be dropped: 10 days counts as 3, and 100 days as 2.'],
    explain: `${DAYS[ans]}. ${cap(tg)} ${tense(dg)} a ${DAYS[known]}, so today is a ${DAYS[today]}. ${cap(tq)} ${dq < 0 ? 'was' : 'is'} ${Math.abs(dq)} day${Math.abs(dq) === 1 ? '' : 's'} ${dq < 0 ? 'back' : 'on'}${Math.abs(dq) >= 7 ? `, which lands on the same weekday as ${Math.abs(dq) % 7} day${Math.abs(dq) % 7 === 1 ? '' : 's'} ${dq < 0 ? 'back' : 'on'}` : ''}: a ${DAYS[ans]}.`, check: { kind: 'days', given: dg, known, asked: dq } });
}

const MAKE = { liar, order, scale, grid, digits, days }, TRY = { liar: 900, order: 500, scale: 500, grid: 400, digits: 500, days: 7 * REL.length * REL.length };
export const LOGIC = Object.keys(MAKE);
// the ids that are questions: those whose puzzle has one answer, leaving out any that reads the same as an earlier one
const IDS = {};
export const logicIds = kind => IDS[kind] ||= (() => { const seen = new Set(), out = []; for (let n = 0; n < TRY[kind]; n++) { const r = MAKE[kind](`q:${kind}:${n}`, n); if (!r) continue; const sig = r.prompt + '|' + r.clues.join('|'); if (!seen.has(sig)) { seen.add(sig); out.push(r.id); } } return out; })();
export function logicRound(id) { const [q, kind, n, extra] = String(id).split(':'); return q === 'q' && MAKE[kind] && /^\d+$/.test(n) && extra === undefined && logicIds(kind).includes(id) ? MAKE[kind](id, +n) : null; }
