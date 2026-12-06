// Pure-logic checks: schedule, scoring, typed-answer matching, number parsing, experiment models.
const path = require('path'), fs = require('fs'), esbuild = require('esbuild');
const ROOT = path.join(__dirname, '..');
global.window = global; global.localStorage = { getItem: () => null, setItem() {} };
global.matchMedia = () => ({ matches: false });
require(path.join(ROOT, 'dist/bank-geo.js')); require(path.join(ROOT, 'src/bank.js')); require(path.join(ROOT, 'src/bank-more.js')); require(path.join(ROOT, 'src/deep.js'));
esbuild.buildSync({ entryPoints: [path.join(ROOT, 'src/core.js')], bundle: true, format: 'cjs', platform: 'node', outfile: path.join(ROOT, 'test/.core.cjs'), logLevel: 'error' });
esbuild.buildSync({ entryPoints: [path.join(ROOT, 'src/exp.js')], bundle: true, format: 'cjs', platform: 'node', outfile: path.join(ROOT, 'test/.exp.cjs'), logLevel: 'error' });
const C = require('./.core.cjs'), { EXP } = require('./.exp.cjs');
let fails = 0; const ok = (c, m) => { if (!c) { fails++; console.log('FAIL', m); } };
const B = C.BANK;
console.log('bank:', Object.fromEntries(['geo', 'lang', 'est', 'exp', 'finals', 'themes'].map(k => [k, B[k].length])));

// every round has the structured fields the brief asks for
for (const r of [...B.geo, ...B.lang, ...B.est, ...B.exp]) { ok(r.id && r.title, 'id/title ' + r.id); ok(Array.isArray(r.sources), 'sources ' + r.id); ok(r.explain || r.mental || r.friend, 'explanation ' + r.id); }
for (const r of [...B.geo, ...B.lang]) ok(r.hints && r.hints.length >= 1 && r.hints.length <= 2, 'hints ' + r.id);
for (const r of B.geo) { ok(r.sources.length >= 1, 'geo source ' + r.id); ok(r.reveal.notes.length === 2, 'two notes ' + r.id); ok(r.views.length >= 1, 'views ' + r.id); if (r.kind === 'choice') ok(r.answer.correct < r.answer.choices.length, 'choice idx ' + r.id); }
for (const r of [...B.lang, ...B.exp]) ok(r.sources.length >= 1, 'source ' + r.id);
const idsAll = Object.keys(C.ROUND); ok(idsAll.length === [B.geo, ...C.SIDE.map(m => B[m])].flat().length, 'no id collisions across categories'); ok(new Set(idsAll).size === idsAll.length, 'unique ids');

// schedule: 200 days, valid ids, no final spoiled by a round, every deck used up before any round returns
const MODES_ALL = ['geo', ...C.SIDE];
console.log('decks:', Object.entries(C._POOL).map(([k, v]) => k + ' ' + v.length).join(', '));
const seen = Object.fromEntries(Object.keys(C._POOL).map(k => [k, []])); let themed = 0; const usedCat = Object.fromEntries(C.SIDE.map(m => [m, 0]));
const SERVED3 = [['nile-fan', 'tokyo-metro', 'free-throws', 'hoop', 'wakhan', 'f-kailash'], ['africa-equator', 'doubling', 'tank', 'hangul-block', 'nyc-delhi', 'f-eastriver'], ['dover', 'mirror', 'polynesian', 'sun-volume', 'thames', 'f-greenland']];
SERVED3.forEach((d, i) => { const p = C.dailyPlan(i + 1); ok(JSON.stringify([...p.rounds, p.final.id]) === JSON.stringify(d), 'day ' + (i + 1) + ' stays as it was served'); });
for (let n = 1; n <= 200; n++) {
  const p = C.dailyPlan(n); ok(p.rounds.length === 5 && p.rounds.every(id => C.ROUND[id]), 'plan rounds day ' + n); ok(p.final && p.final.clue && p.final.accept.length, 'plan final day ' + n);
  ok(!(p.final.avoid || []).some(a => p.rounds.includes(a)), 'final spoiled day ' + n + ' ' + p.final.id);
  ok(new Set(p.rounds).size === 5, 'distinct rounds day ' + n);
  if (p.themed) { themed++; continue; }
  ok(C.ROUND[p.rounds[0]].opener, 'opener first day ' + n); ok(C.ROUND[p.rounds[0]].mode === 'geo' && C.ROUND[p.rounds[4]].mode === 'geo', 'geo bookends ' + n);
  const mids = p.rounds.slice(1, 4).map(id => C.ROUND[id].mode); ok(new Set(mids).size === 3 && mids.every(m => C.SIDE.includes(m)), 'three different side categories ' + n); mids.forEach(m => usedCat[m]++);
  for (const id of p.rounds) { const r = C.ROUND[id], k = r.mode === 'geo' ? (r.opener ? 'opener' : 'geo') : r.mode; const pool = C._POOL[k]; if (seen[k].length === pool.length) seen[k] = []; ok(!seen[k].includes(id), `repeat before deck used up: ${id} day ${n}`); seen[k].push(id); }
}
ok(Math.max(...Object.values(usedCat)) - Math.min(...Object.values(usedCat)) <= 3, 'side categories share the daily slots evenly ' + JSON.stringify(usedCat));
ok(C.dailyPlan(4).rounds.slice(1, 4).some(id => ['hist', 'sky', 'life', 'arts'].includes(C.ROUND[id].mode)), 'new categories appear on day 4');
ok(C.dailyPlan(0) === C.dailyPlan(1) && C.dailyPlan(-5) === C.dailyPlan(1), 'days before the start fall back to day 1');
// every written round and most finals carry a longer story; new-category rounds are complete
for (const r of Object.values(C.ROUND)) { ok(typeof r.deep === 'string' && r.deep.split(' ').length >= 25, 'longer story ' + r.id); ok(r.deep !== r.explain, 'longer story adds to the explanation ' + r.id); ok(!/undefined|NaN/.test(r.deep), 'clean text ' + r.id); }
ok(B.finals.filter(f => !f.deep).length <= 2, 'finals without a longer story: ' + B.finals.filter(f => !f.deep).map(f => f.id));
for (const m of ['hist', 'sky', 'life', 'arts']) { ok(B[m].length >= 6, m + ' has at least six rounds'); for (const r of B[m]) {
  ok(r.mode === m && ['est', 'lang'].includes(r.engine) && r.title && r.prompt && r.sources.length >= 1 && r.sources.every(x => /^https:\/\/en\.wikipedia\.org\/wiki\//.test(x.u)), 'fields ' + r.id);
  if (r.engine === 'lang') ok(r.ev.length >= 2 && r.choices.length >= 3 && r.correct < r.choices.length && r.hints.length >= 1 && r.hints.length <= 2 && r.parts.length >= 1 && r.explain && r.tag, 'evidence round ' + r.id);
  else { const a = r.answer(); ok(isFinite(a) && r.mental && C.estPct(r, a) === 1, 'estimate round ' + r.id);
    if (r.input.type === 'slider') { ok(a > r.input.min && a < r.input.max, 'slider holds answer ' + r.id); ok(C.estPct(r, Math.round(a / r.input.step) * r.input.step) === 1, 'slider stop earns full credit ' + r.id); }
    else ok(C.estPct(r, C.parseNumber(String(Math.round(a)), r.input)) === 1, 'typed answer ' + r.id); } } }
{ const g = id => B.hist.concat(B.sky, B.life, B.arts).find(r => r.id === id).answer();
  ok(g('h-east-west') === 977 && g('h-flight-moon') === 66 && g('a-numerals') === 1813 && g('a-octave') === 1760 && g('l-codons') === 64 && g('l-mendel') === 25 && g('l-cell') === 4 && g('l-breath') === 8640 && g('s-ocean') === 2500 && g('s-quake') === 1000, 'new-category arithmetic');
  ok(Math.abs(g('s-moons') - 3.668) < 0.001 && Math.abs(g('s-echo') - 2.533) < 0.001, 'moon sums'); ok(Math.abs(152.1 / 147.1 - 1.034) < 0.001, 'orbit varies by about 3%'); ok(2600 - 30 > 30 + 1969, 'Cleopatra is nearer the Moon landing'); ok(1325 - 1096 > 200, 'Oxford is older by two centuries'); }
ok(themed === 33, 'themed every sixth day: ' + themed);
console.log('day 1:', C.dailyPlan(1).rounds.join(', '), '| final', C.dailyPlan(1).final.id); console.log('day 2:', C.dailyPlan(2).rounds.join(', '), '| final', C.dailyPlan(2).final.id); console.log('day 6:', C.dailyPlan(6).rounds.join(', '), '| final', C.dailyPlan(6).final.id);
ok(C.dayNo(new Date(2026, 11, 5)) === 1 && C.dayNo(new Date(2026, 11, 6, 23, 59)) === 2 && C.dayNo(new Date(2027, 2, 15)) === 101, 'day numbers across DST');

// scoring
ok(C.pinPct(10, { full: 35, scale: 260 }) === 1, 'pin full'); ok(Math.abs(C.pinPct(35 + 260, { full: 35, scale: 260 }) - Math.exp(-1)) < 1e-9, 'pin decay'); ok(C.score(C.pinPct(3000, { full: 35, scale: 260 })) === 0, 'pin far is zero');
ok(C.linePct(0.3, { full: 0.6, zero: 9 }) === 1 && C.linePct(9, { full: 0.6, zero: 9 }) === 0 && C.linePct(4.8, { full: 0.6, zero: 9 }) > 0.3, 'line');
ok(C.cap(0) === 100 && C.cap(2) === 60, 'hint cap');
for (const r of B.est) {
  const a = r.answer(); ok(isFinite(a) && a > 0, 'est answer ' + r.id);
  if (r.input.type === 'slider') { ok(a > r.input.min && a < r.input.max, 'slider holds answer ' + r.id); const snapped = Math.round(a / r.input.step) * r.input.step; ok(C.estPct(r, snapped) === 1, 'nearest slider stop earns full credit ' + r.id + ' ' + a + ' ' + snapped); ok(C.estPct(r, r.input.min) < 0.35 || r.id === 'x', 'slider floor scores low ' + r.id + ' ' + C.estPct(r, r.input.min)); }
  if (r.input.type === 'range') { const bi = r.input.buckets.findIndex(b => a >= b.lo && a < b.hi); ok(bi >= 0 && C.estPct(r, bi) === 1 && C.estPct(r, bi + 1) === 0.4 && C.estPct(r, bi + 2) === 0, 'range credit ' + r.id); }
  if (r.input.type === 'number') { ok(C.estPct(r, a * 1.02) === 1 && C.estPct(r, a * 1.2) > 0.3 && C.estPct(r, a * 1.2) < 1 && C.estPct(r, a * 3) === 0, 'number near miss ' + r.id); }
  if (r.bench) ok(typeof r.bench() === 'string', 'bench ' + r.id);
  console.log('  est', r.id.padEnd(12), a.toFixed(3), r.unit);
}
// typed numbers and units
const pn = (t, id) => C.parseNumber(t, window.OXBOW_BANK.est.find(r => r.id === id).input); // the raw bank: parsing is checked on shelved rounds too
ok(pn('13', 'pace') === 13 && pn('13.1 min', 'pace') === 13.1 && Math.abs(pn('13:06', 'pace') - 13.1) < 1e-9 && pn('13,1', 'pace') === 13.1 && pn('13 minutes', 'pace') === 13 && Math.abs(pn('786 s', 'pace') - 13.1) < 1e-9, 'minutes variants');
ok(pn('3.1 km', 'thunder') === 3.1 && Math.abs(pn('3100 m', 'thunder') - 3.1) < 1e-9 && Math.abs(pn('1.9 mi', 'thunder') - 3.0578) < 1e-3 && pn('3km', 'thunder') === 3 && pn('abc', 'thunder') === null && pn('', 'thunder') === null, 'km variants');
ok(pn('28,800', 'heartbeats') === 28800 && pn('28.8k', 'heartbeats') === 28800 && pn('28800 beats', 'heartbeats') === 28800, 'beats variants');
ok(Math.abs(pn('1.6 h', 'blocks') - 96) < 1e-9 && pn('96', 'blocks') === 96, 'hours variant');
// typed answers
const acc = id => window.OXBOW_BANK.finals.find(f => f.id === id).accept; // the raw bank, shelved clues included
ok(C.matches('Indus', acc('f-indus')) && C.matches('what is the Indus River?', acc('f-indus')) && C.matches('the indis', acc('f-indus')) && !C.matches('Ganges', acc('f-indus')) && !C.matches('', acc('f-indus')), 'indus');
ok(C.matches('Cauvery', acc('f-kaveri')) && C.matches('Kāverī', acc('f-kaveri')) && C.matches('kaveri river', acc('f-kaveri')) && C.matches('Kavery', acc('f-kaveri')) && !C.matches('Krishna', acc('f-kaveri')), 'kaveri spellings');
ok(C.matches('haemoglobin', acc('f-hemoglobin')) && C.matches('Hemoglobn', acc('f-hemoglobin')) && !C.matches('myoglobin', acc('f-hemoglobin')), 'hemoglobin');
ok(C.matches('Mt. Kailash', acc('f-kailash')) && C.matches('Kailasa', acc('f-kailash')) && C.matches('mount kailas', acc('f-kailash')) && !C.matches('Everest', acc('f-kailash')), 'kailash');
ok(C.matches('The Mid-Atlantic Ridge', acc('f-ridge')) && C.matches('mid atlantic ridge', acc('f-ridge')) && C.matches('Hangeul', acc('f-hangul')) && C.matches('한글', acc('f-hangul')) && C.matches('Nieuw Amsterdam', acc('f-amsterdam')) && C.matches('new amsterdam', acc('f-amsterdam')) && !C.matches('New York', acc('f-amsterdam')), 'misc finals');
ok(C.matches('China', acc('f-china')) && !C.matches('India', acc('f-china')) && !C.matches('Chile', acc('f-china')) && C.matches('fermi', acc('f-fermi')) && C.matches('Enrico Fermi', acc('f-fermi')) && !C.matches('Feynman', acc('f-fermi')), 'short answers stay strict');
for (const f of [...B.finals, ...B.themes.map(t => t.final)]) { ok(C.matches(f.answer, f.accept), 'final accepts its own answer ' + f.id); ok(!(' ' + C.norm(f.clue) + ' ').includes(' ' + C.norm(f.accept[0]) + ' '), 'clue does not contain its answer as a word ' + f.id); }
ok(C.offText(38.2).startsWith('38 km (24 mi)') && C.offText(1243).startsWith('1,240 km') && C.offText(0.4) === 'on the spot', 'distance wording ' + C.offText(38.2) + ' / ' + C.offText(1243));

// experiment models match the stated outcomes
const { race, tank, hoop, boat, mirror, bottles } = EXP;
const rA = race.run(race.depth('A')), rB = race.run(race.depth('B')); ok(rB.tB < rA.tB && rA.tB < rA.tA, `race: deep ${rB.tB.toFixed(3)} < shallow ${rA.tB.toFixed(3)} < level ${rA.tA.toFixed(3)}`);
ok(tank.range(0.5, 0) > tank.range(0.25, 0) && Math.abs(tank.range(0.25, 0) - tank.range(0.75, 0)) < 1e-12 && tank.range(0.75, 1) > tank.range(0.5, 1) && tank.range(0.5, 1) > tank.range(0.25, 1), 'tank ranges');
ok(hoop.open(30) < hoop.ball && Math.abs(hoop.open(45) - hoop.ball - 3.34) < 0.01 && Math.abs(hoop.rim - hoop.ball - 8.61) < 0.01, 'hoop numbers');
ok(Math.abs(boat.dropMm('A') - 0.5) < 1e-9 && boat.dropMm('B') === 0, 'boat level'); ok(mirror.model(1).need === 90 && mirror.model(2).need === 90, 'mirror');
const tb = bottles.tones('A'), tt = bottles.tones('B'); ok(tb[2] > tb[1] && tb[1] > tb[0] && tt[0] > tt[1] && tt[1] > tt[2], 'bottle order flips');
for (const id of Object.keys(EXP)) for (const v of ['setup', 'A', 'B']) ok(typeof EXP[id].panel(v) === 'string' && EXP[id].panel(v).length > 40, 'panel ' + id + v);
ok(B.exp.every(r => EXP[r.id]), 'every experiment has a model');

// Doppler: end pitches do not depend on how far back you stand; the fall is centred beside you and never rises
{ const d = EXP.doppler, [hi, lo] = d.ends();
  ok(Math.abs(hi - 700 / (1 - 25 / 343)) < 1e-9 && Math.abs(lo - 700 / (1 + 25 / 343)) < 1e-9, 'doppler end pitches');
  for (const v of ['A', 'B']) { const dd = d.dist(v); let prev = Infinity, mono = true; for (let x = -5000; x <= 5000; x += 5) { const f = d.f(x, dd); if (f > prev + 1e-9) mono = false; prev = f; }
    ok(mono, 'doppler pitch never rises ' + v); ok(Math.abs(d.f(0, dd) - 700) < 1e-9, 'true note beside you ' + v); ok(Math.abs(d.f(-1e6, dd) - hi) < 0.01 && Math.abs(d.f(1e6, dd) - lo) < 0.01, 'same end pitches ' + v);
    const h = d.slide(dd) / 2; ok(Math.abs((d.f(-h, dd) - d.f(h, dd)) / (hi - lo) - 0.5) < 0.01, 'half the fall inside the stated stretch ' + v); }
  ok(d.slide(50) === 10 * d.slide(5), 'ten times farther back, ten times longer slide');
  const L = d.listen('A')[0]; ok(L.freq.length === L.gain.length && L.freq[0] > 700 && L.freq[L.freq.length - 1] < 700 && [...L.gain].every(g => g > 0 && g < 0.2), 'doppler clip follows the model'); }
ok(Array.isArray(EXP.bottles.listen('A')) && EXP.bottles.listen('A').length === 3 && EXP.bottles.listen('B')[0].tone === 620, 'bottle tones still wired');

// quick rounds for the endless run: every template, many seeds, answers recomputed independently
esbuild.buildSync({ entryPoints: [path.join(ROOT, 'src/quick.js')], bundle: true, format: 'cjs', platform: 'node', outfile: path.join(ROOT, 'test/.quick.cjs'), logLevel: 'error' });
require(path.join(ROOT, 'dist/cities.js'));
const Q = require('./.quick.cjs');
const num = t => +String(t).replace(/[^\d.\-:]/g, '');
const CHECK = {
  pace: r => { const mi = num(r.given[0][1]), [a, b] = [r.given[1][1], r.given[2][1]].map(t => { const [m, s] = t.split(' ')[0].split(':').map(Number); return m * 60 + s; }); return mi * (a - b) / 60; },
  streak: r => Math.pow(num(r.given[0][1]) / 100, num(r.given[1][1])) * 100,
  double: r => { const g = num(r.given[0][1].split('%')[0]) / 100; let y = 0, v = 1; while (v * (1 + g) < 2) { v *= 1 + g; y++; } return y + Math.log(2 / v) / Math.log(1 + g); },
  speed: r => { const mi = num(r.given[0][1]), m = r.given[1][1].match(/(\d+) h (\d+) min/); return mi / (+m[1] + +m[2] / 60); },
  updown: r => (100 * (1 + num(r.given[0][1]) / 100) * (1 - num(r.given[1][1]) / 100)) - 100,
  convert: r => num(r.given[0][1]) * 1000 / 1609.344,
  product: r => { const [a, b] = r.given[0][1].split(' × ').map(Number); let t = 0; for (let i = 0; i < b; i++) t += a; return t; },
  bayes: r => { const p = num(r.given[0][1].split(' in ')[0]) / 100, s = num(r.given[1][1].split('%')[0]) / 100, f = num(r.given[2][1].split('%')[0]) / 100; return p * s / (p * s + (1 - p) * f) * 100; },
  atleast: r => { let all = 1; const p = num(r.given[0][1]) / 100, n = num(r.given[1][1]); for (let i = 0; i < n; i++) all *= p; return (1 - all) * 100; },
};
ok(Q.QUICK.templates.length === Object.keys(CHECK).length, 'a check for every quick template');
let qn = 0;
for (const t of Q.QUICK.templates) for (let seed = 1; seed <= 400; seed++) {
  const id = `q:math:${t}:${seed}`, r = Q.quickRound(id), again = Q.quickRound(id), a = r.answer(); qn++;
  ok(r.mode === 'est' && r.title && r.prompt && r.mental && Array.isArray(r.given), 'quick fields ' + id);
  ok(JSON.stringify(r.given) === JSON.stringify(again.given) && again.answer() === a, 'quick round rebuilds identically ' + id);
  ok(isFinite(a) && Math.abs(a - CHECK[t](r)) < 1e-6 * Math.max(1, Math.abs(a)), `quick answer ${id}: ${a} vs ${CHECK[t](r)}`);
  ok(C.estPct(r, a) === 1 && C.estPct(r, a + 3 * Math.abs(a) + 40) === 0, 'quick scoring ends ' + id);
  if (r.input.type === 'slider') { ok(a > r.input.min && a < r.input.max, 'quick slider holds answer ' + id + ' ' + a); const snap = Math.round(a / r.input.step) * r.input.step; ok(C.estPct(r, snap) === 1, 'quick slider stop earns full credit ' + id); }
  else { const typed = C.parseNumber(String(Math.round(a * 10) / 10), r.input); ok(typed != null && C.estPct(r, typed) === 1, 'quick typed answer ' + id); }
  ok(!/NaN|undefined|Infinity/.test(r.mental + r.prompt + JSON.stringify(r.given)), 'quick text clean ' + id);
}
const CITY = window.OXBOW_CITIES; ok(CITY.length >= 200 && Q.QUICK.cities === CITY.length, 'city list loaded');
for (let i = 0; i < CITY.length; i++) { const c = CITY[i], r = Q.quickRound('q:pin:' + i);
  ok(typeof c[0] === 'string' && c[0] && c[1] && Math.abs(c[2]) <= 180 && Math.abs(c[3]) <= 85, 'city row ' + c[0]);
  ok(r.mode === 'pin' && r.answer.lon === c[2] && r.answer.lat === c[3] && r.prompt.includes(c[0]) && r.hints.length >= 1 && r.sources.length === 1, 'pin round ' + c[0]);
  ok(!(c[2] > 73.5 && c[2] < 80.6 && c[3] > 32.2 && c[3] < 36.95), 'no pin inside the Kashmir box ' + c[0]); }
ok(new Set(CITY.map(c => c[0] + '|' + c[1])).size === CITY.length, 'cities unique');
ok(Q.quickRound('q:pin:99999') === null && Q.quickRound('q:math:nope:1') === null && Q.quickRound('nile-fan') === null, 'bad quick ids are refused');
{ const list = []; for (let i = 0; i < 300; i++) { const id = Q.newQuick(list.slice(-12)); ok(Q.quickRound(id) && id.startsWith('q:math:'), 'newQuick makes a playable id'); ok(!list.slice(-3).map(x => x.split(':')[2]).includes(id.split(':')[2]), 'no template twice within four quick rounds'); list.push(id); } ok(new Set(list).size > 290, 'quick rounds vary'); }
{ const o = Q.pinOrder(); ok(o.length === CITY.length && new Set(o).size === CITY.length, 'pin order covers every city once'); }
console.log('quick rounds checked:', qn, 'math draws,', CITY.length, 'cities');

console.log('race times', rA.tA.toFixed(3), rA.tB.toFixed(3), rB.tB.toFixed(3));
console.log(fails ? `${fails} FAILED` : 'ALL UNIT CHECKS PASSED');
process.exit(fails ? 1 : 0);
