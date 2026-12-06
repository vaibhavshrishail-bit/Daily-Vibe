// Assembles dist/: bundles the app, copies the page, bank, fonts and globe data.
const fs = require('fs'), path = require('path'), esbuild = require('esbuild');
const { ROOT, D } = require('./lib');
const dist = p => path.join(ROOT, 'dist', p), nm = p => path.join(ROOT, 'node_modules', p);
fs.mkdirSync(dist('fonts'), { recursive: true }); fs.mkdirSync(dist('data'), { recursive: true });
esbuild.buildSync({ entryPoints: [path.join(ROOT, 'src/app.js')], bundle: true, minify: true, format: 'iife', target: ['safari15', 'chrome100'], outfile: dist('app.js'), legalComments: 'none' });
for (const f of ['index.html', 'bank.js', 'bank-more.js', 'deep.js', 'config.js']) fs.copyFileSync(path.join(ROOT, 'src', f), dist(f));
fs.copyFileSync(nm('@fontsource-variable/besley/files/besley-latin-wght-normal.woff2'), dist('fonts/besley.woff2'));
fs.copyFileSync(nm('@fontsource-variable/hanken-grotesk/files/hanken-grotesk-latin-wght-normal.woff2'), dist('fonts/hanken.woff2'));
fs.copyFileSync(nm('@fontsource/caveat/files/caveat-latin-600-normal.woff2'), dist('fonts/caveat-600.woff2'));
fs.copyFileSync(nm('world-atlas/land-110m.json'), dist('data/land-110m.json'));
fs.copyFileSync(nm('world-atlas/land-50m.json'), dist('data/land-50m.json'));
// the largest lakes, as landmarks on the globe
const r2 = v => Math.round(v * 100) / 100;
const polys = [];
for (const f of D.lakes.features) { if (f.properties.scalerank > 1 || !f.geometry) continue; const ps = f.geometry.type === 'Polygon' ? [f.geometry.coordinates] : f.geometry.coordinates; for (const p of ps) { const ring = p[0].filter((_, i) => i % 4 === 0).map(c => [r2(c[0]), r2(c[1])]); if (ring.length > 6) { ring.push(ring[0]); polys.push([ring]); } } }
fs.writeFileSync(dist('data/lakes.json'), JSON.stringify({ type: 'MultiPolygon', coordinates: polys }));
// settled international boundaries only: disputed, indefinite and line-of-control classes are left out,
// and no boundary at all is drawn inside the Kashmir region
const bl = JSON.parse(fs.readFileSync(path.join(ROOT, 'data/ne/ne_50m_admin_0_boundary_lines_land.geojson')));
const inBox = p => p[0] > 73.5 && p[0] < 80.6 && p[1] > 32.2 && p[1] < 36.95;
const lines = [];
for (const f of bl.features) {
  if (f.properties.FEATURECLA !== 'International boundary (verify)') continue;
  for (const l of (f.geometry.type === 'LineString' ? [f.geometry.coordinates] : f.geometry.coordinates)) {
    let run = [], last = null;
    const flush = () => { if (run.length > 1) lines.push(run); run = []; last = null; };
    l.forEach((p, i) => { if (inBox(p)) return flush(); if (!last || Math.abs(p[0] - last[0]) + Math.abs(p[1] - last[1]) > 0.06 || i === l.length - 1) { run.push([r2(p[0]), r2(p[1])]); last = p; } });
    flush();
  }
}
fs.writeFileSync(dist('data/borders.json'), JSON.stringify({ type: 'MultiLineString', coordinates: lines }));
let total = 0; const walk = d => fs.readdirSync(d, { withFileTypes: true }).forEach(e => e.isDirectory() ? walk(path.join(d, e.name)) : (total += fs.statSync(path.join(d, e.name)).size));
walk(dist('')); console.log('dist built:', (total / 1024).toFixed(0), 'KB;', 'borders', (fs.statSync(dist('data/borders.json')).size / 1024).toFixed(0), 'KB; lakes', polys.length, '; app.js', (fs.statSync(dist('app.js')).size / 1024).toFixed(0), 'KB');
// Cities for the endless run's quick pins: national capitals of 100,000 people or more plus the largest world cities,
// straight from Natural Earth's populated-places table. Prompts never claim capital status, only position and country.
{
  const P = D.places.features.map(f => ({ ...f.properties, ll: f.geometry.coordinates }));
  const count = {}; P.forEach(p => { count[p.name] = (count[p.name] || 0) + 1; });
  const SKIP = new Set(['Jerusalem', 'Pristina', 'Hargeisa', 'Nur-Sultan', 'Vatican City', 'Benoni', 'Zibo', 'Dongguan', 'Campinas', 'Taichung', 'Kaohsiung', 'Aleppo', 'Amaravati']);
  const NAME = { 'København': 'Copenhagen', 'Washington,  D.C.': 'Washington, D.C.', 'St.  Petersburg': 'Saint Petersburg', 'Shenyeng': 'Shenyang', 'Xian': 'Xi’an', 'Ōsaka': 'Osaka', 'Bogota': 'Bogotá' };
  const LAND = { 'United States of America': 'the United States', 'Congo (Kinshasa)': 'the Democratic Republic of the Congo', 'Congo (Brazzaville)': 'the Republic of the Congo', 'Hong Kong S.A.R.': 'China', 'United Kingdom': 'the United Kingdom', 'Netherlands': 'the Netherlands', 'Philippines': 'the Philippines', 'United Arab Emirates': 'the United Arab Emirates', 'Central African Republic': 'the Central African Republic', 'Dominican Republic': 'the Dominican Republic', 'Maldives': 'the Maldives', 'eSwatini': 'Eswatini', 'Guinea Bissau': 'Guinea-Bissau', 'Solomon Islands': 'the Solomon Islands', 'Comoros': 'the Comoros', 'The Gambia': 'the Gambia', 'The Bahamas': 'the Bahamas' };
  const rows = P.filter(p => !SKIP.has(p.name) && ((p.featurecla === 'Admin-0 capital' && p.pop_max >= 100000) || (p.pop_max >= 2.5e6 && (p.worldcity === 1 || p.megacity === 1))))
    .map(p => [NAME[p.name] || p.name, LAND[p.adm0name] || p.adm0name, +p.ll[0].toFixed(2), +p.ll[1].toFixed(2), count[p.name] > 1 ? 1 : 0])
    .sort((a, b) => a[0].localeCompare(b[0]));
  const seen = new Set(), out = rows.filter(r => { const k = r[0] + '|' + r[1]; if (seen.has(k)) return false; seen.add(k); return true; });
  fs.writeFileSync(dist('cities.js'), 'window.OXBOW_CITIES=' + JSON.stringify(out) + ';\n');
  console.log('cities', out.length, 'needing a country in the prompt:', out.filter(r => r[4]).map(r => r[0] + ' / ' + r[1]).join('; '));
}
