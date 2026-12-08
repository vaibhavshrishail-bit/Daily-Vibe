// Topographic contour lines from a height field. One generator draws the page background, the hero card, the app icon, the link
// preview and the share picture, so every line on the site is an isoline of some landscape: nested rings around the summits,
// crowded where the ground is steep, with every fifth line drawn heavier as an index contour.
export function rngOf(seed) { let s = seed >>> 0; return () => { s = (s + 0x6D2B79F5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
// A landscape: a handful of hills and a few hollows, each a stretched and turned bell. With wrap, the land repeats edge to edge, so
// a tile of it joins itself without a seam.
export function land({ w, h, seed = 1, hills = 7, wrap = false, spread = 0.24 }) {
  const r = rngOf(seed), H = [], size = Math.min(w, h);
  for (let k = 0; k < hills; k++) { const a = r() * Math.PI, sx = (0.55 + r() * 0.9) * spread * size, sy = sx * (0.45 + r() * 0.5); H.push({ x: r() * w, y: r() * h, c: Math.cos(a), s: Math.sin(a), sx, sy, amp: (k % 4 === 3 ? -0.55 : 1) * (0.55 + r() * 0.6) }); }
  const img = wrap ? [-1, 0, 1] : [0];
  return (x, y) => { let z = 0; for (const p of H) for (const i of img) for (const j of img) { const dx = x - p.x + i * w, dy = y - p.y + j * h, u = (dx * p.c + dy * p.s) / p.sx, v = (-dx * p.s + dy * p.c) / p.sy; z += p.amp * Math.exp(-(u * u + v * v) / 2); } return z; };
}
// Isolines by marching squares, joined into whole lines. Each has n (its level, counted up from the lowest), index (every fifth),
// closed, and pts.
export function isolines(f, { w, h, step = 10, levels = 12 }) {
  const nx = Math.round(w / step), ny = Math.round(h / step), sx = w / nx, sy = h / ny, V = []; let lo = Infinity, hi = -Infinity;
  for (let j = 0; j <= ny; j++) { const row = V[j] = new Float64Array(nx + 1); for (let i = 0; i <= nx; i++) { const z = row[i] = f(i * sx, j * sy); if (z < lo) lo = z; if (z > hi) hi = z; } }
  const out = [];
  for (let n = 1; n <= levels; n++) {
    const L = lo + (hi - lo) * n / (levels + 1), at = new Map(), list = [];
    const P = (i, j, horiz) => { const a = V[j][i], b = horiz ? V[j][i + 1] : V[j + 1][i], t = (L - a) / (b - a); return horiz ? [(i + t) * sx, j * sy] : [i * sx, (j + t) * sy]; };
    const add = (e1, e2) => { const s = { a: e1, b: e2, used: false }; list.push(s); for (const e of [e1, e2]) { if (!at.has(e)) at.set(e, []); at.get(e).push(s); } };
    for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) {
      const k = (V[j][i] > L ? 8 : 0) | (V[j][i + 1] > L ? 4 : 0) | (V[j + 1][i + 1] > L ? 2 : 0) | (V[j + 1][i] > L ? 1 : 0); if (k === 0 || k === 15) continue;
      const T = `h:${i}:${j}`, R = `v:${i + 1}:${j}`, B = `h:${i}:${j + 1}`, Lf = `v:${i}:${j}`;
      if (k === 1 || k === 14) add(Lf, B); else if (k === 2 || k === 13) add(B, R); else if (k === 3 || k === 12) add(Lf, R); else if (k === 4 || k === 11) add(T, R); else if (k === 6 || k === 9) add(T, B); else if (k === 7 || k === 8) add(Lf, T);
      else { const mid = (V[j][i] + V[j][i + 1] + V[j + 1][i + 1] + V[j + 1][i]) / 4 > L; if ((k === 5) === mid) { add(Lf, T); add(B, R); } else { add(Lf, B); add(T, R); } } // a saddle: the middle of the cell decides which corners join
    }
    const pt = e => { const [t, i, j] = e.split(':'); return P(+i, +j, t === 'h'); };
    for (const s0 of list) {
      if (s0.used) continue; s0.used = true; const chain = [s0.a, s0.b];
      const grow = end => { for (;;) { const e = end ? chain[chain.length - 1] : chain[0], nxt = (at.get(e) || []).find(s => !s.used); if (!nxt) return; nxt.used = true; const o = nxt.a === e ? nxt.b : nxt.a; if (end) chain.push(o); else chain.unshift(o); } };
      grow(true); const closed = chain.length > 3 && chain[0] === chain[chain.length - 1]; if (!closed) grow(false);
      const pts = (closed ? chain.slice(0, -1) : chain).map(pt); if (pts.length >= (closed ? 4 : 2)) out.push({ n, index: n % 5 === 0, closed, pts });
    }
  }
  return out;
}
// the highest points of the land: where a map would print a spot height
export function summits(f, { w, h, step = 10, count = 2, margin = 0.08 }) {
  const found = [];
  for (let y = h * margin; y <= h * (1 - margin); y += step) for (let x = w * margin; x <= w * (1 - margin); x += step) { const z = f(x, y); if (z > f(x - step, y) && z > f(x + step, y) && z > f(x, y - step) && z > f(x, y + step) && z > f(x - step, y - step) && z > f(x + step, y + step) && z > f(x - step, y + step) && z > f(x + step, y - step)) found.push([x, y, z]); }
  return found.sort((a, b) => b[2] - a[2]).slice(0, count);
}
// a smooth path through the midpoints of a line, which rounds off the corners the grid leaves
export function pathOf(line, dp = 1) {
  const p = line.pts, n = p.length, f = v => +v.toFixed(dp), mid = (a, b) => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2], q = (c, e) => `Q${f(c[0])} ${f(c[1])} ${f(e[0])} ${f(e[1])}`;
  if (line.closed) { const m = mid(p[n - 1], p[0]); let d = `M${f(m[0])} ${f(m[1])}`; for (let i = 0; i < n; i++) d += q(p[i], mid(p[i], p[(i + 1) % n])); return d + 'Z'; }
  let d = `M${f(p[0][0])} ${f(p[0][1])}`; for (let i = 1; i < n - 1; i++) d += q(p[i], mid(p[i], p[i + 1])); return d + `L${f(p[n - 1][0])} ${f(p[n - 1][1])}`;
}
// path data for the ordinary contours and for the index contours
export const pathsOf = (lines, dp = 1) => ({ reg: lines.filter(l => !l.index).map(l => pathOf(l, dp)).join(''), idx: lines.filter(l => l.index).map(l => pathOf(l, dp)).join('') });
