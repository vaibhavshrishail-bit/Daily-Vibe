// Assembles dist/: bundles the app, copies the page, bank, fonts and globe data.
const fs = require('fs'), path = require('path'), esbuild = require('esbuild');
const d3 = require('d3-geo'), { feature } = require('topojson-client');
const { ROOT, D, splitGeo } = require('./lib');
splitGeo(); // the drawn plates travel apart from the rounds (see build/lib.js)
const dist = p => path.join(ROOT, 'dist', p), nm = p => path.join(ROOT, 'node_modules', p);
fs.mkdirSync(dist('fonts'), { recursive: true }); fs.mkdirSync(dist('data'), { recursive: true });
const crypto = require('crypto');
const srcHash = crypto.createHash('sha1'); for (const dir of ['src', 'build']) for (const f of fs.readdirSync(path.join(ROOT, dir)).sort()) { const fp = path.join(ROOT, dir, f); if (fs.statSync(fp).isFile()) srcHash.update(fs.readFileSync(fp)); }
const BUILD = new Date().toISOString().slice(0, 10) + '.' + srcHash.digest('hex').slice(0, 7);
// the stylesheet is written once, in src/index.html, and also travels inside the script (see the top of src/app.js)
const CSS = /<style>([\s\S]*?)<\/style>/.exec(fs.readFileSync(path.join(ROOT, 'src/index.html'), 'utf8'))[1] + '\n#app{visibility:visible!important}';
esbuild.buildSync({ entryPoints: [path.join(ROOT, 'src/app.js')], bundle: true, minify: true, format: 'iife', target: ['safari15', 'chrome100'], outfile: dist('app.js'), legalComments: 'none', define: { __BUILD__: JSON.stringify(BUILD), __CSS__: JSON.stringify(CSS) } });
for (const f of fs.readdirSync(path.join(ROOT, 'src/brand'))) fs.copyFileSync(path.join(ROOT, 'src/brand', f), dist(f));
fs.writeFileSync(dist('manifest.webmanifest'), JSON.stringify({ name: 'Daily Vibe', short_name: 'Daily Vibe', description: 'Five rounds and a wagered Final Clue: maps, languages, science and mental math.', start_url: './', scope: './', display: 'standalone', background_color: '#030907', theme_color: '#030907',
  icons: [{ src: 'icon-192.png', sizes: '192x192', type: 'image/png' }, { src: 'icon-512.png', sizes: '512x512', type: 'image/png' }, { src: 'icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' }] }, null, 1));
for (const f of ['index.html', 'bank.js', 'bank-more.js', 'deep.js', 'config.js']) fs.copyFileSync(path.join(ROOT, 'src', f), dist(f));
// The page names its build and asks for its scripts by that build, so a cached page can never run with scripts from another build.
{
  let html = fs.readFileSync(dist('index.html'), 'utf8'); const before = html;
  html = html.replace('<meta name="viewport"', `<meta name="dv-build" content="${BUILD}">\n<meta name="viewport"`).replace(/<script src="([a-z-]+\.js)"( async)?><\/script>/g, (m, f, a) => `<script src="${f}?v=${BUILD}"${a || ''}></script>`);
  if (html === before || !html.includes('app.js?v=' + BUILD) || !html.includes(`name="dv-build" content="${BUILD}"`)) throw new Error('index.html was not stamped with the build');
  fs.writeFileSync(dist('index.html'), html);
  fs.writeFileSync(dist('version.json'), JSON.stringify({ build: BUILD }));
  // One page per possible daily score. A shared result is a link to one of them: it previews as a card with the score on it,
  // and it opens the game itself (the page is the game's own shell, pointed back at the site's files).
  const cards = path.join(ROOT, 'share'), site = /site:\s*'([^']+)'/.exec(fs.readFileSync(path.join(ROOT, 'src/config.js'), 'utf8'))[1];
  if (fs.existsSync(path.join(cards, '1500.png'))) {
    fs.rmSync(dist('s'), { recursive: true, force: true }); fs.mkdirSync(dist('s'));
    const shell = html.replace(/<style>[\s\S]*?<\/style>/, '<style>html{background:#edf2ee}@media (prefers-color-scheme:dark){html{background:#030907}}#app{visibility:hidden}</style>').replace('<meta charset="utf-8">', '<meta charset="utf-8">\n<base href="../../">');
    const strip = h => h.replace(/<title>[^<]*<\/title>\n?/, '').replace(/<meta (?:name="description"|property="og:[^"]+"|name="twitter:[^"]+")[^>]*>\n?/g, '');
    for (let n = 0; n <= 1500; n++) {
      const t = `${n.toLocaleString('en-US')} points on Daily Vibe. Can you beat it?`, d = 'Five rounds and a wagered Final Clue, the same for everyone each day. Maps, languages, science and mental math.', img = `${site}s/${n}.png?v=2`; // v=2: redrawn in the current look on December 9, 2026; the query makes link previews fetch the new picture
      const head = `<title>${t}</title>\n<meta name="description" content="${d}">\n<meta property="og:type" content="website">\n<meta property="og:site_name" content="Daily Vibe">\n<meta property="og:title" content="${t}">\n<meta property="og:description" content="${d}">\n<meta property="og:url" content="${site}s/${n}/">\n<meta property="og:image" content="${img}">\n<meta property="og:image:width" content="1200">\n<meta property="og:image:height" content="630">\n<meta property="og:image:alt" content="${n.toLocaleString('en-US')} points in the Daily Vibe daily run">\n<meta name="twitter:card" content="summary_large_image">\n<meta name="twitter:title" content="${t}">\n<meta name="twitter:image" content="${img}">\n<meta name="robots" content="noindex">\n`;
      fs.mkdirSync(dist(`s/${n}`)); fs.writeFileSync(dist(`s/${n}/index.html`), strip(shell).replace('<base href="../../">', '<base href="../../">\n' + head));
      fs.copyFileSync(path.join(cards, n + '.png'), dist(`s/${n}.png`));
    }
  } else console.log('NOTE: no score cards in share/ (run build/scorecards.js); result links will not preview with a score');
  // One page per share code. Its preview picture is drawn on request by the card function (share-fn/), from the numbers the player's
  // device registered under that code: total, round-by-round scores, rank and streak.
  const dbUrl = (/url:\s*'([^']+)'/.exec(fs.readFileSync(path.join(ROOT, 'src/config.js'), 'utf8')) || [])[1];
  if (dbUrl && fs.existsSync(path.join(cards, 'cardkit.bin'))) {
    fs.copyFileSync(path.join(cards, 'cardkit.bin'), dist('cardkit.bin')); fs.rmSync(dist('c'), { recursive: true, force: true }); fs.mkdirSync(dist('c'));
    const shell = html.replace(/<style>[\s\S]*?<\/style>/, '<style>html{background:#030907}#app{visibility:hidden}</style>').replace('<meta charset="utf-8">', '<meta charset="utf-8">\n<base href="../../">');
    const strip = h => h.replace(/<title>[^<]*<\/title>\n?/, '').replace(/<meta (?:name="description"|property="og:[^"]+"|name="twitter:[^"]+")[^>]*>\n?/g, '');
    const t = 'A Daily Vibe result. Can you beat it?', d = 'Five rounds and a wagered Final Clue, the same for everyone each day. Maps, languages, science, history, music and mental math.';
    for (let n = 0; n < 3000; n++) {
      const img = `${dbUrl}/functions/v1/card?c=${n}`;
      const head = `<title>${t}</title>\n<meta name="description" content="${d}">\n<meta property="og:type" content="website">\n<meta property="og:site_name" content="Daily Vibe">\n<meta property="og:title" content="${t}">\n<meta property="og:description" content="${d}">\n<meta property="og:url" content="${site}c/${n}/">\n<meta property="og:image" content="${img}">\n<meta property="og:image:type" content="image/png">\n<meta property="og:image:width" content="1200">\n<meta property="og:image:height" content="630">\n<meta property="og:image:alt" content="A Daily Vibe result card: total score, round-by-round scores, rank and streak">\n<meta name="twitter:card" content="summary_large_image">\n<meta name="twitter:title" content="${t}">\n<meta name="twitter:image" content="${img}">\n<meta name="robots" content="noindex">\n`;
      fs.mkdirSync(dist(`c/${n}`)); fs.writeFileSync(dist(`c/${n}/index.html`), strip(shell).replace('<base href="../../">', '<base href="../../">\n' + head));
    }
  }
}
fs.copyFileSync(nm('@fontsource/marcellus/files/marcellus-latin-400-normal.woff2'), dist('fonts/marcellus.woff2'));
fs.copyFileSync(nm('@fontsource-variable/exo-2/files/exo-2-latin-wght-normal.woff2'), dist('fonts/exo2.woff2'));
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
    .map(p => { const cap = p.featurecla === 'Admin-0 capital', t = (cap && p.pop_max >= 3e6) || p.pop_max >= 9e6 ? 1 : (cap && p.pop_max >= 7e5) || p.pop_max >= 5e6 ? 2 : 3; return [NAME[p.name] || p.name, LAND[p.adm0name] || p.adm0name, +p.ll[0].toFixed(2), +p.ll[1].toFixed(2), count[p.name] > 1 ? 1 : 0, t, p.pop_max]; })
    .sort((a, b) => a[0].localeCompare(b[0]));
  { const top = {}; rows.slice().sort((a, b) => b[6] - a[6]).forEach(r => { if (r[5] !== 1) return; top[r[1]] = (top[r[1]] || 0) + 1; if (top[r[1]] > 3) r[5] = 2; }); rows.forEach(r => r.pop()); } // at most three first-tier cities a country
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
  /* Nations: capitals, land borders and outlines. Each fact is kept only where two independent sources agree:
     the mledoze/countries dataset on one side, Natural Earth's places and outlines on the other. */
  const plainName = t => String(t || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z]/g, '');
  const neC = JSON.parse(fs.readFileSync(path.join(ROOT, 'data/ne/ne_50m_admin_0_countries.geojson'))).features, neBy = new Map(neC.map(f => [f.properties.ADM0_A3 || f.properties.adm0_a3, f]));
  const nat = [...wc.values()].filter(c => c.unMember && neBy.has(c.cca3)).map(c => ({ a3: c.cca3, name: LNAME[c.name.common] || c.name.common, region: c.subregion || c.region, cont: c.region, c })).sort((a, b) => a.name.localeCompare(b.name));
  // capitals: one capital in each source, the same city in both, and no country whose capital is split, disputed or moving
  const MOVING = new Set(['GNQ', 'IDN', 'EGY', 'IRN', 'ISR', 'BDI']); // Equatorial Guinea moved its capital in January 2026; the others are in transition or contested
  const SETTLED = new Set(['JPN', 'NGA', 'PHL']);                       // their second listing in Natural Earth is a former or seasonal capital
  const PL = D.places.features.map(f => f.properties);
  const caps = nat.map(n => { const cap = n.c.capital || [], main = PL.filter(q => q.adm0_a3 === n.a3 && q.featurecla === 'Admin-0 capital'), alt = PL.filter(q => q.adm0_a3 === n.a3 && q.featurecla === 'Admin-0 capital alt');
    if (MOVING.has(n.a3) || cap.length !== 1 || main.length !== 1 || (alt.length && !SETTLED.has(n.a3))) return null;
    const m = main[0]; return [m.name, m.nameascii, ...String(m.namealt || '').split('|'), m.namepar, m.meganame].some(a => plainName(a) === plainName(cap[0])) ? [n.name, cap[0], n.cont, ...(plainName(m.name) !== plainName(cap[0]) ? [m.name] : [])] : null; }).filter(Boolean);
  // land borders: adjacency measured from shared outline points, set against the dataset's border lists
  const owner = new Map(); for (const f of neC) { const a = f.properties.ADM0_A3 || f.properties.adm0_a3; for (const poly of (f.geometry.type === 'Polygon' ? [f.geometry.coordinates] : f.geometry.coordinates)) for (const ring of poly) for (const q of ring) { const k = q[0].toFixed(4) + ',' + q[1].toFixed(4); let st = owner.get(k); if (!st) owner.set(k, st = new Set()); st.add(a); } }
  const shared = new Map(); for (const st of owner.values()) { if (st.size < 2) continue; const a = [...st].sort(); for (let i = 0; i < a.length; i++) for (let j = i + 1; j < a.length; j++) shared.set(a[i] + '-' + a[j], (shared.get(a[i] + '-' + a[j]) || 0) + 1); }
  const idx = new Map(nat.map((n, i) => [n.a3, i])), measured = new Set([...shared].filter(([, v]) => v >= 2).map(([k]) => k)), listed = new Set();
  for (const n of nat) for (const b of n.c.borders || []) listed.add([n.a3, b].sort().join('-'));
  const pairOf = k => k.split('-').map(a => idx.get(a)), inSet = k => k.split('-').every(a => idx.has(a));
  const adj = [...measured].filter(k => listed.has(k) && inSet(k)).map(pairOf), hold = [...new Set([...measured, ...listed])].filter(k => measured.has(k) !== listed.has(k) && inSet(k)).map(pairOf);
  const TOUCHY = ['IND', 'PAK', 'SRB', 'MAR', 'ISR', 'CYP', 'SOM', 'SDN']; // where a border's existence depends on a disputed territory: never asked about, never offered as an option
  const bord = { n: nat.map(n => [n.name, n.cont]), adj, hold, skip: TOUCHY.map(a => idx.get(a)).filter(v => v != null) };
  // outlines, for the countries whose area passed the check above: drawn north-up on an equal-area projection, small islands dropped
  const NOSHAPE = new Set(['India', 'Pakistan', 'China', 'Russia']); // outlines that depend on a disputed boundary are not drawn
  const dp = (pts, tol) => { if (pts.length < 3) return pts; let far = 0, at = 0; const [a, b] = [pts[0], pts[pts.length - 1]], dx = b[0] - a[0], dy = b[1] - a[1], L = Math.hypot(dx, dy) || 1; for (let i = 1; i < pts.length - 1; i++) { const d = Math.abs(dy * (pts[i][0] - a[0]) - dx * (pts[i][1] - a[1])) / L; if (d > far) { far = d; at = i; } } return far <= tol ? [a, b] : [...dp(pts.slice(0, at + 1), tol).slice(0, -1), ...dp(pts.slice(at), tol)]; };
  const natOf = new Map(nat.map(n => [n.name, n]));
  for (const row of lands) { const n = natOf.get(row[0]), f = n && neBy.get(n.a3); row.push(n ? n.cont : ''); if (!f || NOSHAPE.has(row[0])) { row.push(''); continue; }
    const c = d3.geoCentroid(f), proj = d3.geoAzimuthalEqualArea().rotate([-c[0], -c[1]]).fitExtent([[12, 12], [468, 348]], f), rings = []; let cur = null;
    d3.geoPath(proj, { moveTo(x, y) { cur = [[x, y]]; rings.push(cur); }, lineTo(x, y) { cur.push([x, y]); }, closePath() {}, arc() {} })(f);
    const size = r => { let a = 0; for (let i = 0; i < r.length; i++) { const q = r[(i + 1) % r.length]; a += r[i][0] * q[1] - q[0] * r[i][1]; } return Math.abs(a / 2); }, big = Math.max(...rings.map(size));
    row.push(rings.filter(r => size(r) >= Math.max(40, big * 0.004)).map(r => { const half = r.length >> 1, s2 = [...dp(r.slice(0, half + 1), 0.9).slice(0, -1), ...dp(r.slice(half), 0.9)]; return 'M' + s2.map(q => Math.round(q[0]) + ' ' + Math.round(q[1])).join('L') + 'Z'; }).join('')); }
  const QC = { pin: N, ns, km, near, area, shape: lands.filter(r => r[3]).length, cap: caps.length * 2, bd: adj.filter(([a, b]) => !bord.skip.includes(a) && !bord.skip.includes(b)).length * 2 }; QC.total = Object.values(QC).reduce((a, b) => a + b, 0);
  fs.writeFileSync(dist('cities.js'), 'window.OXBOW_CITIES=' + JSON.stringify(out) + ';\nwindow.OXBOW_LANDS=' + JSON.stringify(lands) + ';\nwindow.OXBOW_CAPS=' + JSON.stringify(caps) + ';\nwindow.OXBOW_BORD=' + JSON.stringify(bord) + ';\nwindow.OXBOW_QCOUNT=' + JSON.stringify(QC) + ';\n');
  console.log('endless bank:', JSON.stringify(QC), '| countries', lands.length, '| capitals agreed', caps.length, '| border pairs agreed', adj.length, 'held back', hold.length, '| cities.js', (fs.statSync(dist('cities.js')).size / 1024).toFixed(0), 'KB');
  console.log('first-tier cities:', out.filter(r => r[5] === 1).map(r => r[0]).join(', '));
  console.log('second tier:', out.filter(r => r[5] === 2).length, 'third:', out.filter(r => r[5] === 3).length);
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

// (appended to build/site.js) Words for Language Detective: every item is kept only when two independent datasets agree.
{
  const W = require('world-countries'), DF = require('date-fns/locale');
  const lev = (a, b) => { const m = a.length, n = b.length, d = Array.from({ length: m + 1 }, (_, i) => [i]); for (let j = 1; j <= n; j++) d[0][j] = j; for (let i = 1; i <= m; i++) for (let j = 1; j <= n; j++) d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1)); return d[m][n]; };
  const flat = s => s.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^\p{L}]/gu, '');
  const langName = c => new Intl.DisplayNames(['en'], { type: 'language' }).of(c);
  // 1. country names in other languages: mledoze/countries translations against Unicode CLDR (through Node's Intl)
  const EXL = { ces: 'cs', deu: 'de', est: 'et', fin: 'fi', fra: 'fr', hrv: 'hr', hun: 'hu', ita: 'it', nld: 'nl', pol: 'pl', por: 'pt', slk: 'sk', spa: 'es', swe: 'sv', tur: 'tr', rus: 'ru' };
  const members = W.filter(c => c.unMember).sort((a, b) => a.name.common.localeCompare(b.name.common));
  const exo = members.map(c => { const o = {}; for (const [k3, k2] of Object.entries(EXL)) { const a = c.translations[k3] && c.translations[k3].common, b = new Intl.DisplayNames([k2], { type: 'region' }).of(c.cca2); if (a && a === b) { const x = flat(a), y = flat(c.name.common); if (k2 === 'ru' || lev(x, y) / Math.max(x.length, y.length) >= 0.25) o[k2] = a; } } return [c.name.common, o]; }).filter(r => Object.keys(r[1]).length);
  // 2. names of the days and months: Unicode CLDR against the date-fns locale files, kept per language only when every name agrees
  const DL = { es: 'es', fr: 'fr', de: 'de', it: 'it', pt: 'pt', nl: 'nl', sv: 'sv', da: 'da', nb: 'nb', fi: 'fi', pl: 'pl', cs: 'cs', hu: 'hu', ro: 'ro', tr: 'tr', el: 'el', ru: 'ru', uk: 'uk', id: 'id', vi: 'vi', hr: 'hr', sk: 'sk', sl: 'sl', et: 'et', lv: 'lv', lt: 'lt', is: 'is', ca: 'ca', eu: 'eu', cy: 'cy', af: 'af', ms: 'ms', sq: 'sq', gl: 'gl', zh: 'zhCN', bg: 'bg', sr: 'sr', mk: 'mk', be: 'be', ga: 'gaIE', gd: 'gd', mt: 'mt', az: 'az', uz: 'uz', kk: 'kk' };
  const days = {}, months = {};
  for (const [code, key] of Object.entries(DL)) {
    const loc = DF[key]; if (!loc) continue;
    const d1 = [0, 1, 2, 3, 4, 5, 6].map(i => new Intl.DateTimeFormat(code, { weekday: 'long', timeZone: 'UTC' }).format(new Date(Date.UTC(2026, 10, 1 + i)))); // 1 November 2026 is a Sunday
    const d2 = [0, 1, 2, 3, 4, 5, 6].map(i => loc.localize.day(i, { width: 'wide', context: 'standalone' }));
    if (d1.every((v, i) => v.toLowerCase() === String(d2[i]).toLowerCase()) && new Set(d1).size === 7) days[code] = d1;
    const m1 = Array.from({ length: 12 }, (_, i) => new Intl.DateTimeFormat(code, { month: 'long', timeZone: 'UTC' }).format(new Date(Date.UTC(2026, i, 15))));
    const m2 = Array.from({ length: 12 }, (_, i) => loc.localize.month(i, { width: 'wide', context: 'standalone' }));
    if (m1.every((v, i) => v.toLowerCase() === String(m2[i]).toLowerCase()) && new Set(m1).size === 12 && !m1.some(v => /\d/.test(v))) months[code] = m1;
  }
  // 3. a country's name in its own language and script: the same two sources, non-Latin scripts only, one script per name
  const SCRIPTS = ['Arabic', 'Armenian', 'Bengali', 'Cyrillic', 'Devanagari', 'Ethiopic', 'Georgian', 'Greek', 'Gujarati', 'Gurmukhi', 'Han', 'Hangul', 'Hebrew', 'Hiragana', 'Katakana', 'Khmer', 'Lao', 'Myanmar', 'Sinhala', 'Tamil', 'Telugu', 'Thaana', 'Thai', 'Tibetan', 'Kannada', 'Malayalam'];
  const scriptOf = s => { const hit = SCRIPTS.filter(n => new RegExp(`\\p{Script=${n}}`, 'u').test(s)); return hit.length === 1 && !/\p{Script=Latin}/u.test(s) ? hit[0] : null; };
  const L3 = { ara: 'ar', hye: 'hy', ben: 'bn', rus: 'ru', ukr: 'uk', bul: 'bg', srp: 'sr', mkd: 'mk', bel: 'be', kaz: 'kk', kir: 'ky', mon: 'mn', tgk: 'tg', hin: 'hi', nep: 'ne', amh: 'am', tir: 'ti', kat: 'ka', ell: 'el', zho: 'zh', kor: 'ko', heb: 'he', jpn: 'ja', khm: 'km', lao: 'lo', mya: 'my', sin: 'si', tam: 'ta', div: 'dv', tha: 'th', dzo: 'dz', fas: 'fa', urd: 'ur', pus: 'ps' };
  const own = [];
  for (const c of members) for (const [k3, k2] of Object.entries(L3)) { const a = c.name.native && c.name.native[k3] && c.name.native[k3].common; if (!a) continue; let b = ''; try { b = new Intl.DisplayNames([k2], { type: 'region' }).of(c.cca2); } catch (e) { /* no data */ } const sc = scriptOf(a); if (a === b && sc && !own.some(o => o[0] === c.name.common)) own.push([c.name.common, a, sc, langName(k2)]); }
  const langs = {}; for (const k of new Set([...Object.values(EXL), ...Object.keys(days), ...Object.keys(months)])) langs[k] = langName(k);
  const nExo = exo.reduce((s, r) => s + Object.keys(r[1]).length, 0);
  fs.writeFileSync(dist('words.js'), `// Built by build/site.js. Country names: mledoze/countries checked against Unicode CLDR. Day and month names: Unicode CLDR checked against date-fns.\nwindow.OXBOW_WORDS=${JSON.stringify({ langs, exo, days, months, own })};\n`);
  console.log(`words: ${nExo} country names in ${Object.keys(EXL).length} languages; day names in ${Object.keys(days).length} languages, month names in ${Object.keys(months).length}; ${own.length} own-script country names (${[...new Set(own.map(o => o[2]))].length} scripts)`);
}
// The service worker: every file of the site goes into one cache named after this build, so the game opens at once and works offline.
// A new build has a new name: the browser fetches it in the background, and the game offers a reload when it is ready.
{
  const files = []; const walkAll = (d, rel) => fs.readdirSync(d, { withFileTypes: true }).forEach(e => { if (e.isDirectory()) { if (rel + e.name !== 's' && rel + e.name !== 'c') walkAll(path.join(d, e.name), rel + e.name + '/'); } else if (!['sw.js', 'og.png', 'version.json', 'cardkit.bin'].includes(rel + e.name) && !e.name.startsWith('.') && !e.name.startsWith('_')) files.push(rel + e.name); });
  walkAll(dist(''), '');
  fs.writeFileSync(dist('sw.js'), `// Daily Vibe offline cache, build ${BUILD}
const B = '${BUILD}', V = 'dv-' + B, FILES = ${JSON.stringify(files.sort())};
// Every file is fetched past the browser's own cache. The page and the script must both carry this build before anything is kept:
// a half-updated site is refused, the previous cache stays in charge, and the browser tries again on the next visit.
const fresh = u => fetch(new Request(u, { cache: 'reload' })).then(r => { if (!r.ok) throw new Error(u + ' ' + r.status); return r; });
self.addEventListener('install', e => { e.waitUntil((async () => {
  try {
    const [page, app] = await Promise.all([fresh('./'), fresh('app.js')]);
    const [pt, at] = await Promise.all([page.clone().text(), app.clone().text()]);
    if (!pt.includes('name="dv-build" content="' + B + '"') || !at.includes(B)) throw new Error('mixed build');
    const c = await caches.open(V);
    await Promise.all([c.put('./', page.clone()), c.put('index.html', page), c.put('app.js', app)]);
    await Promise.all(FILES.filter(u => u !== 'index.html' && u !== 'app.js').map(u => fresh(u).then(r => c.put(u, r))));
  } catch (err) { await caches.delete(V); throw err; }
  await self.skipWaiting();
})()); });
self.addEventListener('activate', e => { e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k.startsWith('dv-') && k !== V).map(k => caches.delete(k)))).then(() => self.clients.claim())); });
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET' || u.origin !== location.origin || u.pathname.endsWith('/version.json')) return; // the leaderboard and the build check always go to the network
  e.respondWith(caches.open(V).then(c => c.match(e.request, { ignoreSearch: true }).then(hit => hit || fetch(e.request))));
});
`);
  console.log('build', BUILD, '| offline cache lists', files.length + 1, 'files');
}
