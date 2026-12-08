// Replaces difficulty estimates with what players said. Export the ratings view from the leaderboard database as JSON
// (select round_id, ratings, avg_rating from public.difficulty) into a file, then:
//   node build/tune.js ratings.json [least number of ratings, default 10]
// A written round's estimate becomes the rounded average, kept within 3 to 9; a Final Clue's keeps one decimal. Computed rounds are skipped.
const fs = require('fs'), path = require('path'), FILE = path.join(__dirname, '../src/difficulty.json');
const rows = JSON.parse(fs.readFileSync(process.argv[2], 'utf8')), least = +(process.argv[3] || 10), D = JSON.parse(fs.readFileSync(FILE, 'utf8')), sum = {};
for (const r of rows) { const id = r.round_id, n = +r.ratings, a = +r.avg_rating; if (!id || !n || !isFinite(a) || /^fill/.test(id)) continue; const o = sum[id] ||= { n: 0, t: 0 }; o.n += n; o.t += n * a; }
let changed = 0;
for (const [id, o] of Object.entries(sum)) {
  if (o.n < least || !(id in D)) continue; const avg = o.t / o.n, next = id.startsWith('f-') ? Math.round(avg * 10) / 10 : Math.max(3, Math.min(9, Math.round(avg)));
  if (next !== D[id]) { console.log(`${id}: ${D[id]} -> ${next} (${o.n} ratings, average ${avg.toFixed(1)})`); D[id] = next; changed++; }
}
fs.writeFileSync(FILE, JSON.stringify(D, null, 0).replace(/,"/g, ', "').replace('{', '{\n ').replace(/}$/, '\n}') + '\n');
console.log(changed ? `${changed} estimate${changed === 1 ? '' : 's'} replaced. Rebuild the site, and run node build/freeze.js first if a new day may have started.` : `Nothing has ${least} ratings yet: no change.`);
