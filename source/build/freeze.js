// Freezes the daily plan for every day up to tomorrow into src/served.json, so those days can never change.
// Run it BEFORE adding, removing or shelving rounds on any day later than the last one in the ledger:  node build/freeze.js
const path = require('path'), fs = require('fs'), esbuild = require('esbuild'), ROOT = path.join(__dirname, '..');
global.window = global; global.localStorage = { getItem: () => null, setItem() {} }; global.matchMedia = () => ({ matches: false });
for (const f of ['dist/bank-geo.js', 'dist/plates.js', 'src/bank.js', 'src/bank-more.js', 'src/deep.js']) require(path.join(ROOT, f));
esbuild.buildSync({ entryPoints: [path.join(ROOT, 'src/core.js')], bundle: true, format: 'cjs', platform: 'node', outfile: path.join(ROOT, 'test/.freeze.cjs'), logLevel: 'error' });
const C = require(path.join(ROOT, 'test/.freeze.cjs')), file = path.join(ROOT, 'src/served.json'), ledger = JSON.parse(fs.readFileSync(file, 'utf8'));
const through = C.dayNo(new Date()) + 2; // tomorrow, and one more for players many time zones ahead
for (let n = ledger.length + 1; n <= through; n++) { const p = C.dailyPlan(n); ledger.push({ rounds: p.rounds, final: p.final.id, ...(p.themed ? { themed: true } : {}), ...(p.modes ? { modes: p.modes } : {}) }); }
fs.writeFileSync(file, '[\n' + ledger.map(d => '  ' + JSON.stringify(d)).join(',\n') + '\n]\n');
console.log('ledger now holds days 1 to', ledger.length);
