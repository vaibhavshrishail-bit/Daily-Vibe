// Pure-logic checks: schedule, scoring, typed-answer matching, number parsing, experiment models.
const path = require('path'), fs = require('fs'), esbuild = require('esbuild');
const ROOT = path.join(__dirname, '..');
global.window = global; global.localStorage = { getItem: () => null, setItem() {} };
global.matchMedia = () => ({ matches: false });
require(path.join(ROOT, 'dist/bank-geo.js')); require(path.join(ROOT, 'dist/plates.js')); require(path.join(ROOT, 'src/bank.js')); require(path.join(ROOT, 'src/bank-more.js')); require(path.join(ROOT, 'src/deep.js'));
esbuild.buildSync({ entryPoints: [path.join(ROOT, 'src/core.js')], bundle: true, format: 'cjs', platform: 'node', outfile: path.join(ROOT, 'test/.core.cjs'), logLevel: 'error' });
esbuild.buildSync({ entryPoints: [path.join(ROOT, 'src/exp.js')], bundle: true, format: 'cjs', platform: 'node', outfile: path.join(ROOT, 'test/.exp.cjs'), logLevel: 'error' });
const C = require('./.core.cjs'), { EXP } = require('./.exp.cjs');
require(path.join(ROOT, 'dist/cities.js')); require(path.join(ROOT, 'dist/words.js'));
esbuild.buildSync({ entryPoints: [path.join(ROOT, 'src/quick.js')], bundle: true, format: 'cjs', platform: 'node', outfile: path.join(ROOT, 'test/.quick.cjs'), logLevel: 'error' });
const Q0 = require('./.quick.cjs'); // the computed rounds, needed early to check each day's computed slot
let fails = 0; const ok = (c, m) => { if (!c) { fails++; if (fails <= 60) console.log('FAIL', m); } };
const d3 = require('d3-geo'), GEO = C.BANK.geo;
const B = C.BANK;
console.log('bank:', Object.fromEntries(['geo', 'lang', 'est', 'exp', 'finals', 'themes'].map(k => [k, B[k].length])));

// every round has the structured fields the brief asks for
for (const r of [...B.geo, ...B.lang, ...B.est, ...B.exp]) { ok(r.id && r.title, 'id/title ' + r.id); ok(Array.isArray(r.sources), 'sources ' + r.id); ok(r.explain || r.mental || r.friend, 'explanation ' + r.id); }
for (const r of [...B.geo, ...B.lang]) ok(r.hints && r.hints.length >= 1 && r.hints.length <= 2, 'hints ' + r.id);
for (const r of B.geo) { ok(r.sources.length >= 1, 'geo source ' + r.id); ok(r.reveal.notes.length === 2, 'two notes ' + r.id); ok(r.views.length >= 1, 'views ' + r.id); if (r.kind === 'choice') ok(r.answer.correct < r.answer.choices.length, 'choice idx ' + r.id); }
for (const r of [...B.lang, ...B.exp]) ok(r.sources.length >= 1, 'source ' + r.id);
const idsAll = Object.keys(C.ROUND); ok(idsAll.length === [B.geo, ...C.SIDE.map(m => B[m])].flat().length, 'no id collisions across categories'); ok(new Set(idsAll).size === idsAll.length, 'unique ids');

// schedule, 400 days: a written geography round, three written rounds from three other games, and a computed geography round.
// No written round and no Final Clue is ever dealt twice. When the written bank is spent, computed rounds take the empty slots.
console.log('decks:', Object.entries(C._POOL).map(([k, v]) => k + ' ' + v.length).join(', '));
const SERVED3 = [['nile-fan', 'tokyo-metro', 'free-throws', 'hoop', 'wakhan', 'f-kailash'], ['africa-equator', 'doubling', 'tank', 'hangul-block', 'nyc-delhi', 'f-eastriver'], ['dover', 'mirror', 'polynesian', 'sun-volume', 'thames', 'f-greenland']];
SERVED3.forEach((d, i) => { const p = C.dailyPlan(i + 1); ok(JSON.stringify([...p.rounds, p.final.id]) === JSON.stringify(d), 'day ' + (i + 1) + ' stays as it was served'); });
{ const usedR = new Set(), usedF = new Set(), share = {}, since = {}, LEDGER_DAYS = require('../src/served.json').length; let themed = 0, lastWritten = 0, firstGap = 0, firstFillFinal = 0, variety = 0, sinceDays = 0;
  let subbed = false; // set once a written-only game has run out and handed its slot on: from then the shares are no longer equal
for (let n = 1; n <= 400; n++) {
    const p = C.dailyPlan(n); ok(p.rounds.length === 5 && new Set(p.rounds).size === 5, 'five distinct rounds day ' + n);
    for (const id of p.rounds) { if (C.ROUND[id]) { ok(!usedR.has(id), `written round dealt twice: ${id} day ${n}`); usedR.add(id); lastWritten = n; } else ok(new RegExp(`^fill:${n}:[0-4]$`).test(id), 'a slot without a written round holds that day’s computed round ' + id); }
    ok(p.final && p.final.id && !usedF.has(p.final.id), `Final Clue dealt twice: ${p.final && p.final.id} day ${n}`); usedF.add(p.final.id);
    if (p.final.fill) { ok(p.final.id === 'fillfinal:' + n, 'computed final ' + n); firstFillFinal = firstFillFinal || n; } else { ok(p.final.clue && p.final.accept.length, 'plan final day ' + n); ok(!(p.final.avoid || []).some(a => p.rounds.includes(a)), 'final spoiled day ' + n + ' ' + p.final.id); }
    if (p.themed) { themed++; ok(p.rounds.every(id => C.ROUND[id]), 'a themed day is all written ' + n); continue; }
    if (n <= 3) continue;
    // a variety day: five different games taken from the ring, and every round belongs to its slot's game
    ok(p.modes && p.modes.length === 5 && new Set(p.modes).size === 5 && (n <= LEDGER_DAYS || JSON.stringify([...p.modes].sort()) === JSON.stringify([...C.ringGames(variety)].sort()) || (subbed = true, C.ringGames(variety).every(g => p.modes.includes(g) || C.NOFILL.includes(g)) && p.modes.every(g => C.ringGames(variety).includes(g) || !C.NOFILL.includes(g)))), 'five different games on day ' + n + ': ' + (p.modes || []).join(' '));
    p.rounds.forEach((id, j) => { if (C.ROUND[id]) ok(C.ROUND[id].mode === p.modes[j], `day ${n} slot ${j}: ${id} is a ${p.modes[j]} round`); else { const f = Q0.fillRound(id); ok(f && f.mode === p.modes[j], `day ${n} slot ${j}: the computed round is a ${p.modes[j]} question (${f && f.mode})`); } });
    const frozen = n <= 5, fills = p.rounds.filter(id => !C.ROUND[id]).length; // days 4 and 5 were dealt, and frozen, under the first rule for the computed slot; later ledger days follow today’s
    if (frozen) ok(!C.ROUND[p.rounds[variety % 5]], 'a day in the ledger keeps its computed slot: day ' + n);
    else {
      // days dealt since the logic game joined: gentlest round first, and the logic slot is the computed one
      const d = p.rounds.map((id, j) => C.diffOf(id, p.modes[j])); ok(d.every((v, j) => j === 0 || d[j - 1] <= v), `day ${n} runs from gentler to harder: ${d.join(' ')}`);
      ok(fills >= 1, 'at least one slot a day is computed: day ' + n); if (p.modes.includes('logic')) ok(!C.ROUND[p.rounds[p.modes.indexOf('logic')]], 'the logic slot is computed: day ' + n);
      p.modes.forEach(m => { since[m] = (since[m] || 0) + 1; }); sinceDays++;
      if (sinceDays % C.GAMES.length === 0 && !subbed) ok(C.GAMES.length === 15 && C.GAMES.every(m => since[m] === sinceDays / C.GAMES.length * 5), `after ${sinceDays} days of the ring every game has had the same number of rounds: ${JSON.stringify(since)}`);
    }
    p.modes.forEach(m => { share[m] = (share[m] || 0) + 1; }); variety++;
    const written = p.rounds.filter(id => C.ROUND[id]); if (written.length < 4 && !firstGap) firstGap = n;
  }
  console.log('share of daily rounds by game over', variety, 'variety days:', JSON.stringify(share));
  { const was = new Set(require('../src/served.json').flatMap(d => d.rounds)), due = Object.keys(C.ROUND).filter(id => was.has(id) || (C.diffOf(id) >= 4 && C.diffOf(id) <= 8));
  ok(usedR.size === due.length && due.every(id => usedR.has(id)), `every written round rated 4 to 8 is dealt exactly once (${usedR.size} of ${due.length})`); }
  ok(themed === require('../src/served.json').filter(d => d.themed).length && themed === 1, 'the only themed day is the one already played; every later daily is a blend: ' + themed);
  console.log('daily runway: written rounds last to day', lastWritten, '| first day short of four written rounds:', firstGap, '| first computed final: day', firstFillFinal); }
ok(JSON.stringify(C.dailyPlan(4).modes) === JSON.stringify(['geo', 'hist', 'lang', 'sky', 'est']) && JSON.stringify(C.dailyPlan(5).modes) === JSON.stringify(['life', 'exp', 'arts', 'geo', 'hist']), 'days 4 and 5 between them use all eight games');
ok(C.dailyPlan(0) === C.dailyPlan(1) && C.dailyPlan(-5) === C.dailyPlan(1), 'days before the start fall back to day 1');
// the ledger: once a day is in it, that day is fixed, and the days after it still never repeat a round
{ const ledger = [1, 2, 3, 4, 5, 6, 7].map(n => { const p = C.dailyPlan(n); return { rounds: p.rounds, final: p.final.id, ...(p.themed ? { themed: true } : {}), ...(p.modes ? { modes: p.modes } : {}) }; }), S2 = C.makeSchedule(999, ledger), seen2 = new Set();
  for (let n = 1; n <= 7; n++) ok(JSON.stringify(S2.plan(n).rounds) === JSON.stringify(C.dailyPlan(n).rounds) && S2.plan(n).final.id === C.dailyPlan(n).final.id, 'a day in the ledger is served as recorded, whatever the shuffle: day ' + n);
  for (let n = 1; n <= 120; n++) for (const id of S2.plan(n).rounds) { if (!C.ROUND[id]) continue; ok(!seen2.has(id), 'no repeat after a longer ledger: ' + id); seen2.add(id); } }
ok(C.pastRounds(1).length === 0 && C.pastRounds(4).length === 15 && C.pastRounds(4).every(id => SERVED3.flat().includes(id)), 'single games may deal only rounds from days already past');
for (const r of Object.values(C.ROUND)) { const t = C.readSecs(r); ok(t >= 2 && t <= 15 && Number.isInteger(t), 'reading time ' + r.id + ' ' + t); }
ok(C.orderPct([0, 1, 2, 3]) === 1 && Math.abs(C.orderPct([1, 0, 2, 3]) - 2 / 3) < 1e-9 && Math.abs(C.orderPct([1, 0, 3, 2]) - 1 / 3) < 1e-9 && C.orderPct([2, 0, 3, 1]) === 0 && C.orderPct([3, 2, 1, 0]) === 0 && C.orderPct([0, 1, 2, 3, 4]) === 1 && Math.abs(C.orderPct([0, 2, 1, 3, 4]) - 0.8) < 1e-9, 'put-in-order credit: all right 1, one swap 2/3, two swaps 1/3, half the pairs or fewer 0');
ok(C.sortPct([0, 1, 1, 0, 1], [{ b: 0 }, { b: 1 }, { b: 1 }, { b: 0 }, { b: 1 }]) === 1 && Math.abs(C.sortPct([1, 1, 1, 0, 1], [{ b: 0 }, { b: 1 }, { b: 1 }, { b: 0 }, { b: 1 }]) - 0.6) < 1e-9 && C.sortPct([1, 0, 1, 0, 1], [{ b: 0 }, { b: 1 }, { b: 1 }, { b: 0 }, { b: 1 }]) < 0.21 && C.sortPct([1, 0, 0, 1, 0], [{ b: 0 }, { b: 1 }, { b: 1 }, { b: 0 }, { b: 1 }]) === 0, 'sorting credit: all right 1, one wrong 0.6, two wrong 0.2, none right 0');
ok(C.matchPct([0, 1, 2, 3]) === 1 && Math.abs(C.matchPct([0, 1, 3, 2]) - 1 / 3) < 1e-9 && C.matchPct([0, 2, 3, 1]) === 0 && C.matchPct([1, 0, 3, 2]) === 0, 'matching credit: four right 1, two right 1/3, one or none 0');
{ let sum = 0, n = 0; const perm = (a, k = []) => a.length ? a.forEach((x, i) => perm(a.filter((_, j) => j !== i), [...k, x])) : (sum += C.orderPct(k), n++); perm([0, 1, 2, 3]); ok(n === 24 && sum / n < 0.2, `a random order of four averages ${(sum / n).toFixed(3)} of full credit`); }
{ // difficulty targets: daily rounds rated 4 to 8, and a Final Clue that is the hardest question of its day, about 8.5 on average
  const DIFF = require('../src/difficulty.json'), LED = require('../src/served.json').length, fd = [], themedFinals = new Set(B.themes.map(t => t.final.id));
  ok(B.finals.every(f => typeof DIFF[f.id] === 'number' && DIFF[f.id] >= 4 && DIFF[f.id] <= 10), 'every Final Clue has a difficulty estimate; missing: ' + B.finals.filter(f => typeof DIFF[f.id] !== 'number').map(f => f.id));
  for (let n = LED + 1; n <= LED + 40; n++) { const p = C.dailyPlan(n); if (p.themed) continue; ok(!p.modes.some((m, j) => C.NOFILL.includes(m) && !C.ROUND[p.rounds[j]]), `day ${n}: a game with written rounds only never takes the computed slot`);
    const rd = p.rounds.filter(id => C.ROUND[id]).map(id => DIFF[id]); ok(rd.every(d => d >= 4 && d <= 8), `day ${n}: written rounds are rated 4 to 8 (${rd.join(' ')})`);
    if (!p.final.fill && fd.length < 60) { const d = DIFF[p.final.id]; fd.push(d); ok(d >= 8 && d >= Math.max(...rd, 0), `day ${n}: the Final Clue (${p.final.id}, ${d}) is at least as hard as every round that day`); } }
  const mean = fd.reduce((a, b) => a + b, 0) / fd.length; { const pool = B.finals.filter(f => DIFF[f.id] >= 8).map(f => DIFF[f.id]), pm = pool.reduce((a, b) => a + b, 0) / pool.length; ok(fd.length >= 34 && mean >= 8.3 && mean <= 8.7 && pool.length >= 60 && pm >= 8.4 && pm <= 8.6, `the next ${fd.length} Final Clues average ${mean.toFixed(2)}; all ${pool.length} hard ones average ${pm.toFixed(2)}`); }
  console.log(`difficulty: the next ${fd.length} Final Clues average ${mean.toFixed(2)}; rounds outside 4 to 8 held back from the daily: ${Object.values(C.ROUND).filter(r => DIFF[r.id] < 4 || DIFF[r.id] > 8).map(r => r.id).join(', ')}`);
  for (const f of B.finals) ok(C.matches(f.answer, f.accept) && f.accept.every(a => a === a.toLowerCase()), 'the stated answer to ' + f.id + ' is accepted as typed'); }
ok(C.readSecs({ prompt: 'One two three four five six seven eight nine ten eleven twelve thirteen fourteen fifteen sixteen' }) === 4 && C.readSecs({ prompt: 'Short' }) === 2, 'reading time is a quarter of a second a word');
// every written round and most finals carry a longer story; new-category rounds are complete
for (const r of Object.values(C.ROUND)) { ok(typeof r.deep === 'string' && r.deep.split(' ').length >= 25, 'longer story ' + r.id); ok(r.deep !== r.explain, 'longer story adds to the explanation ' + r.id); ok(!/undefined|NaN/.test(r.deep), 'clean text ' + r.id); }
{ const DIFF = require('../src/difficulty.json'), ids = Object.keys(C.ROUND); ok(ids.every(id => Number.isInteger(DIFF[id]) && DIFF[id] >= 3 && DIFF[id] <= 9), 'every written round has a difficulty estimate from 3 to 9; missing: ' + ids.filter(id => !Number.isInteger(DIFF[id])).slice(0, 6)); }
ok(B.finals.filter(f => !f.deep).length <= 2, 'finals without a longer story: ' + B.finals.filter(f => !f.deep).map(f => f.id));
for (const m of ['hist', 'sky', 'earth', 'life', 'arts', 'field', 'built', 'ideas', 'matter', 'world']) { ok(B[m].length >= 6, m + ' has at least six rounds'); for (const r of B[m]) {
  ok(r.mode === m && ['est', 'lang', 'order', 'sort', 'match', 'spot'].includes(r.engine) && r.title && r.prompt && r.sources.length >= 1 && r.sources.every(x => /^https:\/\/en\.wikipedia\.org\/wiki\//.test(x.u)), 'fields ' + r.id);
  if (r.engine === 'lang') ok(r.ev.length >= 2 && r.choices.length >= 3 && r.correct < r.choices.length && r.hints.length >= 1 && r.hints.length <= 2 && r.parts.length >= 1 && r.explain && r.tag, 'evidence round ' + r.id);
  else if (r.engine === 'match') ok(r.pairs.length === 4 && new Set(r.pairs.map(p => p[0])).size === 4 && new Set(r.pairs.map(p => p[1])).size === 4 && r.hints.length === 2 && r.explain && r.tag, 'matching round ' + r.id);
  else if (r.engine === 'sort') ok(r.items.length >= 4 && r.bins.length === 2 && r.items.some(x => x.b === 0) && r.items.some(x => x.b === 1) && r.hints.length === 2 && r.explain && r.tag, 'sorting round ' + r.id);
  else if (r.engine === 'spot') ok(r.zones.length >= 3 && r.zones.some(z => z.k === r.correct) && r.zones.every(z => z.t && r.figure.includes(`data-z="${z.k}"`)) && (r.figure.match(/data-z="([a-z]+)"/g) || []).every(a => r.zones.some(z => a === `data-z="${z.k}"`)) && r.hints.length === 2 && r.explain && r.tag, 'diagram round ' + r.id);
  else if (r.engine === 'order') ok(r.items.length >= 4 && r.items.length <= 5 && r.items.every(x => x.t && x.v) && new Set(r.items.map(x => x.t)).size === r.items.length && r.ends.length === 2 && r.hints.length === 2 && r.explain && r.tag, 'put-in-order round ' + r.id);
  else { const a = r.answer(); ok(isFinite(a) && r.mental && C.estPct(r, a) === 1, 'estimate round ' + r.id);
    if (r.input.type === 'slider') { ok(a > r.input.min && a < r.input.max, 'slider holds answer ' + r.id); ok(C.estPct(r, Math.round(a / r.input.step) * r.input.step) === 1, 'slider stop earns full credit ' + r.id); }
    else ok(C.estPct(r, C.parseNumber(String(Math.round(a)), r.input)) === 1, 'typed answer ' + r.id); } } }
{ const g = id => B.hist.concat(B.sky, B.earth, B.life, B.arts).find(r => r.id === id).answer();
  ok(g('h-east-west') === 977 && g('h-flight-moon') === 66 && g('a-numerals') === 1813 && g('a-octave') === 1760 && g('l-codons') === 64 && g('l-mendel') === 25 && g('l-cell') === 4 && g('l-breath') === 8640 && g('s-ocean') === 2500 && g('s-quake') === 1000, 'new-category arithmetic');
  ok(Math.abs(g('s-moons') - 3.668) < 0.001 && Math.abs(g('s-echo') - 2.533) < 0.001, 'moon sums'); ok(Math.abs(152.1 / 147.1 - 1.034) < 0.001, 'orbit varies by about 3%'); ok(2600 - 30 > 30 + 1969, 'Cleopatra is nearer the Moon landing'); ok(1325 - 1096 > 200, 'Oxford is older by two centuries'); }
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
  if (r.input.type === 'number') { ok(C.estPct(r, a * 1.02) === 1 && C.estPct(r, a * 1.2) > (r.tight ? 0.2 : 0.3) && C.estPct(r, a * 1.2) < (r.tight ? 0.7 : 1) && C.estPct(r, a * 1.1) > 0.6 && C.estPct(r, a * 3) === 0, 'number near miss ' + r.id); }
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
ok(C.matches('Sindhu', acc('f-indus')) && C.matches('the word is sindhu', acc('f-indus')) && !C.matches('Indus', acc('f-indus')) && !C.matches('Hindu', acc('f-indus')) && !C.matches('Ganges', acc('f-indus')) && !C.matches('', acc('f-indus')), 'indus');
ok(C.matches('Cauvery', acc('f-kaveri')) && C.matches('Kāverī', acc('f-kaveri')) && C.matches('kaveri river', acc('f-kaveri')) && C.matches('Kavery', acc('f-kaveri')) && !C.matches('Krishna', acc('f-kaveri')), 'kaveri spellings');
ok(C.matches('hemoglobin', acc('f-hemoglobin')) && C.matches('Hemoglobn', acc('f-hemoglobin')) && !C.matches('myoglobin', acc('f-hemoglobin')), 'hemoglobin');
ok(C.matches('Mt. Kailash', acc('f-kailash')) && C.matches('Kailasa', acc('f-kailash')) && C.matches('mount kailas', acc('f-kailash')) && !C.matches('Everest', acc('f-kailash')), 'kailash');
ok(C.matches('The Mid-Atlantic Ridge', acc('f-ridge')) && C.matches('mid atlantic ridge', acc('f-ridge')) && C.matches('King Sejong the Great', acc('f-hangul')) && C.matches('sejong', acc('f-hangul')) && !C.matches('Hangul', acc('f-hangul')) && C.matches('Nieuw Amsterdam', acc('f-amsterdam')) && C.matches('new amsterdam', acc('f-amsterdam')) && !C.matches('New York', acc('f-amsterdam')), 'misc finals');
ok(C.matches('five', acc('f-china')) && C.matches('5 time zones', acc('f-china')) && !C.matches('four', acc('f-china')) && !C.matches('15', acc('f-china')) && !C.matches('nine zones', acc('f-china')) && C.matches('in 2061', acc('f-halley')) && !C.matches('2062', acc('f-halley')) && !C.matches('1986 and 2061', acc('f-halley')) && C.matches('36 views', acc('f-hokusai')) && C.matches('Thirty-six', acc('f-hokusai')) && !C.matches('35', acc('f-hokusai')) && !C.matches('thirty-five', acc('f-hokusai')) && C.matches('Kibo', acc('f-kilimanjaro')) && !C.matches('Shira', acc('f-kilimanjaro')) && C.matches('the Beas river', acc('f-punjab')) && !C.matches('Ravi', acc('f-punjab')) && C.matches('Yamuna', acc('f-taj')) && !C.matches('Ganges', acc('f-taj')) && C.matches('Rosinante', acc('f-quixote')) && C.matches('Temujin', acc('f-genghis')) && !C.matches('Genghis Khan', acc('f-genghis')) && C.matches('germanium', acc('f-mendeleev')) && !C.matches('gallium', acc('f-mendeleev')) && C.matches('Bernoulli numbers', acc('f-lovelace')) && C.matches('Justinian I', acc('f-hagia')) && !C.matches('Constantine', acc('f-hagia')) && C.matches('fermi', acc('f-fermi')) && C.matches('Enrico Fermi', acc('f-fermi')) && !C.matches('Feynman', acc('f-fermi')), 'short answers stay strict');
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
ok(B.exp.every(r => r.engine === 'lang' ? r.choices && r.parts && r.hints && r.deep : EXP[r.id]), 'every two-step experiment has a model, and every single prediction has its choices, breakdown, hints and story');
{ // the Cyrillic round is a deduction: check that its evidence forces the answer
  const r = B.lang.find(r => r.id === 'cyrillic-mongolian'), R = r.ev[0].n.split(' '), V = new Set(r.ev[1].n.split(' ')), names = r.choices.map(c => c.n);
  const odd = w => [...w].filter(c => !R.includes(c)), vowelsLeft = w => [...w].filter(c => V.has(c)).length;
  ok(R.length === 33 && new Set(R).size === 33 && V.size === 10 && [...V].every(v => R.includes(v)), 'the Cyrillic round shows 33 distinct letters and ten vowels among them');
  ok(names.filter(w => odd(w).length).length === 2 && names.filter(w => odd(w).length && vowelsLeft(w) === 0).length === 1 && names.findIndex(w => odd(w).length && vowelsLeft(w) === 0) === r.correct, 'two of its names have a letter outside the 33, and only the answer is left with no vowel without it');
  ok(!r.ev.some(e => /[өүӨҮ]/.test(e.n)) && !/[өүӨҮ]/.test(r.prompt), 'and the two letters themselves are not shown before the answer');
}
ok(B.exp.filter(r => !r.engine).length === 10 && B.exp.filter(r => r.engine === 'lang').length === 11, 'ten modeled experiments and eleven classic ones');

// Doppler: end pitches do not depend on how far back you stand; the fall is centered beside you and never rises
{ const d = EXP.doppler, [hi, lo] = d.ends();
  ok(Math.abs(hi - 700 / (1 - 25 / 343)) < 1e-9 && Math.abs(lo - 700 / (1 + 25 / 343)) < 1e-9, 'doppler end pitches');
  for (const v of ['A', 'B']) { const dd = d.dist(v); let prev = Infinity, mono = true; for (let x = -5000; x <= 5000; x += 5) { const f = d.f(x, dd); if (f > prev + 1e-9) mono = false; prev = f; }
    ok(mono, 'doppler pitch never rises ' + v); ok(Math.abs(d.f(0, dd) - 700) < 1e-9, 'true note beside you ' + v); ok(Math.abs(d.f(-1e6, dd) - hi) < 0.01 && Math.abs(d.f(1e6, dd) - lo) < 0.01, 'same end pitches ' + v);
    const h = d.slide(dd) / 2; ok(Math.abs((d.f(-h, dd) - d.f(h, dd)) / (hi - lo) - 0.5) < 0.01, 'half the fall inside the stated stretch ' + v); }
  ok(d.slide(50) === 10 * d.slide(5), 'ten times farther back, ten times longer slide');
  const L = d.listen('A')[0]; ok(L.freq.length === L.gain.length && L.freq[0] > 700 && L.freq[L.freq.length - 1] < 700 && [...L.gain].every(g => g > 0 && g < 0.2), 'doppler clip follows the model'); }
ok(Array.isArray(EXP.bottles.listen('A')) && EXP.bottles.listen('A').length === 3 && EXP.bottles.listen('B')[0].tone === 620, 'bottle tones still wired');

/* ---------------------------------------------------------------- the endless run's computed bank
   Nothing here trusts the game's own arithmetic. Every calculated template is recomputed from the text the player sees, by a
   different method; every map question is recomputed on the WGS84 ellipsoid with GeographicLib (the game uses a sphere);
   every city is matched to the GeoNames gazetteer; every country area is re-measured from its mapped outline. */
esbuild.buildSync({ entryPoints: [path.join(ROOT, 'src/quick.js')], bundle: true, format: 'cjs', platform: 'node', outfile: path.join(ROOT, 'test/.quick.cjs'), logLevel: 'error' });
require(path.join(ROOT, 'dist/cities.js')); require(path.join(ROOT, 'dist/words.js'));
const Q = require('./.quick.cjs');
const num = t => +String(t).replace(/−/g, '-').replace(/[^\d.\-:]/g, '');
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
  mult: r => { const [a, b] = r.given[0][1].split(' × ').map(Number); let t = 0; for (let i = 0; i < b; i++) t += a; return t; },
  pct: r => { const n = num(r.given[0][1]), p = num(r.given[1][1]); let t = 0; for (let i = 0; i < p; i++) t += n; return t / 100; },
  temp: r => { const t = r.given[0][1], v = num(t.slice(0, -2)); return /C$/.test(t) ? v * 1.8 + 32 : (v - 32) / 1.8; },
  frac: r => { const m = r.given[0][1].match(/(\d+) out of (\d+)/); return 100 * m[1] / m[2]; },
  thunder: r => num(r.given[0][1]) * num(r.given[1][1]) / 1000,
  fall: r => { const t = num(r.given[0][1].split(' ')[0]), g = num(r.given[1][1].split(' ')[0]); let d = 0, v = 0; const n = 200000, dt = t / n; for (let i = 0; i < n; i++) { d += v * dt + g * dt * dt / 2; v += g * dt; } return d; }, // step-by-step, not the formula
  signal: r => num(r.given[0][1].split(' ')[0]) * 1e6 / num(r.given[1][1].split(' ')[0]) / 60,
  semitone: r => { let f = num(r.given[0][1]); const n = num(r.given[2][1]); for (let i = 0; i < n; i++) f *= Math.pow(2, 1 / 12); return f; },
  heart: r => num(r.given[0][1]) * ({ '1 hour': 60, '24 hours': 24 * 60, '7 days': 7 * 24 * 60 })[r.given[1][1]],
  halflife: r => 100 * Math.exp(-Math.LN2 * num(r.given[1][1].split(' ')[0]) / num(r.given[0][1].split(' ')[0])),
  scale: r => num(r.given[1][1]) * num(r.given[0][1].split(':')[1]) / 100 / 1000,
  compound: r => { let v = 1; const g = num(r.given[0][1].split('%')[0]), n = num(r.given[1][1]); for (let i = 0; i < n; i++) v += v * g / 100; return (v - 1) * 100; },
};
ok(Q.QUICK.templates.length === Object.keys(CHECK).length && Q.QUICK.templates.every(t => CHECK[t]), 'a check for every calculated template');
let qn = 0; const distinct = {};
for (const t of Q.QUICK.templates) { const sigs = new Set(); for (let seed = 1; seed <= 600; seed++) {
  const id = `q:math:${t}:${seed}`, r = Q.quickRound(id), again = Q.quickRound(id), a = r.answer(); qn++; sigs.add(Q.quickSig(id));
  ok(r.engine === 'est' && C.MODES[r.mode] && r.title && r.prompt && r.mental && Array.isArray(r.given), 'quick fields ' + id);
  ok(JSON.stringify(r.given) === JSON.stringify(again.given) && again.answer() === a && Q.quickSig(id) === Q.quickSig(id), 'quick round rebuilds identically ' + id);
  ok(isFinite(a) && Math.abs(a - CHECK[t](r)) < 1e-6 * Math.max(1, Math.abs(a)), `quick answer ${id}: ${a} vs ${CHECK[t](r)}`);
  ok(C.estPct(r, a) === 1 && C.estPct(r, a + 3 * Math.abs(a) + 40) === 0, 'quick scoring ends ' + id);
  if (r.input.type === 'slider') { ok(a > r.input.min && a < r.input.max, 'quick slider holds answer ' + id + ' ' + a); const snap = Math.round(a / r.input.step) * r.input.step; ok(C.estPct(r, snap) === 1, 'quick slider stop earns full credit ' + id); }
  else { const d = Math.pow(10, Math.max(1, r.digits || 0)), typed = C.parseNumber(String(Math.round(a * d) / d), r.input); ok(typed != null && C.estPct(r, typed) === 1, 'quick typed answer ' + id); ok(C.parseNumber('12 ' + (r.unit || ''), r.input) != null, 'typed unit is read ' + id + ' "' + r.unit + '"'); }
  ok(!/NaN|undefined|Infinity/.test(r.mental + r.prompt + r.title + JSON.stringify(r.given)), 'quick text clean ' + id);
  (r.sources || []).forEach(src => ok(/^https:\/\//.test(src.u) && src.t, 'quick source ' + id));
} distinct[t] = sigs.size; }

// ---- the tables behind the map questions, each against a second source
const CITY = window.OXBOW_CITIES, LANDS = window.OXBOW_LANDS, QC = window.OXBOW_QCOUNT; ok(CITY.length >= 200 && Q.QUICK.cities === CITY.length && LANDS.length >= 100, 'tables loaded');
ok(new Set(CITY.map(c => c[0])).size === CITY.length, 'no two cities share a name');
{ const gn = require('all-the-cities'), plain = t => t.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z]/g, '');
  const ALT = { Chattogram: 'Chittagong', Frankfurt: 'Frankfurt am Main', Naypyidaw: 'Nay Pyi Taw', 'New York': 'New York City', 'Panama City': 'Panama', Ulaanbaatar: 'Ulan Bator' }; // the same places under the gazetteer's spelling
  const cell = new Map(); for (const g of gn) { const k = Math.floor(g.loc.coordinates[0]) + ':' + Math.floor(g.loc.coordinates[1]); (cell.get(k) || cell.set(k, []).get(k)).push(g); }
  let worst = 0;
  for (const c of CITY) { let best = Infinity; for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) for (const g of cell.get((Math.floor(c[2]) + i) + ':' + (Math.floor(c[3]) + j)) || []) { if (plain(g.name) !== plain(c[0]) && plain(g.name) !== plain(ALT[c[0]] || '')) continue; best = Math.min(best, d3.geoDistance([c[2], c[3]], g.loc.coordinates) * 6371); }
    ok(best <= 15, `${c[0]} sits within 15 km of the same place in GeoNames (${best.toFixed(1)} km)`); if (best < Infinity) worst = Math.max(worst, best); }
  console.log('cities matched to GeoNames:', CITY.length, 'largest gap', worst.toFixed(1), 'km'); }
const neArea = new Map();
{ const wc = new Map(require('world-countries').map(c => [c.name.common, c])), ne = JSON.parse(fs.readFileSync(path.join(ROOT, 'data/ne/ne_50m_admin_0_countries.geojson')));
  const byA3 = new Map(ne.features.map(f => [f.properties.ADM0_A3 || f.properties.adm0_a3, f]));
  for (const [name, area] of LANDS) { const w = wc.get(name === 'Democratic Republic of the Congo' ? 'DR Congo' : name), f = w && byA3.get(w.cca3), outline = f ? d3.geoArea(f) * 6371.0088 ** 2 : NaN; neArea.set(name, outline);
    ok(w && w.unMember && Math.round(w.area) === area && area >= 10000, 'country row ' + name); ok(Math.abs(outline / area - 1) <= 0.05, `${name}: listed area within 5% of its outline (${(outline / area).toFixed(3)})`); } }

// ---- every map question, enumerated
const { Geodesic } = require('geographiclib-geodesic'), WGS = Geodesic.WGS84, N = CITY.length;
const sph = CITY.map(a => CITY.map(b => Q.greatCircleKm(a, b))), ell = CITY.map(a => CITY.map(b => WGS.Inverse(a[3], a[2], b[3], b[2]).s12 / 1000));
const count = { pin: 0, ns: 0, km: 0, near: 0, area: 0 }; let worstModel = 0, tightNs = 99, tightNear = 99, tightArea = 99;
for (let i = 0; i < N; i++) { const c = CITY[i], r = Q.quickRound('q:pin:' + i); count.pin++;
  ok(typeof c[0] === 'string' && c[0] && c[1] && Math.abs(c[2]) <= 180 && Math.abs(c[3]) <= 85, 'city row ' + c[0]);
  ok(r.mode === 'pin' && r.answer.lon === c[2] && r.answer.lat === c[3] && r.prompt.includes(c[0]) && r.hints.length >= 1 && r.sources.length === 1, 'pin round ' + c[0]);
  ok(!(c[2] > 73.5 && c[2] < 80.6 && c[3] > 32.2 && c[3] < 36.95), 'no pin inside the Kashmir box ' + c[0]); }
for (let i = 0; i < N; i++) for (let j = i + 1; j < N; j++) {
  const A = CITY[i], B = CITY[j], ns = Q.quickRound(`q:ns:${i}:${j}`), km = Q.quickRound(`q:km:${i}:${j}`), gap = Math.abs(A[3] - B[3]);
  ok(!!ns === (gap >= 3 && gap <= 20), `north-or-south asked only with a clear gap ${A[0]}/${B[0]}`);
  if (ns) { count.ns++; tightNs = Math.min(tightNs, gap); const north = /north\?$/.test(ns.prompt), want = (A[3] > B[3]) === north ? 0 : 1;
    ok(/farther (north|south)\?$/.test(ns.prompt) && ns.correct === want && ns.choices[0].t.startsWith(A[0] + ', ') && ns.choices[1].t.startsWith(B[0] + ', ') && ns.explain.startsWith((want ? B : A)[0] + '.'), `north-or-south answer ${A[0]}/${B[0]}`); }
  ok(!!km === (sph[i][j] >= 500), `distance asked only beyond 500 km ${A[0]}/${B[0]}`);
  if (km) { count.km++; const a = km.answer(), e = ell[i][j]; worstModel = Math.max(worstModel, Math.abs(a - e) / e);
    ok(Math.abs(a - d3.geoDistance([A[2], A[3]], [B[2], B[3]]) * 6371) < 1e-6 * a && Math.abs(a - e) / e < 0.006, `distance ${A[0]}–${B[0]}: ${a.toFixed(0)} km on the sphere, ${e.toFixed(0)} on the ellipsoid`);
    ok(a < km.input.max && C.estPct(km, e) === 1 && C.estPct(km, Math.round(a / 100) * 100) === 1, `distance slider and credit ${A[0]}–${B[0]}`); }
}
ok(Q.quickRound('q:ns:5:5') === null && Q.quickRound('q:ns:9:3') === null && Q.quickRound('q:km:3:99999') === null && Q.quickRound('q:near:1:1:2') === null && Q.quickRound('q:near:1:5:3') === null, 'malformed map ids are refused');
for (let x = 0; x < N; x++) for (let i = 0; i < N; i++) { if (i === x) continue; for (let j = i + 1; j < N; j++) { if (j === x) continue;
  const lo = Math.min(sph[x][i], sph[x][j]), q = Math.max(sph[x][i], sph[x][j]) / lo; if (!(lo >= 300 && q >= 1.3 && q <= 2.5)) continue; count.near++; tightNear = Math.min(tightNear, q);
  if ((sph[x][i] < sph[x][j]) !== (ell[x][i] < ell[x][j])) ok(false, `closer-to answer differs between sphere and ellipsoid: ${CITY[x][0]} / ${CITY[i][0]} / ${CITY[j][0]}`); } }
{ const r = C.rng(77); let built = 0; while (built < 20000) { const x = Math.floor(r() * N), i = Math.floor(r() * N), j = Math.floor(r() * N); if (x === i || x === j || i >= j) continue; const R = Q.quickRound(`q:near:${x}:${i}:${j}`), lo = Math.min(sph[x][i], sph[x][j]), q = Math.max(sph[x][i], sph[x][j]) / lo;
    ok(!!R === (lo >= 300 && q >= 1.3 && q <= 2.5), 'closer-to asked only with a clear margin'); if (!R) continue; built++;
    ok(R.correct === (ell[x][i] < ell[x][j] ? 0 : 1) && R.prompt.includes(CITY[x][0]) && R.choices[0].t.startsWith(CITY[i][0]) && R.choices[1].t.startsWith(CITY[j][0]) && R.explain.startsWith(CITY[R.correct ? j : i][0] + ','), `closer-to answer ${R.id}`); } }
for (let i = 0; i < LANDS.length; i++) for (let j = i + 1; j < LANDS.length; j++) { const A = LANDS[i], B = LANDS[j], R = Q.quickRound(`q:area:${i}:${j}`), q = Math.max(A[1], B[1]) / Math.min(A[1], B[1]);
  ok(!!R === (q >= 1.25 && q <= 5), `area asked only with a clear margin ${A[0]}/${B[0]}`); if (!R) continue; count.area++; tightArea = Math.min(tightArea, q);
  ok(R.correct === (A[1] > B[1] ? 0 : 1) && R.correct === (neArea.get(A[0]) > neArea.get(B[0]) ? 0 : 1) && R.choices[R.correct].t === (A[1] > B[1] ? A : B)[0] && R.explain.startsWith(R.choices[R.correct].t + ','), `area answer agrees in both sources ${A[0]}/${B[0]}`); }
ok(['pin', 'ns', 'km', 'near', 'area'].every(k => count[k] === QC[k]), `the published counts match the enumeration ${JSON.stringify(count)} vs ${JSON.stringify(QC)}`);
ok(QC.total >= 100000 && count.ns + count.km + count.area + count.pin >= 50000, 'the bank holds well over 100,000 map questions');
ok(Q.quickRound('q:pin:99999') === null && Q.quickRound('q:math:nope:1') === null && Q.quickRound('nile-fan') === null && Q.quickRound('q:area:0:99999') === null, 'bad quick ids are refused');

// ---- knowledge questions (capitals, borders, outlines), each fact set against the countries dataset again here
const CAPS = window.OXBOW_CAPS, BORD = window.OXBOW_BORD;
{ const wcAll = require('world-countries'), byName = new Map(wcAll.map(c => [c.name.common === 'DR Congo' ? 'Democratic Republic of the Congo' : c.name.common, c]));
  ok(CAPS.length >= 150 && !CAPS.some(c => ['Equatorial Guinea', 'Indonesia', 'Egypt', 'Iran', 'Israel', 'Burundi', 'South Africa', 'Bolivia', 'Netherlands', 'Malaysia', 'Sri Lanka'].includes(c[0])), 'countries whose capital is moving, split or contested are left out');
  ok(QC.cap === CAPS.length * 2 && QC.shape === LANDS.filter(l => l[3]).length, 'capital and outline counts');
  CAPS.forEach((c, i) => { const w = byName.get(c[0]); ok(w && w.unMember && w.capital.length === 1 && w.capital[0] === c[1], 'capital row ' + c[0]);
    for (const kind of ['cap', 'capof']) { const r = Q.quickRound(`q:${kind}:${i}`), right = kind === 'cap' ? c[1] : c[0];
      ok(r && r.choices.length === 4 && new Set(r.choices.map(o => o.t)).size === 4 && r.choices[r.correct].t === right && JSON.stringify(Q.quickRound(r.id).choices) === JSON.stringify(r.choices), `${kind} round ${c[0]}`);
      r.choices.forEach((o, k) => { if (k === r.correct) return; if (kind === 'cap') ok(o.t !== c[1] && CAPS.some(q => q[1] === o.t), 'a wrong capital is another country’s capital'); else ok(byName.get(o.t) && !byName.get(o.t).capital.includes(c[1]), 'a wrong country has a different capital'); }); } });
  let bdN = 0; const code = i => byName.get(BORD.n[i][0]).cca3, held = (x, z) => BORD.hold.some(([p, q]) => (p === x && q === z) || (p === z && q === x));
  for (const [x0, y0] of BORD.adj) for (const [x, y] of [[x0, y0], [y0, x0]]) { const r = Q.quickRound(`q:bd:${x}:${y}`), wx = byName.get(BORD.n[x][0]);
    ok(wx.borders.includes(code(y)), 'an agreed border is in the dataset: ' + BORD.n[x][0] + ' / ' + BORD.n[y][0]);
    if (BORD.skip.includes(x) || BORD.skip.includes(y)) { ok(r === null, 'a country with a disputed border is never asked about'); continue; }
    ok(r && r.choices.length === 4 && new Set(r.choices.map(o => o.t)).size === 4 && r.choices[r.correct].t === BORD.n[y][0], `border round ${BORD.n[x][0]} / ${BORD.n[y][0]}`); if (!r) continue; bdN++;
    r.choices.forEach((o, k) => { if (k === r.correct) return; const z = BORD.n.findIndex(q => q[0] === o.t), wz = byName.get(o.t);
      ok(z >= 0 && !wx.borders.includes(wz.cca3) && !wz.borders.includes(wx.cca3) && !BORD.skip.includes(z) && !held(x, z), `a wrong option does not border ${BORD.n[x][0]}: ${o.t}`); }); }
  ok(bdN === QC.bd, `border count ${bdN} vs ${QC.bd}`);
  const names = new Set(LANDS.map(l => l[0]));
  LANDS.forEach((l, i) => { const r = Q.quickRound('q:shape:' + i); if (!l[3]) { ok(r === null && true, 'no outline round ' + l[0]); return; }
    ok(/^M[\d ML Z]+Z$/.test(l[3]) && l[3].match(/\d+/g).every(v => +v >= 0 && +v <= 480), 'outline path is clean ' + l[0]);
    ok(r && r.figure.includes(l[3]) && r.choices.length === 4 && new Set(r.choices.map(o => o.t)).size === 4 && r.choices[r.correct].t === l[0] && r.choices.every(o => names.has(o.t) && LANDS.find(q => q[0] === o.t)[3]), 'outline round ' + l[0]); });
  ok(['India', 'Pakistan', 'China', 'Russia'].every(n => !LANDS.find(l => l[0] === n) || !LANDS.find(l => l[0] === n)[3]), 'outlines that depend on a disputed boundary are not drawn');
  QC.total === ['pin', 'ns', 'km', 'near', 'area', 'shape', 'cap', 'bd'].reduce((a, k) => a + QC[k], 0) || ok(false, 'published total'); }

// ---- four-option questions: 60,000 random draws of each kind, answers re-derived on the ellipsoid and from the outlines
{ const r = C.rng(4242), pick = (m, k) => { const st = new Set(); while (st.size < k) st.add(Math.floor(r() * m)); return [...st].sort((a, b) => a - b); }; let made = { n4: 0, c4: 0, a4: 0 };
  for (let t = 0; t < 60000; t++) {
    const p = pick(N, 4), R4 = Q.quickRound('q:n4:' + p.join(':')), north = p.reduce((a, b) => a + b, 0) % 2 === 0, byLat = p.slice().sort((a, b) => north ? CITY[b][3] - CITY[a][3] : CITY[a][3] - CITY[b][3]), clear = Math.abs(CITY[byLat[0]][3] - CITY[byLat[1]][3]) >= 3;
    ok(!!R4 === clear, 'farthest-north asked only with a clear leader'); if (R4) { made.n4++; ok(R4.correct === p.indexOf(byLat[0]) && new RegExp(north ? 'north' : 'south').test(R4.prompt) && R4.choices.every((o, k) => o.t.startsWith(CITY[p[k]][0] + ', ')), 'farthest-north answer ' + R4.id); }
    const x = Math.floor(r() * N), q = pick(N, 4); if (!q.includes(x)) { const R5 = Q.quickRound(`q:c4:${x}:${q.join(':')}`), ds = q.map(i => sph[x][i]).sort((a, b) => a - b), ok5 = ds[0] >= 300 && ds[1] / ds[0] >= 1.3, best = q.slice().sort((a, b) => ell[x][a] - ell[x][b])[0];
      ok(!!R5 === ok5, 'closest-of-four asked only with a clear margin'); if (R5) { made.c4++; ok(R5.correct === q.indexOf(best) && R5.prompt.includes(CITY[x][0]), 'closest-of-four answer agrees on the ellipsoid ' + R5.id); } }
    const a = pick(LANDS.length, 4), R6 = Q.quickRound('q:a4:' + a.join(':')), big = a.slice().sort((i, j) => LANDS[j][1] - LANDS[i][1]), ok6 = LANDS[big[0]][1] / LANDS[big[1]][1] >= 1.25, bigNE = a.slice().sort((i, j) => neArea.get(LANDS[j][0]) - neArea.get(LANDS[i][0]))[0];
    ok(!!R6 === ok6, 'largest-of-four asked only with a clear margin'); if (R6) { made.a4++; ok(R6.correct === a.indexOf(big[0]) && big[0] === bigNE, 'largest-of-four answer agrees in both sources ' + R6.id); }
  }
  ok(Q.quickRound('q:n4:3:2:5:9') === null && Q.quickRound('q:n4:1:2:3') === null && Q.quickRound('q:c4:5:1:5:7:9') === null && Q.quickRound('q:a4:1:1:2:3') === null, 'malformed four-option ids are refused');
  console.log('four-option draws that made a fair question, of 60,000 each:', JSON.stringify(made)); }

// ---- difficulty levels: each level only ever offers questions inside its own limits
{ const tierOf = name => CITY.find(c => name === c[0] || name.startsWith(c[0] + ','))[5];
  for (const lv of [0, 1, 2]) { const L = Q.LEVELS[lv]; for (const fam of ['pin', 'ns', 'near', 'km', 'area', 'shape', 'cap']) for (let t = 0; t < 150; t++) {
    const g = Q.nextQuick(fam, new Set(), [], lv), R = g && Q.quickRound(g.id); ok(!!R, `level ${lv} can deal ${fam}`); if (!R) continue; const v = g.id.split(':').slice(2).map(Number), kind = g.id.split(':')[1];
    if (['pin', 'ns', 'km', 'near', 'n4', 'c4'].includes(kind)) ok(v.every(i => CITY[i][5] <= L.tier), `level ${lv} keeps to its city tier: ${g.id}`);
    if (fam === 'ns' || fam === 'near' || fam === 'area') ok((R.choices.length === 4) === L.four, `level ${lv} offers ${L.four ? 'four' : 'two'} options: ${g.id}`);
    if (kind === 'ns') ok(Math.abs(CITY[v[0]][3] - CITY[v[1]][3]) >= L.ns, 'latitude margin at level ' + lv);
    if (kind === 'n4') { const lat = v.map(i => CITY[i][3]).sort((a, b) => /north/.test(R.prompt) ? b - a : a - b); ok(Math.abs(lat[0] - lat[1]) >= L.ns, 'four-way latitude margin at level ' + lv); }
    if (kind === 'near' || kind === 'c4') { const d = v.slice(1).map(i => sph[v[0]][i]).sort((a, b) => a - b); ok(d[1] / d[0] >= L.near, 'distance margin at level ' + lv); }
    if (kind === 'area' || kind === 'a4') { const ar = v.map(i => LANDS[i][1]).sort((a, b) => b - a); ok(ar[0] / ar[1] >= L.area && ar.every(x => x >= L.land), 'area margin at level ' + lv); }
    if (kind === 'shape') ok(LANDS[v[0]][1] >= L.land, 'outline size at level ' + lv);
  } }
  ok(Q.levelFor(0) === 0 && Q.levelFor(4) === 0 && Q.levelFor(5) === 1 && Q.levelFor(14) === 1 && Q.levelFor(15) === 2 && Q.levelFor(400) === 2, 'the level follows the streak');
  ok(CITY.filter(c => c[5] === 1).length >= 40 && CITY.every(c => [1, 2, 3].includes(c[5])) && Math.max(...Object.values(CITY.filter(c => c[5] === 1).reduce((a, c) => (a[c[1]] = (a[c[1]] || 0) + 1, a), {}))) <= 3, 'city tiers: enough first-tier cities, and no more than three from one country'); }

// ---- the daily run's computed round and computed final: fixed by the day, and always playable
for (let n = 4; n <= 400; n++) { for (const slot of [0, 1, 2, 3, 4]) { const id = `fill:${n}:${slot}`, r = Q.fillRound(id), again = Q.fillRound(id);
    ok(r && r.id === id && r.fill && C.MODES[r.mode] && ['lang', 'est', 'order', 'sort', 'match', 'spot'].includes(r.engine) && r.prompt && JSON.stringify(r.choices || r.given || r.items || r.pairs || r.figure) === JSON.stringify(again.choices || again.given || again.items || again.pairs || again.figure), 'computed daily round ' + id);
    ok(C.readSecs(r) >= 2, 'reading time for ' + id);
    if (r.engine === 'sort') ok(r.items.length === 5 && r.bins.length === 2 && r.hints.length === 2 && r.explain, 'computed sorting round is complete ' + id);
    else if (r.engine === 'match') ok(r.pairs.length === 4 && r.hints.length === 2 && r.explain, 'computed matching round is complete ' + id);
    else if (r.engine === 'order') ok(r.items.length === 4 && r.items.every(x => x.t && x.v) && r.hints.length === 2 && r.explain && r.ends.length === 2, 'computed put-in-order round is complete ' + id);
    else if (r.engine === 'lang') ok(r.correct >= 0 && r.correct < r.choices.length && Array.isArray(r.hints) && r.explain, 'computed choice round is complete ' + id);
    else if (r.engine === 'spot') ok(r.zones.length >= 3 && r.zones.some(z => z.k === r.correct) && r.hints.length === 2 && r.explain && r.figure.includes(`data-z="${r.correct}"`), 'computed tap-the-drawing round is complete ' + id);
    else ok(isFinite(r.answer()) && C.estPct(r, r.answer()) === 1, 'computed estimate round is complete ' + id); }
  const f = Q.fillFinal('fillfinal:' + n); ok(f && f.clue && f.answer && f.accept.includes(f.answer) && C.matches(f.answer, f.accept) && C.matches(f.answer.toLowerCase(), f.accept) && CAPS.some(c => c[1] === f.answer && f.clue.includes(c[0])), 'computed Final Clue ' + n); }
ok(Q.fillRound('fill:x:1') === null && Q.fillRound('q:pin:1') === null && Q.fillFinal('f-kailash') === null, 'other ids are not computed rounds');
{ const kinds = {}; for (let n = 4; n <= 200; n++) { const p = C.dailyPlan(n); if (!p.modes) continue; p.rounds.forEach(id => { if (!C.ROUND[id]) { const r = Q.fillRound(id); kinds[r.mode] = (kinds[r.mode] || 0) + 1; } }); } console.log('computed daily rounds by game over days 4 to 200:', JSON.stringify(kinds)); }

// ---- dealing: nothing asked twice, and nothing from the written bank
{ const asked = new Set(), ids = [], ROTA = ['pin', 'math', 'ns', 'shape', 'math', 'near', 'km', 'cap', 'math', 'area', 'bd', 'math']; let recent = [];
  for (let n = 0; n < 6000; n++) { let got = null; for (let k = 0; k < ROTA.length && !got; k++) got = Q.nextQuick(ROTA[(n + k) % ROTA.length], asked, recent, n < 40 ? 0 : n < 200 ? 1 : 2);
    ok(got && Q.quickRound(got.id) && got.id.startsWith('q:') && !C.ROUND[got.id], 'a dealt question is playable and computed'); ok(!asked.has(got.sig), 'never the same question twice: ' + got.id); asked.add(got.sig); ids.push(got.id);
    if (got.id.startsWith('q:math:')) { const t = got.id.split(':')[2]; ok(!recent.slice(-2).includes(t) || Q.QUICK.templates.length < 4, 'calculation types are spread out'); recent = [...recent, t].slice(-5); } }
  const pins = ids.filter(i => i.startsWith('q:pin:')); ok(new Set(pins).size === pins.length && pins.length === N, `all ${N} city pins come up once each and are then retired (${pins.length})`);
  const texts = new Set(ids.filter(i => i.startsWith('q:math:')).map(i => { const r = Q.quickRound(i); return r.prompt + JSON.stringify(r.given); })); ok(texts.size === ids.filter(i => i.startsWith('q:math:')).length, 'no calculation repeats with the same numbers');
  const fam = {}; ids.forEach(i => { const f = i.split(':')[1]; fam[f] = (fam[f] || 0) + 1; }); console.log('6,000 deals by family:', JSON.stringify(fam)); }
console.log('computed bank verified:', qn, 'calculation draws;', JSON.stringify(count), '| sphere vs ellipsoid, worst distance gap', (worstModel * 100).toFixed(2) + '%', '| tightest margins: latitude', tightNs.toFixed(2) + '°, closer-to ×' + tightNear.toFixed(3) + ', area ×' + tightArea.toFixed(3));
console.log('distinct questions seen per calculation type in 600 draws:', JSON.stringify(distinct));

// ---- pin targets, credit along a river, islets, and the speed bonus
{ const pins = GEO.filter(r => r.kind === 'imgpin' || r.kind === 'globe'); ok(pins.length >= 25 && pins.every(r => typeof r.target === 'string' && r.target.length > 8), 'every pin round says what the pin is scored against');
  { const light = fs.readFileSync(path.join(ROOT, 'dist/bank-geo.js'), 'utf8'), heavy = fs.readFileSync(path.join(ROOT, 'dist/plates.js'), 'utf8'); // the plates travel apart from the rounds
    ok(!/<path|<image|"svg"/.test(light) && light.length < 160000 && heavy.length > 500000, 'the rounds file carries no drawings: ' + light.length + ' ' + heavy.length);
    const full = v => v.svg !== undefined ? v.svg : full.r.views[v.ext] && full(full.r.views[v.ext]) + v.add;
    ok(C.plated() === true && GEO.every(r => { full.r = r; return r.views.every(v => typeof full(v) === 'string' && full(v).length > 60) && typeof full(r.reveal) === 'string' && full(r.reveal).length > 60; }), 'every plate and every reveal is whole again once the plates are in'); }
  const ts = GEO.find(r => r.id === 'tsangpo'); ok(/ringed/.test(ts.prompt) && /ringed/.test(ts.target) && ts.views.every(v => v.svg.includes('pl-ring')), 'the hairpin is ringed on the plate and named in the prompt');
  for (const r of GEO.filter(r => r.answer.along)) { const line = r.overlay.coordinates.flat(), far = line.reduce((a, p) => d3.geoDistance(p, [r.answer.lon, r.answer.lat]) > d3.geoDistance(a, [r.answer.lon, r.answer.lat]) ? p : a, line[0]);
    ok(C.kmToLine(far, r.overlay) < 1 && C.kmToLine([far[0], -60], r.overlay) > 1000 && C.pinPct(d3.geoDistance(far, [r.answer.lon, r.answer.lat]) * 6371, r.answer) < r.answer.along.pct, `${r.id}: the far end of the river is on the line and would otherwise score under the river credit`); }
  const p = [90.7, 23.2], ln = { type: 'LineString', coordinates: [[90, 23], [91, 23]] }; ok(Math.abs(C.kmToLine(p, ln) - 0.2 * 111.19) < 0.5 && Math.abs(C.kmToLine([92, 23], ln) - d3.geoDistance([92, 23], [91, 23]) * 6371) < 1, 'distance to a line');
  const islets = JSON.parse(fs.readFileSync(path.join(ROOT, 'dist/data/islets.json'))), dio = GEO.find(r => r.id === 'diomede'), nearDio = islets.coordinates.filter(([ring]) => ring.some(q => d3.geoDistance(q, [dio.answer.lon, dio.answer.lat]) * 6371 < 8));
  ok(nearDio.length >= 2 && dio.answer.kmax >= 40, `both Diomede islands are drawn on the globe and the result zooms in to them (${nearDio.length})`);
  ok(islets.coordinates.every(([ring]) => d3.geoArea({ type: 'Polygon', coordinates: [ring] }) < 0.01), 'islet outlines wind the right way');
  ok(/ZMAX = 1[0-9]{2}/.test(fs.readFileSync(path.join(ROOT, 'src/globe.js'), 'utf8')), 'the globe zooms far enough to show an islet');
  for (const r of GEO.filter(r => r.kind === 'imgpin' && !r.answer.region)) { const g = r.views[0].geo, px = r.answer.full / (d3.geoDistance([g.lw, r.answer.lat], [g.le, r.answer.lat]) * 6371 / 343); ok(px >= 17.9, `${r.id}: the full-marks zone is at least a fingertip wide (${px.toFixed(1)} px)`); }
  ok(C.speedTier(0)[1] === 50 && C.speedTier(3000)[1] === 50 && C.speedTier(3001)[1] === 30 && C.speedTier(10000)[1] === 30 && C.speedTier(10001)[1] === 10 && C.speedTier(30000)[1] === 10 && C.speedTier(30001)[1] === 0 && C.speedTier(30001)[2] === 'Slow Solve', 'speed tiers at their edges'); }

console.log('race times', rA.tA.toFixed(3), rA.tB.toFixed(3), rB.tB.toFixed(3));
console.log(fails ? `${fails} FAILED` : 'ALL UNIT CHECKS PASSED');
process.exit(fails ? 1 : 0);
