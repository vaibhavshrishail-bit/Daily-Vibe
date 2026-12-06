// A draggable globe for placing a pin. The pin stays under the crosshair at the centre:
// tap to jump there, drag the globe to fine-tune, so a thumb never hides the mark.
import { geoOrthographic, geoPath, geoGraticule10, geoDistance, geoInterpolate } from 'd3-geo';
import { feature } from 'topojson-client';
import { clamp } from './core.js';
const ZMAX = 160; // far enough in that an island 3 km across is plain to see

const world = { lo: null, hi: null, lakes: null, borders: null, waiters: new Set() };
const grat = geoGraticule10();
function loadWorld() {
  if (world.started) return; world.started = true;
  const get = (u, k, f) => fetch(u).then(r => r.json()).then(j => { world[k] = f(j); world.waiters.forEach(fn => fn()); }).catch(() => {});
  get('data/land-110m.json', 'lo', j => feature(j, j.objects.land));
  get('data/land-50m.json', 'hi', j => feature(j, j.objects.land));
  get('data/lakes.json', 'lakes', j => j);
  get('data/islets.json', 'islets', j => j); // small islands near pin targets that the 1:50m land leaves out (build/site.js)
  get('data/borders.json', 'borders', j => j);
}
const css = (elm, name) => getComputedStyle(elm).getPropertyValue(name).trim();

export class Globe {
  constructor(host, opts = {}) {
    loadWorld();
    this.el = host; host.classList.add('globe');
    host.innerHTML = '<canvas aria-label="Globe. Drag to turn it, tap to move the pin."></canvas><div class="g-ctl"><button type="button" data-z="1.7" aria-label="Zoom in">+</button><button type="button" data-z="0.59" aria-label="Zoom out">−</button>' + (opts.onwide ? '<button type="button" data-wide aria-label="Make the map bigger or smaller">⤢</button>' : '') + '</div><div class="g-note"></div>';
    this.cv = host.querySelector('canvas'); this.ctx = this.cv.getContext('2d');
    this.note = host.querySelector('.g-note');
    this.c = (opts.center || [20, 15]).slice(); this.k = opts.k || 1;
    this.touched = !!opts.touched; this.locked = false; this.res = null; this.moving = false;
    this.calm = () => !!opts.calm && opts.calm();
    this.onchange = opts.onchange || (() => {}); this.onwide = opts.onwide || (() => {});
    this.proj = geoOrthographic().clipAngle(90).precision(0.5);
    this.pts = new Map();
    const cv = this.cv;
    cv.addEventListener('pointerdown', e => this.down(e)); cv.addEventListener('pointermove', e => this.move(e));
    cv.addEventListener('pointerup', e => this.up(e)); cv.addEventListener('pointercancel', e => this.up(e, true));
    // iPhone Safari: keep the page from scrolling or pinch-zooming while a finger is on the globe
    for (const t of ['touchstart', 'touchmove', 'gesturestart', 'gesturechange']) cv.addEventListener(t, e => e.preventDefault(), { passive: false });
    cv.addEventListener('wheel', e => { e.preventDefault(); this.zoom(e.deltaY < 0 ? 1.15 : 0.87); }, { passive: false });
    host.querySelector('.g-ctl').addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; if (b.dataset.z) this.zoom(+b.dataset.z, true); else this.onwide(); });
    this.redraw = () => this.need(); world.waiters.add(this.redraw);
    this.ro = new ResizeObserver(() => this.size()); this.ro.observe(host);
    this.size(); this.setNote();
  }
  destroy() { world.waiters.delete(this.redraw); this.ro.disconnect(); cancelAnimationFrame(this.raf); cancelAnimationFrame(this.fly_); }
  setNote() { this.note.textContent = this.locked ? '' : this.touched ? 'Drag the globe to fine-tune. The pin stays under the crosshair.' : 'Tap the globe to move the pin there.'; }
  size() { const r = this.el.getBoundingClientRect(), d = Math.min(window.devicePixelRatio || 1, 2.5); this.w = Math.max(50, r.width); this.h = Math.max(50, r.height); this.cv.width = Math.round(this.w * d); this.cv.height = Math.round(this.h * d); this.d = d; this.need(); }
  get R() { return (Math.min(this.w, this.h) / 2 - 10) * this.k; }
  need() { cancelAnimationFrame(this.raf); this.raf = requestAnimationFrame(() => this.draw()); }
  settle() { clearTimeout(this.st); this.moving = true; this.st = setTimeout(() => { this.moving = false; this.need(); }, 160); }
  xy(e) { const r = this.cv.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; }
  down(e) {
    try { this.cv.setPointerCapture(e.pointerId); } catch (x) { /* older Safari */ } const p = this.xy(e); this.pts.set(e.pointerId, p); cancelAnimationFrame(this.fly_);
    if (this.pts.size === 1) this.g = { p, c: this.c.slice(), t: performance.now(), moved: false, pinch: false };
    else if (this.pts.size === 2) { const [a, b] = [...this.pts.values()]; this.g.pinch = true; this.g.moved = true; this.pd = { d: Math.hypot(a[0] - b[0], a[1] - b[1]), k: this.k }; }
  }
  move(e) {
    if (!this.pts.has(e.pointerId) || !this.g) return; const p = this.xy(e); this.pts.set(e.pointerId, p);
    if (this.pts.size >= 2 && this.pd) { const [a, b] = [...this.pts.values()]; this.k = clamp(this.pd.k * Math.hypot(a[0] - b[0], a[1] - b[1]) / this.pd.d, 1, ZMAX); this.settle(); this.need(); return; }
    if (this.g.pinch) return;
    const dx = p[0] - this.g.p[0], dy = p[1] - this.g.p[1];
    if (!this.g.moved && Math.hypot(dx, dy) < 7) return;
    this.g.moved = true;
    const s = 180 / Math.PI / this.R, lat = clamp(this.g.c[1] + dy * s, -88, 88);
    this.c = [((this.g.c[0] - dx * s / Math.max(0.25, Math.cos(lat * Math.PI / 180)) + 540) % 360) - 180, lat];
    if (!this.locked) this.touch();
    this.settle(); this.need();
  }
  up(e, cancel) {
    const g = this.g, p = this.pts.get(e.pointerId); this.pts.delete(e.pointerId);
    if (this.pts.size < 2) this.pd = null;
    if (this.pts.size) return;
    this.g = null;
    if (cancel || !g || g.moved || !p || performance.now() - g.t > 700) return;
    this.setup(); const ll = this.proj.invert(p);
    if (!ll || !isFinite(ll[0]) || geoDistance(ll, this.c) > Math.PI / 2 - 0.02) return;
    if (!this.locked) this.touch();
    this.fly(ll, this.k);
  }
  touch() { if (!this.touched) { this.touched = true; this.setNote(); } this.onchange(this.c); }
  zoom(f, anim) { const k = clamp(this.k * f, 1, ZMAX); if (anim) this.fly(this.c, k); else { this.k = k; this.settle(); this.need(); } }
  fly(to, k, ms = 360) {
    cancelAnimationFrame(this.fly_);
    const from = this.c.slice(), k0 = this.k, it = geoInterpolate(from, to), t0 = performance.now();
    const done = () => { this.c = to.slice(); this.k = k; this.moving = false; this.need(); if (!this.locked && this.touched) this.onchange(this.c); };
    if (this.calm() || ms <= 0) return done();
    const step = now => { const u = Math.min(1, (now - t0) / ms), e = 1 - Math.pow(1 - u, 3); this.c = it(e); this.k = k0 * Math.pow(k / k0, e); this.moving = u < 1; this.need(); if (u < 1) this.fly_ = requestAnimationFrame(step); else done(); };
    this.fly_ = requestAnimationFrame(step);
  }
  // after a guess: show both pins, the arc between them, and any round overlay (a river, say)
  showResult(guess, answer, overlay, kmax = 12) {
    this.locked = true; this.res = { guess, answer, overlay, open: kmax >= 40 }; this.setNote(); // open: a deep zoom onto something small, so the answer mark must not sit on top of it
    const ang = geoDistance(guess, answer);
    if (ang > 2.6) return this.fly(answer, 1, 500);
    const mid = ang < 1e-6 ? answer : geoInterpolate(guess, answer)(0.5);
    this.fly(mid, clamp(0.72 / Math.max(Math.sin(ang / 2), 0.012), 1, kmax), 650); // kmax keeps enough coast in view to read the result
  }
  setup() { this.proj.translate([this.w / 2, this.h / 2]).scale(this.R).rotate([-this.c[0], -this.c[1]]); }
  draw() {
    const x = this.ctx, w = this.w, h = this.h, d = this.d, E = this.el;
    const C = { water: css(E, '--water'), land: css(E, '--land'), ink: css(E, '--ink'), ink2: css(E, '--ink2'), mag: css(E, '--mag'), ok: css(E, '--ok'), river: css(E, '--river'), sheet: css(E, '--sheet') };
    x.setTransform(d, 0, 0, d, 0, 0); x.clearRect(0, 0, w, h); this.setup();
    const path = geoPath(this.proj, x);
    x.beginPath(); path({ type: 'Sphere' }); x.fillStyle = C.water; x.fill();
    x.beginPath(); path(grat); x.strokeStyle = C.ink2; x.globalAlpha = 0.28; x.lineWidth = 0.6; x.stroke(); x.globalAlpha = 1;
    const land = this.moving ? (world.lo || world.hi) : (world.hi || world.lo);
    if (land) { x.beginPath(); path(land); x.fillStyle = C.land; x.fill(); x.strokeStyle = C.ink; x.lineWidth = 0.8; x.stroke(); }
    if (world.islets && this.k >= 6) { x.beginPath(); path(world.islets); x.fillStyle = C.land; x.fill(); x.strokeStyle = C.ink; x.lineWidth = 0.8; x.stroke(); }
    if (world.borders) { x.beginPath(); path(world.borders); x.setLineDash([3, 2.5]); x.strokeStyle = C.ink2; x.globalAlpha = 0.6; x.lineWidth = 0.7; x.stroke(); x.setLineDash([]); x.globalAlpha = 1; x.strokeStyle = C.ink; }
    if (world.lakes && !this.moving) { x.beginPath(); path(world.lakes); x.fillStyle = C.water; x.fill(); x.lineWidth = 0.6; x.stroke(); }
    x.beginPath(); path({ type: 'Sphere' }); x.strokeStyle = C.ink; x.lineWidth = 1.5; x.stroke();
    const vis = ll => geoDistance(ll, this.c) < Math.PI / 2 - 0.01;
    const pin = (p, col) => { x.beginPath(); x.moveTo(p[0], p[1]); x.lineTo(p[0] - 7, p[1] - 19); x.arc(p[0], p[1] - 22, 8, Math.PI * 0.8, Math.PI * 2.2); x.closePath(); x.fillStyle = col; x.fill(); x.strokeStyle = '#fff'; x.lineWidth = 1.6; x.stroke(); x.beginPath(); x.arc(p[0], p[1] - 22, 2.6, 0, 7); x.fillStyle = '#fff'; x.fill(); };
    if (this.res) {
      const { guess, answer, overlay, open } = this.res;
      if (overlay) { x.beginPath(); path(overlay); x.strokeStyle = C.river; x.lineWidth = 2; x.lineJoin = 'round'; x.stroke(); }
      x.beginPath(); path({ type: 'LineString', coordinates: [guess, answer] }); x.setLineDash([6, 4]); x.strokeStyle = C.ink; x.lineWidth = 1.5; x.stroke(); x.setLineDash([]);
      if (vis(answer)) { const p = this.proj(answer), wide = open && !this.moving && this.k >= 30; x.beginPath(); x.arc(p[0], p[1], wide ? 30 : 9, 0, 7); x.strokeStyle = '#fff'; x.lineWidth = 5; x.stroke(); x.strokeStyle = C.ok; x.lineWidth = 2.6; x.stroke(); if (!wide) { x.beginPath(); x.arc(p[0], p[1], 2.6, 0, 7); x.fillStyle = C.ok; x.fill(); } }
      if (vis(guess)) pin(this.proj(guess), C.mag);
    } else {
      const cx = w / 2, cy = h / 2;
      x.strokeStyle = C.ink; x.lineWidth = 1.2; x.beginPath(); x.moveTo(cx - 22, cy); x.lineTo(cx - 7, cy); x.moveTo(cx + 7, cy); x.lineTo(cx + 22, cy); x.moveTo(cx, cy + 7); x.lineTo(cx, cy + 22); x.stroke();
      if (this.touched) pin([cx, cy], C.mag); else { x.beginPath(); x.arc(cx, cy, 3, 0, 7); x.fillStyle = C.mag; x.fill(); }
    }
  }
}
