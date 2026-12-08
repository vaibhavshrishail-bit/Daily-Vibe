// Plate-building helpers: turn Natural Earth vectors and NASA image crops into unlabeled SVG "plates".
const d3 = require('d3-geo');
const fs = require('fs');
const path = require('path');
const ROOT = path.join(__dirname, '..');
const load = n => JSON.parse(fs.readFileSync(path.join(ROOT, 'data/ne', n + '.geojson')));
const D = {
  rivers: load('ne_10m_rivers_lake_centerlines'),
  land10: load('ne_10m_land'),
  land50: load('ne_50m_land'),
  lakes: load('ne_10m_lakes'),
  countries: load('ne_50m_admin_0_countries'),
  places: load('ne_10m_populated_places_simple'),
  boroughs: JSON.parse(fs.readFileSync(path.join(ROOT, 'data/nyc_boroughs.geojson'))),
  lines: load('ne_50m_admin_0_boundary_lines_land'),
};
// d3-geo treats a ring that winds the "wrong" way as covering the rest of the globe: normalize once.
function fixWinding(fc) {
  const fix = poly => { if (d3.geoArea({ type: 'Polygon', coordinates: poly }) > 2 * Math.PI) poly.forEach(r => r.reverse()); };
  for (const f of fc.features) { const g = f.geometry; if (!g) continue; if (g.type === 'Polygon') fix(g.coordinates); else if (g.type === 'MultiPolygon') g.coordinates.forEach(fix); }
}
[D.land10, D.land50, D.lakes, D.countries, D.boroughs].forEach(fixWinding);
const W = 360;
const R_KM = 6371;
const km = (a, b) => d3.geoDistance(a, b) * R_KM;

function river(...names) {
  const fs_ = D.rivers.features.filter(f => f.geometry && names.includes(f.properties.name));
  if (!fs_.length) throw new Error('river not found: ' + names);
  const coords = [];
  for (const f of fs_) (f.geometry.type === 'LineString' ? [f.geometry.coordinates] : f.geometry.coordinates).forEach(c => coords.push(c));
  return { type: 'MultiLineString', coordinates: coords };
}
function lake(name) {
  const f = D.lakes.features.find(f => f.properties.name === name);
  if (!f) throw new Error('lake not found ' + name);
  return f.geometry;
}
function country(name) {
  const f = D.countries.features.find(f => f.properties.NAME === name || f.properties.ADMIN === name);
  if (!f) throw new Error('country not found ' + name);
  return f.geometry;
}
function place(name, adm0) {
  const f = D.places.features.find(f => f.properties.name === name && (!adm0 || f.properties.adm0name === adm0));
  if (!f) throw new Error('place not found ' + name);
  return [f.properties.longitude, f.properties.latitude];
}

// --- frames -----------------------------------------------------------------
// Mercator frame fitted to a lon/lat box. Keeps parallels horizontal (needed for "drag the line" rounds).
function mercFrame(bbox, pad = 0, w = W) {
  const [lw, ls, le, ln] = bbox;
  const p = d3.geoMercator().scale(1).translate([0, 0]);
  const a = p([lw, ln]), b = p([le, ls]);
  const k = (w - 2 * pad) / (b[0] - a[0]);
  const h = Math.round((b[1] - a[1]) * k + 2 * pad);
  p.scale(k).translate([pad - a[0] * k, pad - a[1] * k]).clipExtent([[-4, -4], [w + 4, h + 4]]);
  const y0 = p([0, 0])[1];
  return { type: 'merc', w, h, proj: p, bbox, geo: { type: 'merc', k, y0, w, h, lw, le } };
}
// Linear frame over a cos-corrected image crop (lon and lat both map linearly to pixels).
function linFrame(bbox, w = W) {
  const [lw, ls, le, ln] = bbox;
  const mid = (ln + ls) / 2 * Math.PI / 180;
  const h = Math.round(w * (ln - ls) / ((le - lw) * Math.cos(mid)));
  const X = lon => (lon - lw) / (le - lw) * w, Y = lat => (ln - lat) / (ln - ls) * h;
  const clip = d3.geoClipRectangle(-4, -4, w + 4, h + 4);
  const proj = { stream: s => { const c = clip(s); return { point(x, y) { c.point(X(x), Y(y)); }, lineStart() { c.lineStart(); }, lineEnd() { c.lineEnd(); }, polygonStart() { c.polygonStart(); }, polygonEnd() { c.polygonEnd(); }, sphere() {} }; } };
  const f = ([lon, lat]) => [X(lon), Y(lat)];
  proj.point = f;
  return { type: 'lin', w, h, proj, bbox, pt: f, geo: { type: 'lin', lw, ls, le, ln, w, h } };
}
// Equal-area view centered on a point, for plates that reach high latitudes (no interactive use).
function azFrame(center, radiusDeg, w = W, h = 290) {
  const p = d3.geoAzimuthalEqualArea().rotate([-center[0], -center[1]]).scale(1).translate([0, 0]).clipAngle(Math.min(170, radiusDeg * 2));
  const r = Math.abs(p([center[0], center[1] + radiusDeg])[1]), k = (Math.min(w, h) / 2 - 4) / r;
  p.scale(k).translate([w / 2, h / 2]).clipExtent([[-4, -4], [w + 4, h + 4]]);
  return { type: 'az', w, h, proj: p, bbox: [center[0] - radiusDeg, center[1] - radiusDeg, center[0] + radiusDeg, center[1] + radiusDeg] };
}
const pt = (fr, ll) => fr.type === 'lin' ? fr.pt(ll) : fr.proj(ll);

// drop points closer than `min` px to the previous one: keeps paths small without visible change
function thinProj(proj, min = 0.5) {
  return { stream: s => proj.stream({
    _l: null,
    point(x, y) { const l = this._l; if (!l || Math.abs(x - l[0]) + Math.abs(y - l[1]) >= min) { s.point(x, y); this._l = [x, y]; } },
    lineStart() { this._l = null; s.lineStart(); }, lineEnd() { s.lineEnd(); },
    polygonStart() { s.polygonStart(); }, polygonEnd() { s.polygonEnd(); }, sphere() {} }) };
}
function pathD(fr, geom, min) {
  const p = d3.geoPath(thinProj(fr.proj, min)).digits(1);
  return p(geom) || '';
}
const esc = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;');

// --- layers -----------------------------------------------------------------
const L = {
  sea: () => fr => `<rect class="pl-sea" width="${fr.w}" height="${fr.h}"/>`,
  paper: () => fr => `<rect class="pl-paper" width="${fr.w}" height="${fr.h}"/>`,
  img: (href) => fr => `<image href="${href}" width="${fr.w}" height="${fr.h}" preserveAspectRatio="none"/>`,
  land: (res = 50, cls = 'pl-land') => fr => `<path class="${cls}" d="${pathD(fr, res === 10 ? D.land10 : D.land50, res === 10 ? 0.6 : 0.9)}"/>`,
  geom: (g, cls) => fr => `<path class="${cls}" d="${pathD(fr, g)}"/>`,
  river: (names, cls = 'pl-river') => fr => `<path class="${cls}" d="${pathD(fr, river(...[].concat(names)))}"/>`,
  borders: (cls = 'pl-border') => fr => `<path class="${cls}" d="${pathD(fr, { type: 'GeometryCollection', geometries: D.countries.features.map(f => f.geometry) }, 1.3)}"/>`,
  // settled international boundaries only (no disputed or line-of-control classes)
  intl: (cls = 'pl-border') => fr => `<path class="${cls}" d="${pathD(fr, { type: 'GeometryCollection', geometries: D.lines.features.filter(f => f.properties.FEATURECLA === 'International boundary (verify)').map(f => f.geometry) }, 1.2)}"/>`,
  lakes: (names) => fr => names.map(n => `<path class="pl-lake" d="${pathD(fr, lake(n))}"/>`).join(''),
  line: (coords, cls = 'pl-dash') => fr => `<path class="${cls}" d="${pathD(fr, { type: 'LineString', coordinates: coords })}"/>`,
  // straight line in plate space between two lon/lat points (a rhumb line on Mercator)
  seg: (a, b, cls = 'pl-dash') => fr => { const p = pt(fr, a), q = pt(fr, b); return `<path class="${cls}" d="M${p[0].toFixed(1)},${p[1].toFixed(1)}L${q[0].toFixed(1)},${q[1].toFixed(1)}"/>`; },
  parallel: (lat, cls = 'pl-eq', label) => fr => { const y = pt(fr, [fr.bbox[0], lat])[1].toFixed(1); return `<path class="${cls}" d="M0,${y}H${fr.w}"/>` + (label ? `<text class="pl-t pl-halo" x="${fr.w - 6}" y="${y - 4}" text-anchor="end">${esc(label)}</text>` : ''); },
  dot: (ll, label, o = {}) => fr => { const p = pt(fr, ll); const dx = o.dx ?? 6, dy = o.dy ?? 3.5; return `<circle class="${o.cls || 'pl-pt'}" cx="${p[0].toFixed(1)}" cy="${p[1].toFixed(1)}" r="${o.r || 2.6}"/>` + (label ? `<text class="pl-t pl-halo" x="${(p[0] + dx).toFixed(1)}" y="${(p[1] + dy).toFixed(1)}"${o.anchor ? ` text-anchor="${o.anchor}"` : ''}>${esc(label)}</text>` : ''); },
  cross: (ll) => fr => { const p = pt(fr, ll), s = 5; return `<path class="pl-x" d="M${p[0] - s},${p[1] - s}l${2 * s},${2 * s}M${p[0] - s},${p[1] + s}l${2 * s},${-2 * s}"/>`; },
  letter: (ll, ch) => fr => { const p = pt(fr, ll); return `<circle class="pl-letter-bg" cx="${p[0].toFixed(1)}" cy="${p[1].toFixed(1)}" r="10"/><text class="pl-letter" x="${p[0].toFixed(1)}" y="${(p[1] + 4.2).toFixed(1)}" text-anchor="middle">${ch}</text>`; },
  // numbered reveal mark: dashed ring plus a numbered badge
  // an unnumbered ring for the unsolved plate: "this is the spot to pin"
  spot: (ll, r = 16) => fr => { const p = pt(fr, ll); return `<circle class="pl-ring-h" cx="${p[0].toFixed(1)}" cy="${p[1].toFixed(1)}" r="${r}"/><circle class="pl-ring" cx="${p[0].toFixed(1)}" cy="${p[1].toFixed(1)}" r="${r}"/>`; },
  ring: (ll, n, r = 16, o = {}) => fr => { const p = pt(fr, ll); const bx = p[0] + (o.bx ?? r * 0.75), by = p[1] - (o.by ?? r * 0.75); return `<circle class="pl-ring-h" cx="${p[0].toFixed(1)}" cy="${p[1].toFixed(1)}" r="${r}"/><circle class="pl-ring" cx="${p[0].toFixed(1)}" cy="${p[1].toFixed(1)}" r="${r}"/><circle class="pl-badge" cx="${bx.toFixed(1)}" cy="${by.toFixed(1)}" r="8.5"/><text class="pl-badge-t" x="${bx.toFixed(1)}" y="${(by + 3.8).toFixed(1)}" text-anchor="middle">${n}</text>`; },
  text: (ll, s, cls = 'pl-t pl-halo', o = {}) => fr => { const p = pt(fr, ll); return `<text class="${cls}" x="${(p[0] + (o.dx || 0)).toFixed(1)}" y="${(p[1] + (o.dy || 0)).toFixed(1)}"${o.anchor ? ` text-anchor="${o.anchor}"` : ''}>${esc(s)}</text>`; },
  scale: () => fr => {
    const [lw, ls, le, ln] = fr.bbox, mid = (ls + ln) / 2;
    const kmPerPx = km([lw, mid], [le, mid]) / (pt(fr, [le, mid])[0] - pt(fr, [lw, mid])[0]);
    const nice = [0.5, 1, 2, 5, 10, 20, 50, 100, 200, 500, 1000, 2000].filter(v => v / kmPerPx <= 110).pop() || 0.5;
    const len = nice / kmPerPx, x = 12, y = fr.h - 12;
    return `<path class="pl-scale" d="M${x},${y - 4}V${y}H${(x + len).toFixed(1)}V${y - 4}"/><text class="pl-t pl-halo" x="${(x + len + 5).toFixed(1)}" y="${y + 1}">${nice.toLocaleString('en-US')} km</text>`;
  },
  // a circle of a given radius in kilometers on the Earth's surface
  circle: (c, km_, cls = 'pl-hl') => fr => `<path class="${cls}" d="${pathD(fr, d3.geoCircle().center(c).radius(km_ / R_KM * 180 / Math.PI).precision(1)())}"/>`,
  raw: s => fr => typeof s === 'function' ? s(fr) : s,
  clipTo: (bbox, inner) => fr => { const a = pt(fr, [bbox[0], bbox[3]]), b = pt(fr, [bbox[2], bbox[1]]); const id = 'c' + Math.random().toString(36).slice(2, 8); return `<clipPath id="${id}"><rect x="${a[0].toFixed(1)}" y="${a[1].toFixed(1)}" width="${(b[0] - a[0]).toFixed(1)}" height="${(b[1] - a[1]).toFixed(1)}"/></clipPath><g clip-path="url(#${id})">${inner.map(l => l(fr)).join('')}</g>`; },
  box: (bbox) => fr => { const a = pt(fr, [bbox[0], bbox[3]]), b = pt(fr, [bbox[2], bbox[1]]); return `<rect class="pl-box" x="${a[0].toFixed(1)}" y="${a[1].toFixed(1)}" width="${(b[0] - a[0]).toFixed(1)}" height="${(b[1] - a[1]).toFixed(1)}"/>`; },
};
function svg(fr, layers, extra = '') {
  return `<svg class="plate-svg" viewBox="0 0 ${fr.w} ${fr.h}" role="img"${extra}>${layers.map(l => l(fr)).join('')}</svg>`;
}
// simplified geometry for the reveal globe
function slim(geom, step = 0.05) {
  const r = v => Math.round(v * 100) / 100;
  const lines = geom.type === 'MultiLineString' ? geom.coordinates : geom.type === 'LineString' ? [geom.coordinates] : geom.type === 'Polygon' ? geom.coordinates : geom.coordinates.flat();
  return { type: 'MultiLineString', coordinates: lines.map(c => { const o = []; let l; for (const p of c) { if (!l || Math.abs(p[0] - l[0]) + Math.abs(p[1] - l[1]) > step) { o.push([r(p[0]), r(p[1])]); l = p; } } const e = c[c.length - 1]; o.push([r(e[0]), r(e[1])]); return o; }) };
}
// build/build.js writes the geography bank whole. The page loads it in two parts: the rounds (bank-geo.js), which the game needs
// before it can start, and the drawn plates (plates.js), most of the bytes, which follow. core.js puts them back together (plated).
// Splitting a bank that is already split does nothing.
function splitGeo() {
  const file = path.join(ROOT, 'dist/bank-geo.js'), w = {}; new Function('window', fs.readFileSync(file, 'utf8'))(w);
  const geo = w.OXBOW_GEO; if (!geo.some(r => r.views.some(v => v.svg !== undefined))) return false;
  const plates = {};
  for (const r of geo) {
    const p = plates[r.id] = { v: r.views.map(v => v.svg === undefined ? null : v.svg), r: {} }; r.views.forEach(v => { delete v.svg; });
    for (const k of ['svg', 'add']) if (r.reveal && r.reveal[k] !== undefined) { p.r[k] = r.reveal[k]; delete r.reveal[k]; }
  }
  fs.writeFileSync(file, 'window.OXBOW_GEO=' + JSON.stringify(geo) + ';\n');
  fs.writeFileSync(path.join(ROOT, 'dist/plates.js'), 'window.OXBOW_PLATES=' + JSON.stringify(plates) + ';window.dispatchEvent&&window.dispatchEvent(new Event("plates"));\n');
  return true;
}
module.exports = { d3, D, W, L, svg, mercFrame, linFrame, azFrame, pt, river, lake, country, place, km, slim, ROOT, esc, splitGeo };
