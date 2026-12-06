// Assembles dist/: bundles the app, copies the page, bank, fonts and globe data.
const fs = require('fs'), path = require('path'), esbuild = require('esbuild');
const d3 = require('d3-geo'), { feature } = require('topojson-client');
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
  // Countries for "which is larger": a country is used only when the area in the countries dataset agrees, within 5%,
  // with the area measured from its Natural Earth outline. That drops every country whose extent depends on a definition
  // (overseas regions, disputed territory) and catches a wrong figure in either source.
  const wc = new Map(require('world-countries').map(c => [c.cca3, c]));
  const LNAME = { 'DR Congo': 'Democratic Republic of the Congo' };
  const lands = JSON.parse(fs.readFileSync(path.join(ROOT, 'data/ne/ne_50m_admin_0_countries.geojson'))).features.map(f => {
    const w = wc.get(f.properties.ADM0_A3 || f.properties.adm0_a3); if (!w || !w.unMember || w.area < 10000) return null;
    const outline = d3.geoArea(f) * 6371.0088 ** 2; return Math.abs(outline / w.area - 1) <= 0.05 ? [LNAME[w.name.common] || w.name.common, Math.round(w.area)] : null;
  }).filter(Boolean).sort((a, b) => a[0].localeCompare(b[0]));
  // how many distinct, fair questions the endless run can make from these tables (the same rules as src/quick.js; test/unit.js checks they agree)
  const RAD = Math.PI / 180, gc = (a, b) => { const dl = (b[2] - a[2]) * RAD, p1 = a[3] * RAD, p2 = b[3] * RAD, h = Math.sin((p2 - p1) / 2) ** 2 + Math.cos(p1) * Math.cos(p2) * Math.sin(dl / 2) ** 2; return 2 * 6371 * Math.asin(Math.min(1, Math.sqrt(h))); };
  const N = out.length, Dm = out.map(a => out.map(b => gc(a, b))); let ns = 0, km = 0, near = 0, area = 0;
  for (let i = 0; i < N; i++) for (let j = i + 1; j < N; j++) { const g = Math.abs(out[i][3] - out[j][3]); if (g >= 3 && g <= 20) ns++; if (Dm[i][j] >= 500) km++; }
  for (let x = 0; x < N; x++) for (let i = 0; i < N; i++) { if (i === x) continue; for (let j = i + 1; j < N; j++) { if (j === x) continue; const lo = Math.min(Dm[x][i], Dm[x][j]), q = Math.max(Dm[x][i], Dm[x][j]) / lo; if (lo >= 300 && q >= 1.3 && q <= 2.5) near++; } }
  for (let i = 0; i < lands.length; i++) for (let j = i + 1; j < lands.length; j++) { const q = Math.max(lands[i][1], lands[j][1]) / Math.min(lands[i][1], lands[j][1]); if (q >= 1.25 && q <= 5) area++; }
  const QC = { pin: N, ns, km, near, area }; QC.total = N + ns + km + near + area;
  fs.writeFileSync(dist('cities.js'), 'window.OXBOW_CITIES=' + JSON.stringify(out) + ';\nwindow.OXBOW_LANDS=' + JSON.stringify(lands) + ';\nwindow.OXBOW_QCOUNT=' + JSON.stringify(QC) + ';\n');
  console.log('endless bank:', JSON.stringify(QC), '| countries', lands.length);
  /* Islets. The globe draws land at 1:50m, which leaves out small islands. Anything a player is asked to pin has to be there to see,
     so every small island near a pin target (a globe round's answer or a city) that the 1:50m land lacks is added from the 1:10m data.
     The build stops if a round aimed at islets would not zoom in far enough on its result to show them. */
  const flat = file => JSON.parse(fs.readFileSync(path.join(ROOT, 'data/ne', file))).features.flatMap(f => !f.geometry ? [] : f.geometry.type === 'Polygon' ? [f.geometry.coordinates] : f.geometry.coordinates);
  const box = ring => ring.reduce((b, p) => [Math.min(b[0], p[0]), Math.min(b[1], p[1]), Math.max(b[2], p[0]), Math.max(b[3], p[1])], [180, 90, -180, -90]);
  const fine = [...flat('ne_10m_land.geojson'), ...flat('ne_10m_minor_islands.geojson')].map(poly => ({ poly, b: box(poly[0]) })).filter(o => o.b[2] - o.b[0] < 1.5 && o.b[3] - o.b[1] < 1.5); // small land only
  const l50 = feature(require(nm('world-atlas/land-50m.json')), 'land'), coarse = (l50.features ? l50.features : [l50]).flatMap(f => f.geometry.type === 'Polygon' ? [f.geometry.coordinates] : f.geometry.coordinates).map(poly => ({ poly, b: box(poly[0]) }));
  const drawn = p => coarse.some(o => p[0] >= o.b[0] && p[0] <= o.b[2] && p[1] >= o.b[1] && p[1] <= o.b[3] && d3.geoContains({ type: 'Polygon', coordinates: o.poly }, p));
  global.window = global.window || {}; require(dist('bank-geo.js'));
  const geoBank = Object.values(global.window).find(v => Array.isArray(v) && v[0] && v[0].kind && v[0].views);
  const targets = [...geoBank.filter(r => r.kind === 'globe').map(r => ({ id: r.id, ll: [r.answer.lon, r.answer.lat], reach: 40, round: r })), ...out.map(c => ({ id: c[0], ll: [c[2], c[3]], reach: 15 }))];
  const kmd = (a, b) => d3.geoDistance(a, b) * 6371, picked = new Map(), need = {};
  for (const t of targets) for (const o of fine) {
    if (t.ll[0] < o.b[0] - 1 || t.ll[0] > o.b[2] + 1 || t.ll[1] < o.b[1] - 0.6 || t.ll[1] > o.b[3] + 0.6) continue;
    if (!o.poly[0].some(p => kmd(p, t.ll) <= t.reach)) continue;
    const c = d3.geoCentroid({ type: 'Polygon', coordinates: o.poly }); if (drawn(c)) continue;
    picked.set(o, 1); if (t.round && o.poly[0].some(p => kmd(p, t.ll) <= 12)) (need[t.id] = need[t.id] || []).push(o);
  }
  const islets = [...picked.keys()].map(o => { let ring = o.poly[0].map(p => [+p[0].toFixed(3), +p[1].toFixed(3)]); if (d3.geoArea({ type: 'Polygon', coordinates: [ring] }) > 2 * Math.PI) ring = ring.reverse(); return [ring]; });
  fs.writeFileSync(dist('data/islets.json'), JSON.stringify({ type: 'MultiPolygon', coordinates: islets }));
  for (const id of Object.keys(need)) { const r = geoBank.find(q => q.id === id); if (!(r.answer.kmax >= 40)) throw new Error(`${id} is aimed at islands the standard globe does not draw: give its answer kmax of 40 or more so the result zooms in far enough to show them`); }
  // every city must sit on, or right beside, land that the globe draws
  const isletHit = p => islets.some(([ring]) => ring.some(q => kmd(q, p) <= 12));
  const nearDrawn = p => drawn(p) || isletHit(p) || coarse.some(o => p[0] >= o.b[0] - 0.3 && p[0] <= o.b[2] + 0.3 && p[1] >= o.b[1] - 0.3 && p[1] <= o.b[3] + 0.3 && o.poly[0].some(q => kmd(q, p) <= 12));
  const adrift = out.filter(c => !nearDrawn([c[2], c[3]])); if (adrift.length) throw new Error('cities with no drawn land within 12 km: ' + adrift.map(c => c[0]).join(', '));
  console.log('islets added to the globe:', islets.length, '(' + (fs.statSync(dist('data/islets.json')).size / 1024).toFixed(0) + ' KB); rounds aimed at them:', Object.keys(need).join(', ') || 'none');
  console.log('cities', out.length, 'needing a country in the prompt:', out.filter(r => r[4]).map(r => r[0] + ' / ' + r[1]).join('; '));
}
