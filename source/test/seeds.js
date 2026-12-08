// Picks shuffle seeds that keep a round from coming back within a week (themed runs reuse rounds from the bank).
const path = require('path'), esbuild = require('esbuild'); const ROOT = path.join(__dirname, '..');
global.window = global; global.localStorage = { getItem: () => null, setItem() {} };
require(path.join(ROOT, 'dist/bank-geo.js')); require(path.join(ROOT, 'dist/plates.js')); require(path.join(ROOT, 'src/bank.js'));
esbuild.buildSync({ entryPoints: [path.join(ROOT, 'src/core.js')], bundle: true, format: 'cjs', platform: 'node', outfile: path.join(ROOT, 'test/.core.cjs'), logLevel: 'error' });
const C = require('./.core.cjs');
function cost(seeds, days = 126) {
  const { plan } = C.makeSchedule(seeds), last = {}; let c = 0, near = 0, fin = {}, resv = 0;
  for (let n = 1; n <= days; n++) { const p = plan(n); for (const id of p.rounds) { if (last[id]) { const g = n - last[id]; if (g <= 7) { near++; c += g <= 2 ? 40 : g <= 4 ? 12 : 4; } } last[id] = n; }
    if (fin[p.final.id] && n - fin[p.final.id] <= 6) c += 30; fin[p.final.id] = n; if (!p.themed && ['f-fermi', 'f-meander'].includes(p.final.id)) { resv++; c += 1; }
    if (n === 1 && C.ROUND[p.rounds[4]].kind !== 'globe') c += 25; if (n === 1 && C.ROUND[p.rounds[1]].mode !== 'lang') c += 0; }
  return { c, near, resv };
}
let best = null; let x = 12345; const rnd = () => (x = (x * 1103515245 + 12345) & 0x7fffffff) % 9973 + 1;
for (let t = 0; t < 6000; t++) { const s = [rnd(), rnd(), rnd(), rnd(), rnd(), rnd()], r = cost(s); if (!best || r.c < best.r.c) best = { s, r }; }
console.log('current', JSON.stringify(cost([11, 23, 37, 41, 53, 67])), 'best', JSON.stringify(best));
const { plan } = C.makeSchedule(best.s); for (let n = 1; n <= 13; n++) { const p = plan(n); console.log(String(n).padStart(2), p.themed ? 'T' : ' ', p.rounds.join(', '), '|', p.final.id); }
