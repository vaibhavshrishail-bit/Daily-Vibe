// The computed questions of the six newer games, checked a second way. Every listed id is built and inspected, and each family's
// answers are recomputed here by a different route or compared with values copied separately from the cited pages.
const path = require('path'), esbuild = require('esbuild'), ROOT = path.join(__dirname, '..');
global.window = global; global.localStorage = { getItem: () => null, setItem() {} }; global.matchMedia = () => ({ matches: false });
for (const f of ['dist/bank-geo.js', 'src/bank.js', 'src/bank-more.js', 'src/deep.js', 'dist/cities.js', 'dist/words.js']) require(path.join(ROOT, f));
esbuild.buildSync({ entryPoints: [path.join(ROOT, 'src/quick2.js')], bundle: true, format: 'cjs', platform: 'node', outfile: path.join(ROOT, 'test/.quick2.cjs'), logLevel: 'error' });
esbuild.buildSync({ entryPoints: [path.join(ROOT, 'src/quick.js')], bundle: true, format: 'cjs', platform: 'node', outfile: path.join(ROOT, 'test/.quick.cjs'), logLevel: 'error' });
const M = require('./.quick2.cjs'), Q = require('./.quick.cjs'), W = window.OXBOW_WORDS, CITIES = window.OXBOW_CITIES;
let fails = 0; const ok = (c, m) => { if (!c) { fails++; if (fails <= 50) console.log('FAIL', m); } };
const right = r => r.choices[r.correct].t, numOf = t => +String(t).replace(/,/g, '').replace('−', '-').match(/-?[\d.]+/)[0], near = (a, b, e = 1e-6) => Math.abs(a - b) <= e * Math.max(1, Math.abs(b));
const all = {}, counts = {};
// ---- every listed question builds, reads sensibly and names a source
for (const fam of Object.keys(M.FAMILY).filter(f => M.FAMILY[f] !== 'logic')) { // the logic puzzles have their own solver, in unit3.js
  const list = M.moreList(fam); if (!list) continue; all[fam] = list; counts[fam] = list.length;
  ok(list.length > 0 && new Set(list).size === list.length, fam + ': ids are distinct');
  for (const id of list) {
    const r = Q.quickRound(id); if (!r) { ok(false, id + ' does not build'); continue; }
    ok(r.id === id && r.mode === M.FAMILY[fam] && r.prompt && r.title && Array.isArray(r.sources) && r.sources.length && r.sources.every(s => s && s.t && /^https:\/\//.test(s.u)), id + ' has a prompt, a title and sources');
    if (r.engine === 'lang') { const t = r.choices.map(c => c.t); ok(t.length >= 2 && t.length <= 4 && new Set(t).size === t.length && r.correct >= 0 && r.correct < t.length && typeof r.explain === 'string' && r.explain.length > 10, id + ' has distinct options and one right answer: ' + t.join(' | ')); if (!['first', 'pl', 'mohs'].includes(fam)) ok(t.length === 4, id + ' offers four options'); }
    else { const a = r.answer(); ok(isFinite(a) && r.tol && (r.tol.rel || r.tol.abs) && r.mental && (r.input.type !== 'slider' || (a >= r.input.min && a <= r.input.max)), id + ' has a finite answer inside its slider'); }
    ok(!/undefined|NaN|\[object/.test(JSON.stringify(r)), id + ' has no broken text');
  }
}
ok(Q.quickRound('q:exo:fi:99999') === null && Q.quickRound('q:first:5:4') === null && Q.quickRound('q:nope:1') === null && Q.quickRound('q:exp:pendL:999') === null && Q.quickRound('q:dna:0') === null, 'ids outside the lists are refused');
// ---- Language: rebuilt from the two source datasets here
{ const WC = require('world-countries'), DF = require('date-fns/locale'), code3 = { cs: 'ces', de: 'deu', et: 'est', fi: 'fin', fr: 'fra', hr: 'hrv', hu: 'hun', it: 'ita', nl: 'nld', pl: 'pol', pt: 'por', sk: 'slk', es: 'spa', sv: 'swe', tr: 'tur', ru: 'rus' };
  const byName = Object.fromEntries(WC.map(c => [c.name.common, c])); let n = 0;
  for (const [country, names] of W.exo) for (const [l, name] of Object.entries(names)) { const c = byName[country]; n++; ok(c && c.unMember && c.translations[code3[l]].common === name && new Intl.DisplayNames([l], { type: 'region' }).of(c.cca2) === name && name.toLowerCase() !== country.toLowerCase(), `${country} in ${l}: both sources give ${name}`); }
  for (const id of all.exo) { const r = Q.quickRound(id), [, , l, i] = id.split(':'), row = W.exo[+i]; ok(right(r) === row[0] && r.prompt.includes(`“${row[1][l]}”`) && r.ev.every(e => !r.choices.some(c => c.t === e.en)) && r.choices.every(c => W.exo.find(x => x[0] === c.t)[1][l]), id + ' asks about the right country'); }
  for (const id of all.exol) { const r = Q.quickRound(id), [, , i, l] = id.split(':'), row = W.exo[+i], shown = row[1][l]; ok(right(r) === W.langs[l] && r.parts.filter(p => p.n.toLowerCase() === shown.toLowerCase()).length === 1 && !r.choices.some(c => c.t === 'Russian'), id + ': only one of the four languages uses that name'); }
  const key = { zh: 'zhCN' }, EN = { day: ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'], mon: ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'] };
  for (const kind of ['day', 'mon']) for (const id of all[kind]) { const r = Q.quickRound(id), [, , l, k] = id.split(':'), loc = DF[key[l] || l];
    const a = kind === 'day' ? new Intl.DateTimeFormat(l, { weekday: 'long', timeZone: 'UTC' }).format(new Date(Date.UTC(2026, 10, 1 + +k))) : new Intl.DateTimeFormat(l, { month: 'long', timeZone: 'UTC' }).format(new Date(Date.UTC(2026, +k, 15)));
    const b = kind === 'day' ? loc.localize.day(+k, { width: 'wide', context: 'standalone' }) : loc.localize.month(+k, { width: 'wide', context: 'standalone' });
    ok(right(r) === EN[kind][+k] && r.prompt.includes(`“${a}”`) && a.toLowerCase() === String(b).toLowerCase() && r.parts.length === EN[kind].length && !r.ev.some(e => r.choices.some(c => c.t === e.en)), `${id}: ${a} is ${EN[kind][+k]} in both sources`); }
  ok(new Date(Date.UTC(2026, 10, 1)).getUTCDay() === 0, 'the reference week starts on a Sunday');
  for (const id of all.script) { const r = Q.quickRound(id), o = W.own[+id.split(':')[2]], uni = { 'Chinese characters': 'Han', Burmese: 'Myanmar' }[right(r)] || right(r); ok([...o[1]].filter(ch => /\p{L}/u.test(ch)).every(ch => new RegExp(`\\p{Script=${uni}}`, 'u').test(ch)) && r.ev[0].n === o[1], `${id}: every letter of ${o[1]} is ${uni}`); }
  console.log(`language: ${n} country names re-read from both datasets; ${all.day.length + all.mon.length} day and month names; ${all.script.length} script samples`);
}
// ---- History: years copied a second time from the fetched pages, in the table's order
{ const YEARS = [476, 622, 732, 800, 868, 1066, 1099, 1206, 1215, 1337, 1347, 1453, 1455, 1492, 1498, 1512, 1517, 1521, 1522, 1526, 1543, 1582, 1588, 1602, 1603, 1607, 1610, 1620, 1648, 1649, 1666, 1687, 1707, 1755, 1776, 1789, 1796, 1803, 1804, 1848, 1858, 1859, 1863, 1869, 1876, 1895, 1896,
    1903, 1912, 1914, 1914, 1917, 1918, 1928, 1929, 1939, 1945, 1945, 1947, 1957, 1961, 1965, 1969, 1980, 1989, 1991, 1994, 1996, 1997, 1999];
  ok(M.EVENTS.length === YEARS.length && M.EVENTS.every((e, i) => e[1] === YEARS[i]) && YEARS.every((y, i) => i === 0 || YEARS[i - 1] <= y) && new Set(M.EVENTS.map(e => e[0])).size === YEARS.length, 'the event table matches the second copy of the years and is in date order');
  let tight = 1e9; for (const id of all.first) { const r = Q.quickRound(id), [, , i, j] = id.split(':').map(Number), w = YEARS[i] < YEARS[j] ? i : j; tight = Math.min(tight, Math.abs(YEARS[i] - YEARS[j])); ok(right(r).toLowerCase() === M.EVENTS[w][0].toLowerCase() && Math.abs(YEARS[i] - YEARS[j]) >= 15, id + ' names the earlier event'); }
  for (const id of all.gap) { const r = Q.quickRound(id), [, , i, j] = id.split(':').map(Number); ok(r.answer() === Math.abs(YEARS[i] - YEARS[j]) && r.answer() >= 40, id + ' gap'); }
  for (const id of all.year) { const r = Q.quickRound(id); ok(r.answer() === YEARS[+id.split(':')[2]] && r.year === true, id + ' year'); }
  let seen = 0, r4 = 0; const rnd = (() => { let a = 7; return k => { a = (a * 1103515245 + 12345) % 2147483648; return a % k; }; })();
  for (let t = 0; t < 20000; t++) { const s = new Set(); while (s.size < 4) s.add(rnd(YEARS.length)); const ix = [...s].sort((a, b) => a - b), r = Q.quickRound('q:era4:' + ix.join(':')); seen++; if (!r) continue; r4++;
    const late = /last/.test(r.prompt), ys = ix.map(i => YEARS[i]).sort((a, b) => late ? b - a : a - b), w = M.EVENTS.findIndex(e => e[0].toLowerCase() === right(r).toLowerCase()); ok(YEARS[w] === ys[0] && Math.abs(ys[0] - ys[1]) >= 15 && r.choices.length === 4, 'q:era4:' + ix.join(':')); }
  console.log(`history: ${YEARS.length} events; ${all.first.length} which-came-first pairs (closest ${tight} years); ${r4} of ${seen} random four-event draws were fair and all were right`);
}
// ---- Sky and Stone
{ const RAD = Math.PI / 180, sph = (lat, dec, h) => Math.asin(Math.sin(lat * RAD) * Math.sin(dec * RAD) + Math.cos(lat * RAD) * Math.cos(dec * RAD) * Math.cos(h * RAD)) / RAD, DEC = [23.44, -23.44, 0];
  for (const id of all.sun) { const [, , c, s] = id.split(':').map(Number), r = Q.quickRound(id); ok(near(r.answer(), sph(CITIES[c][3], DEC[s], 0), 1e-9) && r.answer() >= 1, id + ' noon height by the spherical formula'); }
  let worst = 0; for (const id of all.dayl) { const [, , c, s] = id.split(':').map(Number), r = Q.quickRound(id); let up = 0; for (let h = -180; h < 180; h += 0.02) if (sph(CITIES[c][3], DEC[s], h) > 0) up += 0.02; worst = Math.max(worst, Math.abs(up / 15 - r.answer())); ok(Math.abs(up / 15 - r.answer()) < 0.01 && Math.abs(CITIES[c][3]) <= 60, id + ' daylight by stepping the Sun round the sky'); }
  for (const id of all.solar) { const [, , i, j] = id.split(':').map(Number), r = Q.quickRound(id); let d = Math.abs(CITIES[i][2] - CITIES[j][2]); if (d > 180) d = 360 - d; ok(near(r.answer(), d / 15, 1e-9) && d >= 30 && r.answer() <= 12, id + ' solar hours'); }
  // the NASA sheet, typed a second time: mass, diameter, density, gravity, day, distance, year, temperature
  const NASA = { Mercury: [0.330, 4879, 5429, 3.7, 4222.6, 57.9, 88.0, 167], Venus: [4.87, 12104, 5243, 8.9, 2802.0, 108.2, 224.7, 464], Earth: [5.97, 12756, 5514, 9.8, 24.0, 149.6, 365.2, 15], Mars: [0.642, 6792, 3934, 3.7, 24.7, 228.0, 687.0, -65], Jupiter: [1898, 142984, 1326, 23.1, 9.9, 778.5, 4331, -110], Saturn: [568, 120536, 687, 9.0, 10.7, 1432.0, 10747, -140], Uranus: [86.8, 51118, 1270, 8.7, 17.2, 2867.0, 30589, -195], Neptune: [102, 49528, 1638, 11.0, 16.1, 4515.0, 59800, -200] };
  ok(M.PLANETS.length === 8 && M.PLANETS.every(p => NASA[p[0]].every((v, k) => v === p[k + 1])), 'the planet table matches the second copy');
  for (const id of all.pl) { const [, , p, i, j] = id.split(':').map(Number), r = Q.quickRound(id), k = M.PROPS[p].k - 1, a = M.PLANETS[i][0], b = M.PLANETS[j][0], x = NASA[a][k], y = NASA[b][k]; ok(right(r) === (x > y ? a : b) && (k === 7 ? Math.abs(x - y) >= 20 : Math.max(x, y) / Math.min(x, y) >= 1.15), id + ' planet pair'); }
  for (const id of all.pl4) { const [, , p, ...ix] = id.split(':').map(Number), r = Q.quickRound(id), k = M.PROPS[p].k - 1, low = / (lowest|least|smallest|weakest|shortest|nearest) /.test(r.prompt), vals = ix.map(i => [NASA[M.PLANETS[i][0]][k], M.PLANETS[i][0]]).sort((a, b) => low ? a[0] - b[0] : b[0] - a[0]); ok(right(r) === vals[0][1] && vals[0][0] !== vals[1][0], id + ' four planets: ' + r.prompt); }
  for (const id of all.plx) { const [, , kind, i] = id.split(':'), r = Q.quickRound(id), P = NASA[M.PLANETS[+i][0]], E = NASA.Earth; ok(near(r.answer(), kind === 'w' ? P[1] / E[1] : kind === 'y' ? P[6] / E[6] : P[5] * 1e6 / 299792.458 / 60, 1e-9), id + ' planet ratio'); }
  ok(near(Q.quickRound('q:plx:l:2').answer(), 8.317, 1e-3) && near(Q.quickRound('q:plx:w:4').answer(), 11.21, 1e-3), 'sunlight reaches Earth in about 8.3 minutes; Jupiter is about 11.2 Earths wide');
  const MOHS = ['Talc', 'Gypsum', 'Calcite', 'Fluorite', 'Apatite', 'Orthoclase feldspar', 'Quartz', 'Topaz', 'Corundum', 'Diamond']; ok(JSON.stringify(M.MOHS) === JSON.stringify(MOHS), 'the Mohs list matches the page');
  for (const id of all.mohs) { const [, , i, j] = id.split(':').map(Number); ok(right(Q.quickRound(id)) === MOHS[Math.max(i, j)], id + ' the harder scratches'); }
  for (const id of all.mohs4) { const ix = id.split(':').slice(2).map(Number), r = Q.quickRound(id); ok(right(r) === MOHS[/softest/.test(r.prompt) ? Math.min(...ix) : Math.max(...ix)], id); }
  for (const id of all.quake) { const [, , a, b, k] = id.split(':'), r = Q.quickRound(id), d = b - a, want = k === 'a' ? 10 ** d : 10 ** (1.5 * d); ok(Math.abs(numOf(right(r)) / want - 1) < 0.02, `${id}: ${right(r)} against ${want.toFixed(0)}`); }
  let s4 = 0; const rnd = (() => { let a = 99; return k => { a = (a * 1103515245 + 12345) % 2147483648; return a % k; }; })();
  for (let t = 0; t < 20000; t++) { const s = new Set(); while (s.size < 4) s.add(rnd(CITIES.length)); const ix = [...s].sort((a, b) => a - b), se = rnd(3), r = Q.quickRound(`q:sun4:${se}:${ix.join(':')}`); if (!r) continue; s4++; const alt = ix.map(i => [sph(CITIES[i][3], DEC[se], 0), CITIES[i][0]]).sort((a, b) => b[0] - a[0]); ok(right(r).startsWith(alt[0][1] + ',') && alt[0][0] - alt[1][0] >= 4, 'sun4 ' + ix.join(':')); }
  console.log(`sky: ${all.sun.length} noon heights, ${all.dayl.length} day lengths (worst gap from the stepped Sun ${worst.toFixed(4)} h), ${all.solar.length} solar-time pairs, ${all.pl.length + all.pl4.length} planet comparisons, ${s4} random four-city draws`);
}
// ---- Body of Evidence
{ const PAGE = 'UUU=Phe,UUA=Leu,UCU=Ser,UAU=Tyr,UAA=Stop,UAG=Stop,UGU=Cys,UGA=Stop,UGG=Trp,CUU=Leu,CCU=Pro,CAU=His,CAA=Gln,CGU=Arg,AUU=Ile,AUA=Ile,AUG=Met,ACU=Thr,AAU=Asn,AAA=Lys,AGU=Ser,AGA=Arg,GUU=Val,GCU=Ala,GAU=Asp,GAA=Glu,GGU=Gly'.split(',').map(x => x.split('='));
  const THREE = { Phe: 'Phenylalanine', Leu: 'Leucine', Ser: 'Serine', Tyr: 'Tyrosine', Stop: 'Stop: no amino acid', Cys: 'Cysteine', Trp: 'Tryptophan', Pro: 'Proline', His: 'Histidine', Gln: 'Glutamine', Arg: 'Arginine', Ile: 'Isoleucine', Met: 'Methionine', Thr: 'Threonine', Asn: 'Asparagine', Lys: 'Lysine', Val: 'Valine', Ala: 'Alanine', Asp: 'Aspartic acid', Glu: 'Glutamic acid', Gly: 'Glycine' };
  const idx = c => 'UCAG'.indexOf(c[0]) * 16 + 'UCAG'.indexOf(c[1]) * 4 + 'UCAG'.indexOf(c[2]);
  ok(PAGE.every(([c, a]) => right(Q.quickRound('q:codon:' + idx(c))) === THREE[a]) && new Set(PAGE.map(p => p[1])).size === 21, 'the 27 codons read on the page, covering all 20 amino acids and stop, match the table');
  const tally = {}; for (let i = 0; i < 64; i++) { const a = right(Q.quickRound('q:codon:' + i)); tally[a] = (tally[a] || 0) + 1; ok(Q.quickRound('q:codon:' + i).prompt.includes(M.codon(i)), 'codon text'); }
  ok(tally.Methionine === 1 && tally.Tryptophan === 1 && tally.Leucine === 6 && tally.Serine === 6 && tally.Arginine === 6 && tally['Stop: no amino acid'] === 3 && Object.values(tally).reduce((a, b) => a + b, 0) === 64 && Object.keys(tally).length === 21, 'codon counts: ' + JSON.stringify(tally));
  for (const id of all.aa) { const r = Q.quickRound(id), name = Object.values(M.AA)[+id.split(':')[2]]; ok(+right(r) === tally[name], id + ' count for ' + name); }
  for (const id of all.dna) { const r = Q.quickRound(id), s = /5′-([ATGC]{6})-3′/.exec(r.prompt)[1], rc = s.split('').reverse().map(c => ({ A: 'T', T: 'A', G: 'C', C: 'G' }[c])).join(''); ok(right(r) === `5′-${rc}-3′` && r.choices.length === 4, id + ' partner strand of ' + s); }
  for (const id of all.charg) { const r = Q.quickRound(id), a = +id.split(':')[2]; ok(r.answer() === (100 - 2 * a) / 2, id); }
  const ph = (x, y) => { const s = new Set([x, y]); return s.has('A') && s.has('B') ? 'AB' : s.has('A') ? 'A' : s.has('B') ? 'B' : 'O'; };
  for (const id of all.abo) { const [, , i, j, t] = id.split(':').map(Number), g1 = M.GENO[i], g2 = M.GENO[j], T = M.BT[t]; let n = 0; for (const x of g1) for (const y of g2) if (ph(x, y) === T) n++; const r = Q.quickRound(id); ok(right(r) === `${n * 25}%` && r.parts.reduce((s, p) => s + numOf(p.n), 0) === 100, id + ` ${g1}×${g2} → ${T}`); }
  ok(right(Q.quickRound('q:abo:4:5:3')) === '0%' && right(Q.quickRound('q:abo:4:5:0')) === '50%' && right(Q.quickRound('q:abo:5:5:3')) === '100%' && right(Q.quickRound('q:abo:1:3:3')) === '25%', 'AB × O gives A or B only; O × O gives O; AO × BO gives O one time in four');
  // the standard red-cell chart, written out donor by donor
  const CHART = { 'O−': ['O−', 'O+', 'A−', 'A+', 'B−', 'B+', 'AB−', 'AB+'], 'O+': ['O+', 'A+', 'B+', 'AB+'], 'A−': ['A−', 'A+', 'AB−', 'AB+'], 'A+': ['A+', 'AB+'], 'B−': ['B−', 'B+', 'AB−', 'AB+'], 'B+': ['B+', 'AB+'], 'AB−': ['AB−', 'AB+'], 'AB+': ['AB+'] };
  for (let d = 0; d < 8; d++) for (let r = 0; r < 8; r++) ok(M.canGive(d, r) === CHART[M.BLOOD[d]].includes(M.BLOOD[r]), `chart: ${M.BLOOD[d]} to ${M.BLOOD[r]}`);
  const takes = r => M.BLOOD.filter((b, d) => M.canGive(d, r)).join(','); ok(takes(2) === 'O−,A−' && takes(5) === 'O−,O+,B−,B+' && takes(1) === 'O−,O+' && takes(7).split(',').length === 8, 'the three recipients read on the page (A−, B+, O+) and the universal recipient');
  for (const id of all.don) { const [, , r, d] = id.split(':').map(Number), q = Q.quickRound(id); ok(right(q) === M.BLOOD[d] && q.choices.filter(c => CHART[c.t].includes(M.BLOOD[r])).length === 1, id + ' one matching donor'); }
  for (const id of all.rec) { const [, , d, r] = id.split(':').map(Number), q = Q.quickRound(id); ok(right(q) === M.BLOOD[r] && q.choices.filter(c => CHART[M.BLOOD[d]].includes(c.t)).length === 1, id + ' one matching patient'); }
  for (const id of all.punn) { const [, , i, j, k] = id.split(':').map(Number), g1 = M.G3[i], g2 = M.G3[j]; let n = [0, 0, 0]; for (const x of g1) for (const y of g2) { const c = (x === 'a') + (y === 'a'); n[c === 2 ? 0 : c === 1 ? 1 : 2] += 25; } ok(right(Q.quickRound(id)) === `${[n[0], n[1], n[1] + n[2]][k]}%`, id); }
  ok(right(Q.quickRound('q:punn:1:1:0')) === '25%' && right(Q.quickRound('q:punn:1:1:1')) === '50%' && right(Q.quickRound('q:punn:1:1:2')) === '75%', 'two carriers: 25% affected, 50% carriers, 75% unaffected (the 3:1 ratio)');
  const g = (r, k) => numOf(r.given[k][1]);
  for (const id of all.vent) { const r = Q.quickRound(id); ok(near(r.answer(), g(r, 0) * g(r, 1)), id); } for (const id of all.card) { const r = Q.quickRound(id); ok(near(r.answer(), g(r, 0) * g(r, 1) / 1000), id); }
  for (const id of all.mag) { const r = Q.quickRound(id); ok(near(r.answer(), g(r, 0) * g(r, 1) * g(r, 2) / 1000), id); }
  for (const id of all.grow) { const r = Q.quickRound(id), n0 = numOf(r.ev[0].n), gmin = numOf(r.ev[1].n), k = +/is (\d+) doubling/.exec(r.hints[0])[1]; let v = n0; for (let t = 0; t < k; t++) v *= 2; const m = /after (?:(\d+) hours?)? ?(?:(\d+) minutes)?\?/.exec(r.prompt), mins = (+(m[1] || 0)) * 60 + (+(m[2] || 0)); ok(numOf(right(r)) === v && mins === gmin * k, `${id}: ${n0} doubling ${k} times over ${mins} min`); }
  for (const id of all.hw) { const r = Q.quickRound(id), N = numOf(r.given[0][1].replace('1 in ', '')), q = Math.sqrt(1 / N); ok(near(r.answer(), 100 * (1 - q * q - (1 - q) * (1 - q)), 1e-9), id); }
  console.log(`life: 64 codons, ${all.dna.length} DNA strands, ${all.abo.length} blood-group crosses, ${all.don.length + all.rec.length} transfusion matches, ${all.vent.length + all.card.length + all.mag.length + all.grow.length} calculations`);
}
// ---- Art of the Matter
{ const PC = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 }, pc = n => ((PC[n[0]] + (n.match(/♯/g) || []).length - (n.match(/♭/g) || []).length) % 12 + 12) % 12;
  const SIG = { C: 0, G: 1, D: 2, A: 3, E: 4, B: 5, 'F♯': 6, 'C♯': 7, F: -1, 'B♭': -2, 'E♭': -3, 'A♭': -4, 'D♭': -5, 'G♭': -6, 'C♭': -7 }, REL = { C: 'A', G: 'E', D: 'B', F: 'D', 'B♭': 'G', 'E♭': 'C' };
  ok(M.KEYS.length === 15 && M.KEYS.every(k => SIG[M.nn(k.t)] === k.sig), 'the fifteen major keys carry the signatures read on the page');
  for (const K of M.KEYS) { const sc = M.scaleOf(K.t).map(M.nn), steps = sc.map((n, i) => (pc(sc[(i + 1) % 7]) - pc(n) + 12) % 12), acc = sc.join('').replace(/[A-G]/g, '');
    ok(steps.join('') === '2212221' && new Set(sc.map(n => n[0])).size === 7 && acc.length === Math.abs(K.sig) && (K.sig >= 0 ? !acc.includes('♭') : !acc.includes('♯')), `${sc[0]} major: ${sc.join(' ')}`);
    const mn = M.scaleOf(M.above(K.t, 5, 9), true).map(M.nn); ok([...mn].sort().join() === [...sc].sort().join() && mn[0] === sc[5], `${mn[0]} natural minor uses the notes of ${sc[0]} major`); if (REL[sc[0]]) ok(mn[0] === REL[sc[0]], 'relative minor of ' + sc[0]); }
  ok(M.scaleOf([0, 0]).map(M.nn).join('') === 'CDEFGAB' && M.scaleOf([5, 0], true).map(M.nn).join('') === 'ABCDEFG', 'C major and A natural minor are the white keys');
  for (const id of all.key) { const [, , i, k] = id.split(':').map(Number), K = M.KEYS[i], r = Q.quickRound(id), name = M.nn(K.t), s = SIG[name]; ok(k === 0 ? right(r) === (s === 0 ? 'no sharps or flats' : `${Math.abs(s)} ${s > 0 ? 'sharp' : 'flat'}${Math.abs(s) === 1 ? '' : 's'}`) : k === 1 ? right(r) === `${name} major` : right(r) === `${M.scaleOf(K.t).map(M.nn)[5]} minor`, id + ': ' + right(r)); }
  for (const fam of ['deg', 'degm']) for (const id of all[fam]) { const [, , i, n] = id.split(':').map(Number), r = Q.quickRound(id), sc = r.parts[0].n.split(' '); ok(right(r) === sc[n - 1] && sc.length === 7, id); }
  const SEMI = { 'minor second': 1, 'major second': 2, 'minor third': 3, 'major third': 4, 'perfect fourth': 5, 'perfect fifth': 7, 'minor sixth': 8, 'major sixth': 9, 'minor seventh': 10, 'major seventh': 11 }, LETTERS = 'CDEFGAB', STEP = { second: 1, third: 2, fourth: 3, fifth: 4, sixth: 5, seventh: 6 };
  ok(M.INTS.every(I => SEMI[I[0]] === I[2] && STEP[I[0].split(' ')[1]] === I[1]), 'interval sizes match the page');
  for (const id of all.iv) { const [, , r0, k] = id.split(':').map(Number), r = Q.quickRound(id), root = M.nn(M.ROOTS[r0]), I = M.INTS[k], ans = right(r); ok((pc(ans) - pc(root) + 12) % 12 === SEMI[I[0]] && (LETTERS.indexOf(ans[0]) - LETTERS.indexOf(root[0]) + 7) % 7 === I[1] && r.choices.filter(c => pc(c.t) === pc(ans)).length === 1, `${id}: ${I[0]} above ${root} is ${ans}`); }
  ok(right(Q.quickRound('q:iv:3:5')) === 'B♭' && right(Q.quickRound('q:iv:0:5')) === 'G' && right(Q.quickRound('q:iv:6:3')) === 'A♯', 'a fifth above E♭ is B♭, above C is G; a major third above F♯ is A♯');
  for (const id of all.semi) { const [, , a, b] = id.split(':').map(Number); ok(+right(Q.quickRound(id)) === (pc(LETTERS[b]) - pc(LETTERS[a]) + 12) % 12, id); }
  const TRI = { major: [4, 7], minor: [3, 7], diminished: [3, 6], augmented: [4, 8] };
  for (const id of all.triad) { const [, , r0, q] = id.split(':').map(Number), r = Q.quickRound(id), notes = right(r).split(' – '), want = TRI[M.QUAL[q][0]]; ok(notes.length === 3 && (pc(notes[1]) - pc(notes[0]) + 12) % 12 === want[0] && (pc(notes[2]) - pc(notes[0]) + 12) % 12 === want[1] && notes.map(n => n[0]).join('') === [0, 2, 4].map(s => LETTERS[(LETTERS.indexOf(notes[0][0]) + s) % 7]).join(''), `${id}: ${right(r)}`); }
  ok(right(Q.quickRound('q:triad:2:1')) === 'D – F – A' && right(Q.quickRound('q:triad:0:0')) === 'C – E – G', 'D minor is D F A; C major is C E G');
  const LEN = { 'whole note': 4, 'half note': 2, 'quarter note': 1, 'eighth note': 0.5, 'sixteenth note': 0.25 }, len = n => n.startsWith('dotted ') ? LEN[n.slice(7)] * 1.5 : LEN[n];
  for (const id of all.beat) { const r = Q.quickRound(id); ok(near(numOf(right(r)), r.parts.reduce((s, p) => s + len(p.en), 0)) && r.parts.every(p => near(numOf(p.n), len(p.en))), id + ': ' + r.parts.map(p => p.en).join(', ')); }
  const DEN = { sixteenth: 16, eighth: 8, quarter: 4, half: 2 };
  for (const id of all.bar) { const r = Q.quickRound(id), m = /How many (\w+) notes fill one bar of (\d+)\/(\d+) time/.exec(r.prompt); ok(+right(r) === +m[2] * DEN[m[1]] / +m[3], id + ': ' + r.prompt); }
  ok(right(Q.quickRound('q:bar:6:1')) === '6' && right(Q.quickRound('q:bar:2:0')) === '16' && right(Q.quickRound('q:bar:1:1')) === '6', '6/8 holds six eighths, 4/4 sixteen sixteenths, 3/4 six eighths');
  const SYL = { iambic: 2, trochaic: 2, dactylic: 3, anapestic: 3 }, FT = { dimeter: 2, trimeter: 3, tetrameter: 4, pentameter: 5, hexameter: 6, heptameter: 7 };
  for (const id of all.metre) { const r = Q.quickRound(id), m = /of (\w+) (\w+)\?|to (\w+) (\w+)\./.exec(r.prompt), f = m[1] || m[3], mt = m[2] || m[4], L = +(/A (\d+)-line/.exec(r.prompt) || [0, 1])[1]; ok(numOf(right(r)) === SYL[f] * FT[mt] * L, id + ': ' + r.prompt); }
  ok(right(Q.quickRound('q:metre:0:3:0')) === '10' && right(Q.quickRound('q:metre:0:3:2')) === '140', 'iambic pentameter: 10 syllables a line, 140 in fourteen lines');
  for (const id of all.hex) { const r = Q.quickRound(id), fill = /fill="(#[0-9A-F]{6})"/.exec(r.figure)[1]; ok(right(r) === fill && r.choices.every(c => /^#[0-9A-F]{6}$/.test(c.t) && [...c.t.slice(1).match(/../g)].sort().join() === [...fill.slice(1).match(/../g)].sort().join()), id + ': the swatch is drawn in ' + fill); }
  for (const id of all.paper) { const [, , a, b] = id.split(':').map(Number); let n = 1; for (let k = a; k < b; k++) n *= 2; ok(numOf(right(Q.quickRound(id))) === n, id); } ok(right(Q.quickRound('q:paper:0:4')) === '16', 'sixteen A4 sheets cover an A0');
  ok(right(Q.quickRound('q:mixl:0:0')) === 'Yellow' && right(Q.quickRound('q:mixl:1:0')) === 'Cyan' && right(Q.quickRound('q:mixl:2:0')) === 'Magenta' && right(Q.quickRound('q:mixl:3:0')) === 'White' && right(Q.quickRound('q:mixl:0:1')) === 'Red and green', 'adding light: yellow, cyan, magenta, white');
  ok(right(Q.quickRound('q:foot:0:1')) === 'Iamb' && right(Q.quickRound('q:foot:2:0')) === 'STRESSED, unstressed, unstressed' && right(Q.quickRound('q:foot:1:0')) === 'STRESSED, unstressed' && right(Q.quickRound('q:foot:3:0')) === 'Unstressed, unstressed, STRESSED', 'the four feet as read on their pages');
  console.log(`arts: 15 keys and 30 scales spelled and checked by semitone; ${all.iv.length} intervals, ${all.triad.length} triads, ${all.beat.length + all.bar.length} rhythm counts, ${all.metre.length} meters, ${all.hex.length} color codes`);
}
// ---- Call the Experiment: each kind recomputed from its inputs with the rule written out again here
{ const RULE = { pendL: ([T, k]) => T * k ** 0.5, pendM: ([T]) => T, fallH: ([t, k]) => t * k ** 0.5, fallM: ([t]) => t, ohmR: ([V, R, k]) => V / (R * k), ohmV: ([V, R, k]) => V * k / R, lever: ([a, d, b]) => a * d / b, light: ([E, d]) => E / d ** 2, float: ([o, l]) => o / l * 100, boyle: ([P, V, k]) => P * V / (V / k),
    charles: ([V, a, b]) => V / a * b, brake: ([v, d, k]) => d * k ** 2, spring: ([x, m, k]) => x / m * (m * k), resist: ([[a, b], kind]) => kind === 's' ? a + b : 1 / (1 / a + 1 / b), wave: ([[v, f], k]) => v / (f * k), press: ([[F, A], k]) => F / (A * k), kepler: ([T, k]) => Math.sqrt(T * T * k ** 3), mix: ([m1, t1, m2, t2]) => (m1 * t1 + m2 * t2) / (m1 + m2) };
  const per = {}; ok(Object.keys(M.EXPT).sort().join() === Object.keys(RULE).sort().join(), 'every experiment kind has a second rule here');
  for (const id of all.exp) { const [, , t, n] = id.split(':'), r = Q.quickRound(id), want = RULE[t](M.EXPT[t].list[+n]); per[t] = (per[t] || 0) + 1; ok(Math.abs(numOf(right(r)) - want) < 0.006 && r.choices.length === 4 && r.given && r.given.length, `${id}: ${right(r)} against ${want}`); }
  ok(right(Q.quickRound('q:exp:pendL:' + M.EXPT.pendL.list.findIndex(p => p[0] === 2 && p[1] === 4))) === '4 s' && right(Q.quickRound('q:exp:kepler:' + M.EXPT.kepler.list.findIndex(p => p[0] === 1 && p[1] === 4))) === '8 days' && right(Q.quickRound('q:exp:resist:' + M.EXPT.resist.list.findIndex(p => p[0][0] === 6 && p[0][1] === 3 && p[1] === 'p'))) === '2 Ω', 'a pendulum four times as long takes twice as long; four times as far out takes eight times as long; 6 Ω and 3 Ω in parallel make 2 Ω');
  console.log('experiments:', JSON.stringify(per));
}
// ---- dealing: a single game never repeats a question and keeps changing kind
for (const mode of ['geo', 'lang', 'est', 'exp', 'hist', 'sky', 'earth', 'life', 'arts']) { const asked = new Set(), kinds = new Set(); let n = 0; for (let t = 0; t < 300; t++) { const got = Q.nextFor(mode, asked, t, [], 1); if (!got) break; const r = Q.quickRound(got.id); ok(r && !asked.has(got.sig) && (r.mode === mode || (mode === 'geo' && r.mode === 'pin')), `${mode}: ${got.id} is new and belongs to the game`); asked.add(got.sig); kinds.add(got.id.split(':')[1] + (got.id.startsWith('q:math') || got.id.startsWith('q:exp') ? ':' + got.id.split(':')[2] : '')); n++; }
  ok(n === 300 && kinds.size >= (mode === 'geo' ? 6 : mode === 'hist' || mode === 'sky' ? 4 : 5), `${mode}: 300 questions in a row without a repeat, ${kinds.size} kinds`); }
const total = m => Q.gameCount(m);
console.log('questions per game:', JSON.stringify({ lang: total('lang'), exp: total('exp'), hist: total('hist'), sky: total('sky'), earth: total('earth'), life: total('life'), arts: total('arts') }), '| by family:', JSON.stringify(counts));
ok(['lang', 'exp', 'hist', 'sky', 'earth', 'life', 'arts'].every(m => total(m) >= 400), 'every game has at least 400 computed questions');
console.log(fails ? `${fails} FAILED` : 'ALL CHECKS OF THE NEW QUESTION FAMILIES PASSED'); process.exit(fails ? 1 : 0);
