// Call the Experiment: every diagram is drawn from the model stated in the round, so picture and claim cannot drift apart.
const f1 = n => (Math.round(n * 10) / 10).toFixed(1);
const P = (w, h, body) => `<svg class="ex-svg" viewBox="0 0 ${w} ${h}" role="img">${body}</svg>`;

/* ---- mirror: rays from feet and head-top meet the glass halfway to the eye, at any distance */
const mirror = {
  model(d) { const H = 180, E = 168; return { lo: E / 2, hi: (E + H) / 2, need: (E + H) / 2 - E / 2, d }; },
  panel(v) {
    const g = 135, s = 100 / 180, mx = 182, d = v === 'B' ? 2 : 1, x = mx - d * 62, m = mirror.model(d);
    const eye = g - 168 * s, top = g - 180 * s, lo = g - m.lo * s, hi = g - m.hi * s;
    let b = `<path class="ex-ground" d="M8,${g}H194"/>`;
    b += `<path class="ex-soft" d="M${mx},${g - 118}V${g}"/>`;
    b += `<circle class="ex-ink" cx="${x}" cy="${top + 7}" r="7"/><path class="ex-ink" d="M${x},${top + 14}V${g - 38}M${x},${g - 38}l-8,38M${x},${g - 38}l8,38M${x - 10},${top + 30}h20"/>`;
    if (v !== 'setup') {
      b += `<path class="ex-ray" d="M${x},${g}L${mx},${lo}L${x},${eye}M${x},${top}L${mx},${hi}L${x},${eye}"/>`;
      b += `<path class="ex-key" d="M${mx},${hi}V${lo}"/><text class="ex-t ex-acc" x="${mx - 5}" y="${(lo + hi) / 2 + 4}" text-anchor="end">${m.need} cm</text>`;
    } else b += `<text class="ex-t" x="${mx - 7}" y="${g - 60}" text-anchor="end">?</text>`;
    return P(200, 150, b);
  },
  caption(v) { return v === 'B' ? 'Twice as far: still 90 cm' : v === 'A' ? 'Rays meet the glass at 84 cm and 174 cm' : ''; },
};

/* ---- bottles: blown, the air column sets the note; tapped, the glass and water do */
const bottles = {
  air: [0.88, 0.5, 0.15],
  tones(v) { return v === 'B' ? [620, 500, 400] : bottles.air.map(a => Math.round(180 / Math.sqrt(a))); },
  listen(v) { return ['Emptiest', 'Half', 'Fullest'].map((n, i) => ({ label: n + ' ♪', tone: bottles.tones(v)[i] })); },
  listenLabels: ['Blown:', 'Tapped:'],
  panel(v) {
    const xs = [38, 100, 162], g = 138, bh = 70, t = bottles.tones(v), lo = Math.log(170), hi = Math.log(700);
    let b = `<path class="ex-ground" d="M8,${g}H194"/>`;
    xs.forEach((x, i) => {
      const wl = g - 2 - (bh - 4) * (1 - bottles.air[i]);
      b += `<rect class="ex-water" x="${x - 15}" y="${wl}" width="30" height="${g - 2 - wl}"/>`;
      b += `<path class="ex-ink" d="M${x - 5},${g - bh - 26}V${g - bh - 8}Q${x - 16},${g - bh - 4} ${x - 16},${g - bh + 8}V${g - 1}H${x + 16}V${g - bh + 8}Q${x + 16},${g - bh - 4} ${x + 5},${g - bh - 8}V${g - bh - 26}"/>`;
      if (v !== 'setup') { const y = 34 - (Math.log(t[i]) - lo) / (hi - lo) * 26; b += `<circle class="ex-note" cx="${x}" cy="${y}" r="5"/><path class="ex-note-s" d="M${x + 5},${y}v-14"/>`; }
    });
    if (v !== 'setup') b += `<text class="ex-t ex-soft-t" x="6" y="12">high</text><text class="ex-t ex-soft-t" x="6" y="40">low</text>`;
    return P(200, 150, b);
  },
  caption(v) { return v === 'B' ? 'Tapped: more water, lower note' : v === 'A' ? 'Blown: less air, higher note' : ''; },
};

/* ---- tank: Torricelli. A jet from depth d that falls h lands 2*sqrt(d*h) away */
const tank = {
  range(depth, stand) { return 2 * Math.sqrt(depth * (1 - depth + stand)); }, // in tank heights
  panel(v) {
    const Hh = 56, stand = v === 'B' ? 1 : 0, g = 140, bot = g - stand * Hh, top = bot - Hh, x0 = 20, x1 = 46;
    const ds = [0.25, 0.5, 0.75], R = ds.map(d => tank.range(d, stand)), best = Math.max(...R);
    let b = `<path class="ex-ground" d="M8,${g}H194"/>`;
    if (stand) b += `<path class="ex-soft" d="M${x0 + 3},${bot}V${g}M${x1 - 3},${bot}V${g}M${x0 + 3},${bot + 18}L${x1 - 3},${g - 4}"/>`;
    b += `<rect class="ex-water" x="${x0}" y="${top + 3}" width="${x1 - x0}" height="${Hh - 3}"/><path class="ex-ink" d="M${x0},${top - 4}V${bot}H${x1}V${top - 4}"/>`;
    if (v !== 'setup') ds.forEach((d, i) => {
      const y0 = top + d * Hh, fall = g - y0, win = Math.abs(R[i] - best) < 1e-9;
      let p = `M${x1},${y0}`; for (let k = 1; k <= 14; k++) { const yy = fall * k / 14; p += `L${f1(x1 + Math.sqrt(4 * d * Hh * yy))},${f1(y0 + yy)}`; }
      const lx = x1 + R[i] * Hh;
      b += `<path class="ex-jet${win ? ' ex-win' : ''}" d="${p}"/><path class="${win ? 'ex-key' : 'ex-ink'}" d="M${f1(lx)},${g - 6}V${g + 5}"/>`;
    });
    else ds.forEach(d => { b += `<circle class="ex-dot" cx="${x1}" cy="${top + d * Hh}" r="2.4"/>`; });
    return P(200, 150, b);
  },
  caption(v) { if (v === 'setup') return ''; const st = v === 'B' ? 1 : 0, r = [0.25, 0.5, 0.75].map(d => tank.range(d, st).toFixed(2)); return `Top ${r[0]}, middle ${r[1]}, bottom ${r[2]} tank heights from the wall`; },
};

/* ---- blind spot: a real experiment on the phone itself */
const blindspot = {
  stack: true,
  panel(v) {
    const gap = v === 'B';
    return `<div class="bs-strip" role="img" aria-label="${gap ? 'A cross, and a line with a gap in it' : 'A cross and a dot'}"><span class="bs-plus">+</span>${gap ? '<span class="bs-line bs-l1"></span><span class="bs-line bs-l2"></span>' : '<span class="bs-dot"></span>'}</div>`;
  },
  caption(v) { return v === 'B' ? 'Right eye on the cross: the gap closes' : 'Right eye on the cross: the dot disappears'; },
};

/* ---- hoop: along the ball's path the opening is rim diameter × sin(entry angle) */
const hoop = {
  ball: 29.5 / Math.PI, rim: 18,
  open(deg) { return hoop.rim * Math.sin(deg * Math.PI / 180); },
  panel(v) {
    const deg = v === 'B' ? 45 : 30, k = 6.2, cx = 100, cy = 80, rx = hoop.rim * k / 2, ry = hoop.open(deg) * k / 2, br = hoop.ball * k / 2;
    let b = `<ellipse class="ex-rim" cx="${cx}" cy="${cy}" rx="${f1(rx)}" ry="${f1(ry)}"/>`;
    if (v !== 'setup') b += `<circle class="ex-ball" cx="${cx}" cy="${cy}" r="${f1(br)}"/>`;
    b += `<text class="ex-t" x="${cx}" y="16" text-anchor="middle">entry angle ${deg}°</text>`;
    if (v !== 'setup') { const spare = hoop.open(deg) - hoop.ball; b += `<text class="ex-t ex-acc" x="${cx}" y="144" text-anchor="middle">${spare >= 0 ? f1(spare) + ' in to spare' : f1(-spare) + ' in too tight'}</text>`; }
    else b += `<text class="ex-t" x="${cx}" y="144" text-anchor="middle">the rim, seen along the ball’s path</text>`;
    return P(200, 150, b);
  },
  caption(v) { const d = v === 'B' ? 45 : 30; return v === 'setup' ? '' : `Opening ${f1(hoop.open(d))} in, ball ${f1(hoop.ball)} in`; },
};

/* ---- race: energy conservation along each track */
const race = {
  L: 1.2, x1: 0.15, x2: 1.05, v0: 1.2, g: 9.81,
  depth(v) { return v === 'B' ? 0.2 : 0.1; },
  y(x, D) { if (x <= race.x1 || x >= race.x2) return 0; const u = (x - race.x1) / (race.x2 - race.x1); return -D * Math.sin(Math.PI * u) ** 2; },
  // returns sampled [t, x] for the valley track, plus both finishing times
  run(D) {
    const n = 600, dx = race.L / n, s = [[0, 0]]; let t = 0;
    for (let i = 0; i < n; i++) { const xa = i * dx, xb = xa + dx, ya = race.y(xa, D), yb = race.y(xb, D); const ds = Math.hypot(dx, yb - ya); const vm = Math.sqrt(race.v0 ** 2 + 2 * race.g * -((ya + yb) / 2)); t += ds / vm; s.push([t, xb]); }
    return { samples: s, tB: t, tA: race.L / race.v0 };
  },
  panel(v) {
    const D = race.depth(v), sx = 150, ox = 25, yA = 34, yB = 76, sy = 190, r = race.run(D);
    let p = ''; for (let i = 0; i <= 60; i++) { const x = race.L * i / 60; p += (i ? 'L' : 'M') + f1(ox + x / race.L * sx) + ',' + f1(yB - race.y(x, D) * sy); }
    let b = `<path class="ex-ink" d="M${ox},${yA}H${ox + sx}"/><path class="ex-ink" d="${p}"/>`;
    b += `<text class="ex-t" x="8" y="${yA + 4}">A</text><text class="ex-t" x="8" y="${yB + 4}">B</text><path class="ex-soft" d="M${ox + sx},${yA - 12}V${yB + 12}"/>`;
    const fin = v === 'setup' ? 0 : 1, xA = fin ? r.tB / r.tA : 0;
    b += `<circle class="ex-ballA" data-ball="A" cx="${f1(ox + xA * sx)}" cy="${yA - 6}" r="6"/><circle class="ex-ballB" data-ball="B" cx="${f1(ox + fin * sx)}" cy="${yB - 6}" r="6"/>`;
    return P(200, 150, b).replace('<svg ', `<svg data-race="${v}" `);
  },
  caption(v) { if (v === 'setup') return ''; const r = race.run(race.depth(v)); return `A ${r.tA.toFixed(2)} s, B ${r.tB.toFixed(2)} s: B leads by ${Math.round((1 - r.tB / r.tA) * 100)}%`; },
  // plays the race in slow motion; with motion reduced the panel already shows the moment B finishes
  animate(svg, reduce) {
    if (!svg || reduce) return;
    const v = svg.getAttribute('data-race'), D = race.depth(v), r = race.run(D), sx = 150, ox = 25, yB = 76, sy = 190, slow = 2.4;
    const a = svg.querySelector('[data-ball="A"]'), bb = svg.querySelector('[data-ball="B"]'); const t0 = performance.now();
    const step = now => {
      const t = Math.min((now - t0) / 1000 / slow, r.tB);
      let i = 0; while (i < r.samples.length - 1 && r.samples[i + 1][0] < t) i++;
      const s0 = r.samples[i], s1 = r.samples[Math.min(i + 1, r.samples.length - 1)], f = s1[0] > s0[0] ? (t - s0[0]) / (s1[0] - s0[0]) : 0, x = s0[1] + (s1[1] - s0[1]) * f;
      bb.setAttribute('cx', f1(ox + x / race.L * sx)); bb.setAttribute('cy', f1(yB - race.y(x, D) * sy - 6));
      a.setAttribute('cx', f1(ox + Math.min(t / r.tA, 1) * sx));
      if (t < r.tB && svg.isConnected) requestAnimationFrame(step);
    };
    requestAnimationFrame(step);
  },
};

/* ---- lens: thin-lens image; cover the lens (dimmer) or cover the object (part missing) */
const lens = {
  panel(v) {
    const ax = 78, xo = 28, xl = 98, f = 28, doo = xl - xo, di = 1 / (1 / f - 1 / doo), m = di / doo, ho = 38, hi = ho * m, xi = xl + di;
    const tipO = ax - ho, tipI = ax + hi;
    let b = `<path class="ex-soft" d="M8,${ax}H194"/>`;
    b += `<path class="ex-soft" d="M${f1(xi)},${ax - 44}V${ax + 44}"/>`;
    b += `<ellipse class="ex-lens" cx="${xl}" cy="${ax}" rx="6" ry="44"/>`;
    // object arrow: lower half ink, upper half accent
    b += `<path class="ex-ink ex-thick" d="M${xo},${ax}V${ax - ho / 2}"/><path class="ex-key" d="M${xo},${ax - ho / 2}V${tipO}M${xo - 5},${tipO + 7}L${xo},${tipO}L${xo + 5},${tipO + 7}"/>`;
    const rays = [[xl, tipO], [xl, ax + 30]];
    if (v === 'B') {
      b += `<rect class="ex-card" x="${xo - 9}" y="${tipO - 4}" width="18" height="${ho / 2 + 4}"/>`;
      const mid = ax - ho / 2, midI = ax + hi / 2;
      b += `<path class="ex-ray" d="M${xo},${mid}L${xl},${mid}L${f1(xi)},${f1(midI)}M${xo},${mid}L${xl},${ax + 30}L${f1(xi)},${f1(midI)}"/>`;
      b += `<path class="ex-ink ex-thick" d="M${f1(xi)},${ax}V${f1(midI)}"/><path class="ex-ghost" d="M${f1(xi)},${f1(midI)}V${f1(tipI)}"/>`;
    } else {
      const blocked = v === 'A';
      if (blocked) b += `<rect class="ex-card" x="${xl - 12}" y="${ax - 48}" width="5" height="48"/>`;
      rays.forEach(([lx, ly], i) => { const cut = blocked && ly < ax; b += cut ? `<path class="ex-ray" d="M${xo},${tipO}L${xl - 12},${f1(tipO + (ly - tipO) * (xl - 12 - xo) / (lx - xo))}"/>` : `<path class="ex-ray" d="M${xo},${tipO}L${lx},${ly}L${f1(xi)},${f1(tipI)}"/>`; });
      if (blocked) b += `<path class="ex-ray" d="M${xo},${tipO}L${xl},${ax + 12}L${f1(xi)},${f1(tipI)}"/>`;
      const op = blocked ? ' style="opacity:.45"' : '';
      b += `<g${op}><path class="ex-ink ex-thick" d="M${f1(xi)},${ax}V${f1(ax + hi / 2)}"/><path class="ex-key" d="M${f1(xi)},${f1(ax + hi / 2)}V${f1(tipI)}M${f1(xi - 4)},${f1(tipI - 6)}L${f1(xi)},${f1(tipI)}L${f1(xi + 4)},${f1(tipI - 6)}"/></g>`;
    }
    return P(200, 150, b);
  },
  caption(v) { return v === 'A' ? 'Half the lens: whole image, half the light' : v === 'B' ? 'Half the arrow: half the image' : 'Arrow, lens, screen'; },
};

/* ---- boat: afloat, cargo displaces its weight; sunk, its volume */
const boat = {
  area: 32, mass: 26, rockDensity: 2.6,
  dropMm(v) { return v === 'A' ? (boat.mass - boat.mass / boat.rockDensity) / boat.area : 0; }, // litres per m² = mm
  panel(v) {
    const base = 62, ex = 12, lvl = base + boat.dropMm(v) * ex, bot = 132, bx = 86;
    const lift = v === 'setup' ? 0 : -5;
    let b = `<rect class="ex-water" x="14" y="${f1(lvl)}" width="172" height="${f1(bot - lvl)}"/><path class="ex-ink" d="M14,40V${bot}H186V40"/>`;
    b += `<path class="ex-level" d="M14,${base}H186"/>`;
    const hy = lvl + lift;
    b += `<path class="ex-hull" d="M${bx - 36},${f1(hy - 12)}L${bx - 26},${f1(hy + 10)}H${bx + 26}L${bx + 36},${f1(hy - 12)}Z"/>`;
    if (v === 'setup') b += `<path class="ex-rock" d="M${bx - 10},${f1(hy + 2)}l4,-11l10,-3l8,6l-2,8Z"/>`;
    if (v === 'A') b += `<path class="ex-rock" d="M150,${bot - 1}l4,-11l10,-3l8,6l-2,8Z"/>`;
    if (v === 'B') b += `<rect class="ex-log" x="140" y="${f1(lvl - 4)}" width="34" height="9" rx="4.5"/>`;
    if (v !== 'setup') { const d = boat.dropMm(v); b += `<text class="ex-t ex-acc" x="182" y="${base - 6}" text-anchor="end">${d ? '−' + d.toFixed(1) + ' mm' : 'no change'}</text>`; }
    return P(200, 150, b);
  },
  caption(v) { return v === 'A' ? 'Rock on the bottom: level drops' : v === 'B' ? 'Log afloat: level holds' : 'Dashed line: the starting level'; },
};

/* ---- doppler: heard pitch = f0 / (1 + (v/c) * x / sqrt(x^2 + d^2)), x = position along the road, d = how far back you stand */
const doppler = {
  stack: true, f0: 700, v: 25, c: 343, span: 200,
  dist(v) { return v === 'B' ? 50 : 5; },
  f(x, d) { return doppler.f0 / (1 + doppler.v / doppler.c * x / Math.hypot(x, d)); },
  ends() { const k = doppler.v / doppler.c; return [doppler.f0 / (1 - k), doppler.f0 / (1 + k)]; },
  // the stretch of road over which the pitch does the middle half of its fall
  slide(d) { return 2 * d / Math.sqrt(3); },
  panel(v) {
    const X0 = 22, X1 = 190, Y0 = 26, Y1 = 118, [hi, lo] = doppler.ends(), S = doppler.span;
    const px = x => X0 + (x + S) / (2 * S) * (X1 - X0), py = f => Y1 - (f - (lo - 12)) / (hi + 12 - (lo - 12)) * (Y1 - Y0);
    if (v === 'setup') {
      let b = `<path class="ex-ground" d="M8,70H194"/><path class="ex-soft" d="M8,58H194"/>`;
      b += `<rect class="ex-hull" x="30" y="46" width="34" height="18" rx="3"/><circle class="ex-dot" cx="38" cy="66" r="4"/><circle class="ex-dot" cx="56" cy="66" r="4"/><path class="ex-key" d="M72,55h26m-7,-6l7,6l-7,6"/>`;
      b += `<circle class="ex-ink" cx="100" cy="100" r="6"/><path class="ex-ink" d="M100,106v20M100,126l-7,16M100,126l7,16M91,114h18"/><text class="ex-t" x="114" y="112">you</text><text class="ex-t ex-acc" x="150" y="40">?</text>`;
      return P(200, 150, b);
    }
    const curve = d => { let p = ''; for (let i = 0; i <= 80; i++) { const x = -S + 2 * S * i / 80; p += (i ? 'L' : 'M') + f1(px(x)) + ',' + f1(py(doppler.f(x, d))); } return p; };
    let b = `<path class="ex-soft" d="M${X0},${f1(py(doppler.f0))}H${X1}"/><path class="ex-ink" d="M${X0},${Y0 - 8}V${Y1 + 6}H${X1}"/>`;
    b += `<path class="ex-soft" d="M${px(0)},${Y0 - 6}V${Y1 + 6}"/>`;
    if (v === 'B') b += `<path class="ex-ghost" d="${curve(doppler.dist('A'))}"/>`;
    b += `<path class="ex-key" d="${curve(doppler.dist(v))}"/>`;
    b += `<text class="ex-t ex-acc" x="${X0 + 6}" y="${f1(py(hi) + 17)}">${Math.round(hi)} Hz</text><text class="ex-t ex-acc" x="${X1}" y="${f1(py(lo) - 8)}" text-anchor="end">${Math.round(lo)} Hz</text>`;
    b += `<text class="ex-t ex-soft-t" x="${X1}" y="${f1(py(doppler.f0) - 5)}" text-anchor="end">true note</text>`;
    b += `<text class="ex-t ex-soft-t" x="${X0}" y="143">coming</text><text class="ex-t ex-soft-t" x="${px(0)}" y="143" text-anchor="middle">beside you</text><text class="ex-t ex-soft-t" x="${X1}" y="143" text-anchor="end">going</text>`;
    return P(200, 150, b);
  },
  caption(v) { if (v === 'setup') return ''; const d = doppler.dist(v), [hi, lo] = doppler.ends(); return `${d} m back: ${Math.round(hi)} Hz down to ${Math.round(lo)} Hz. Half of that fall comes within ${Math.round(doppler.slide(d))} m of road`; },
  // a 4-second clip of the pass, pitch computed from the same formula
  listen(v) {
    const n = 96, d = doppler.dist(v), S = doppler.span, freq = new Float32Array(n), gain = new Float32Array(n);
    for (let i = 0; i < n; i++) { const x = -S + 2 * S * i / (n - 1); freq[i] = doppler.f(x, d); gain[i] = 0.012 + 0.075 / Math.sqrt(1 + (x / (d + 25)) ** 2); }
    gain[0] = gain[n - 1] = 0.0001;
    return [{ label: `Play the pass from ${d} m`, freq, gain, dur: 4 }];
  },
};

/* ---- afterimage: a real experiment on the phone itself */
const afterimage = {
  stack: true, stare: 25, rest: 9,
  panel(v) {
    const col = v === 'B' ? 'yellow' : 'green';
    const box = `<div class="ai-box" role="img" aria-label="A ${col} square with a cross at its centre"><span class="ai-sq ai-${col}"></span><span class="ai-plus">+</span></div>`;
    if (v === 'setup') return box;
    return `<div class="ai" data-ai="${col}">${box}<button type="button" class="btn ghost small" data-ai-go>Start: stare at the cross for ${afterimage.stare} seconds</button></div>`;
  },
  caption(v) { return v === 'B' ? 'Yellow leaves a bluish ghost' : v === 'A' ? 'Green leaves a pinkish-magenta ghost' : ''; },
  // start button: colour for `stare` seconds, then plain white for `rest` seconds
  wire(root) {
    root.querySelectorAll('[data-ai]').forEach(box => {
      const btn = box.querySelector('[data-ai-go]'); if (!btn || btn.dataset.on) return; btn.dataset.on = '1';
      const first = btn.textContent; let timer = null;
      btn.addEventListener('click', () => {
        if (timer) return; let left = afterimage.stare; box.classList.remove('gone'); btn.disabled = true;
        const tick = () => {
          if (!box.isConnected) { clearInterval(timer); timer = null; return; }
          if (left > 0) { btn.textContent = `Keep your eyes on the cross: ${left}`; left--; return; }
          if (left === 0) { box.classList.add('gone'); btn.textContent = 'Keep looking at the cross'; }
          if (left <= -afterimage.rest) { clearInterval(timer); timer = null; box.classList.remove('gone'); btn.disabled = false; btn.textContent = first.replace('Start:', 'Again:'); }
          left--;
        };
        tick(); timer = setInterval(tick, 1000);
      });
    });
  },
};

export const EXP = { mirror, bottles, tank, blindspot, hoop, race, lens, boat, doppler, afterimage };
