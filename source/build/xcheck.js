// Cross-checks the data behind the endless run's computed questions against datasets that were compiled independently.
// Run by hand when the city table or the country table changes: node build/xcheck.js /path/to/node_modules
//   cities: Natural Earth populated places  vs  GeoNames (npm all-the-cities)
//   areas:  area measured from Natural Earth 1:50m country outlines  vs  the figures in npm world-countries
const fs = require('fs'), path = require('path'), d3 = require('d3-geo');
const NM = process.argv[2], ROOT = path.join(__dirname, '..');
const norm = s => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z]/g, '');
const km = (a, b) => d3.geoDistance(a, b) * 6371;

global.window = {}; require(path.join(ROOT, 'dist/cities.js'));
const cities = window.OXBOW_CITIES, gn = require(path.join(NM, 'all-the-cities'));
const grid = new Map(); for (const g of gn) { const k = Math.floor(g.loc.coordinates[0]) + ':' + Math.floor(g.loc.coordinates[1]); (grid.get(k) || grid.set(k, []).get(k)).push(g); }
const near = (lon, lat) => { const out = []; for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) out.push(...(grid.get((Math.floor(lon) + i) + ':' + (Math.floor(lat) + j)) || [])); return out; };
const cityReport = cities.map(c => {
  const cand = near(c[2], c[3]).map(g => ({ g, d: km([c[2], c[3]], g.loc.coordinates) })).sort((a, b) => a.d - b.d);
  const same = cand.find(x => norm(x.g.name) === norm(c[0]) || (x.g.altName || '').split(',').some(n => norm(n) === norm(c[0])));
  const big = cand.filter(x => x.d <= 40).sort((a, b) => b.g.population - a.g.population)[0];
  return { name: c[0], country: c[1], same: same ? +same.d.toFixed(1) : null, big: big ? big.g.name + ' ' + big.d.toFixed(1) : null };
});
const off = cityReport.filter(r => r.same == null || r.same > 15);
console.log('cities:', cities.length, '| same name in GeoNames within 15 km:', cityReport.filter(r => r.same != null && r.same <= 15).length, '| median gap km:', cityReport.map(r => r.same).filter(v => v != null).sort((a, b) => a - b)[Math.floor(cityReport.length / 2)]);
console.log('to review:', off.map(r => `${r.name} (${r.country}) same-name ${r.same} | biggest nearby: ${r.big}`).join('\n  '));

const ne = JSON.parse(fs.readFileSync(path.join(ROOT, 'data/ne/ne_50m_admin_0_countries.geojson'))), wc = require(path.join(NM, 'world-countries'));
const byA3 = new Map(wc.map(c => [c.cca3, c]));
const rows = [];
for (const f of ne.features) {
  const p = f.properties, a3 = p.ADM0_A3 || p.adm0_a3, w = byA3.get(a3);
  if (!w || !w.unMember) continue;
  const mine = d3.geoArea(f) * 6371.0088 ** 2;
  rows.push({ a3, name: p.NAME_LONG || p.NAME || p.name_long || p.name, ne: Math.round(mine), wc: w.area, ratio: +(mine / w.area).toFixed(3) });
}
const good = rows.filter(r => Math.abs(r.ratio - 1) <= 0.05 && r.wc >= 10000);
console.log('\ncountries matched to a UN member:', rows.length, '| outline area within 5% of the listed area and at least 10,000 km2:', good.length);
console.log('left out:', rows.filter(r => !good.includes(r)).map(r => `${r.name} ${r.ratio}`).join('; '));
if (process.argv[3]) fs.writeFileSync(process.argv[3], JSON.stringify({ cities: cityReport, countries: good }, null, 1));
