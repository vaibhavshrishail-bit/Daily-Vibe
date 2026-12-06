import { geoDistance, geoContains } from 'd3-geo';
import { $, $$, el, esc, clamp, KM, fmt, store, BANK, ROUND, MODES, dayKey, dayNo, dayLabel, dailyPlan, findFinal, HINT_COST, cap, pinPct, linePct, estPct, score, band, parseNumber, matches, offText } from './core.js';
import { Globe } from './globe.js';
import { EXP } from './exp.js';
import { quickRound, newQuick, pinOrder, QUICK } from './quick.js';
import { SITE, boardOn, fetchBoard, postScore, newDevice } from './board.js';

const FMT = fmt; // the estimation screens shadow fmt so that years print without a thousands comma

const S = store.data;
const save = () => store.save();
const view = $('#view'), dockEl = $('#dock');
const calm = () => S.calm || matchMedia('(prefers-reduced-motion: reduce)').matches;
let globe = null;
const getRound = id => ROUND[id] || quickRound(id);
S.best ??= { streak: 0 }; S.out ??= []; S.sent ??= {}; S.name ??= ''; S.dev ||= newDevice();
Object.keys(MODES).forEach(m => { S.seen[m] ??= []; });

/* ---------------------------------------------------------------- sound: three soft blips, off with one tap */
let ac;
function tone(freq, dur = 0.12, type = 'sine', gain = 0.05, when = 0, force = false) {
  if (S.mute && !force) return;
  try {
    ac = ac || new (window.AudioContext || window.webkitAudioContext)(); if (ac.state === 'suspended') ac.resume();
    const o = ac.createOscillator(), g = ac.createGain(), t = ac.currentTime + when;
    o.type = type; o.frequency.value = freq; g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(gain, t + 0.012); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g); g.connect(ac.destination); o.start(t); o.stop(t + dur + 0.03);
  } catch (e) { /* no audio here */ }
}
// a computed pitch-and-loudness curve (used by the Doppler round); always user-started, so it plays even when blips are muted
function sweep(freq, gain, dur) {
  try {
    ac = ac || new (window.AudioContext || window.webkitAudioContext)(); if (ac.state === 'suspended') ac.resume();
    const o = ac.createOscillator(), g = ac.createGain(), t = ac.currentTime + 0.03;
    o.type = 'triangle'; o.frequency.setValueCurveAtTime(freq, t, dur); g.gain.setValueCurveAtTime(gain, t, dur);
    o.connect(g); g.connect(ac.destination); o.start(t); o.stop(t + dur + 0.05);
  } catch (e) { /* no audio here */ }
}
const sfx = { pin: () => tone(540, 0.07, 'triangle', 0.04), hint: () => tone(330, 0.1, 'triangle', 0.035), good: () => [523, 659, 784].forEach((f, i) => tone(f, 0.17, 'sine', 0.05, i * 0.085)), mid: () => [440, 523].forEach((f, i) => tone(f, 0.16, 'sine', 0.045, i * 0.09)), miss: () => tone(196, 0.24, 'sine', 0.045) };
const chime = pct => (pct >= 0.85 ? sfx.good : pct >= 0.4 ? sfx.mid : sfx.miss)();

/* ---------------------------------------------------------------- small UI helpers */
function mount(nodes) { if (globe) { globe.destroy(); globe = null; } view.className = ''; view.replaceChildren(...nodes.filter(Boolean)); window.scrollTo(0, 0); }
function dock(...btns) { dockEl.replaceChildren(...btns.filter(Boolean)); }
function button(label, fn, cls = '') { const b = el(`<button type="button" class="btn ${cls}">${label}</button>`); b.addEventListener('click', fn); return b; }
function toast(msg) { $$('.toast').forEach(t => t.remove()); const t = el(`<div class="toast" role="status">${esc(msg)}</div>`); document.body.append(t); setTimeout(() => t.remove(), 1800); }
const P = (cls, html) => el(`<p class="${cls}">${html}</p>`);
const metaRow = (a, b) => el(`<div class="meta"><span>${esc(a)}</span><span>${esc(b)}</span></div>`);
// the longer explanation under every reveal
function deepBlock(r) { return r && r.deep ? [el(`<section class="deep"><h2>The longer story</h2><p>${esc(r.deep)}</p></section>`)] : []; }
function sourcesBlock(r) {
  const list = (r.sources || []).map(s => `<span>${s.u ? `<a href="${esc(s.u)}" target="_blank" rel="noopener">${esc(s.t)}</a>` : esc(s.t)}</span>`).join('');
  return list ? el(`<p class="src" aria-label="Sources">${list}</p>`) : el('<p class="src"><span>Worked out from the numbers shown. No outside facts.</span></p>');
}
function stamp(got, max, small) { return el(`<div class="stamp" aria-label="${got} of ${max} points">${got}<small>of ${max}${small ? '<br>' + esc(small) : ''}</small></div>`); }
function notesList(notes) { return el(`<ol class="notes">${notes.map((n, i) => `<li><span>${i + 1}</span><div>${esc(n)}</div></li>`).join('')}</ol>`); }
function hintsBlock(round, sv, ctx, redraw) {
  const box = el('<div class="hints"></div>');
  for (let i = 0; i < sv.h; i++) box.append(P('hint', `<b>Hint ${i + 1}.</b> ${esc(round.hints[i])}`));
  if (!sv.r && sv.h < round.hints.length) {
    const b = el(`<button type="button" class="chip">Take hint ${sv.h + 1} of ${round.hints.length} <b>−${HINT_COST}</b></button>`);
    b.addEventListener('click', () => { sv.h++; ctx.save(); sfx.hint(); redraw(); });
    const row = el('<div class="hint-row"></div>'); row.append(b); box.append(row);
  }
  return box;
}
function choiceList(choices, sv, onPick, opts = {}) {
  const label = c => typeof c === 'string' ? esc(c) : (c.n ? `<span class="n" lang="und">${esc(c.n)}</span>` : '') + (c.tr ? `<span class="tr">${esc(c.tr)}</span>` : '') + (c.t ? esc(c.t) : '');
  const two = opts.two ?? choices.every(c => typeof c === 'string' ? c.length <= 13 : c.n && !c.t && c.n.length <= 9);
  const box = el(`<div class="opts${two ? ' two' : ''}" role="group"></div>`);
  choices.forEach((c, i) => {
    const b = el(`<button type="button" class="opt" aria-pressed="${sv[opts.key || 'g'] === i}">${label(c)}</button>`);
    if (opts.done !== undefined) { b.disabled = true; b.setAttribute('aria-pressed', 'false'); if (i === opts.correct) b.classList.add('right'); else if (i === opts.done) b.classList.add('wrong'); }
    else b.addEventListener('click', () => { sv[opts.key || 'g'] = i; $$('.opt', box).forEach((o, j) => o.setAttribute('aria-pressed', j === i)); sfx.pin(); onPick(i); });
    box.append(b);
  });
  return box;
}

/* ---------------------------------------------------------------- plates */
const resolveView = (r, v) => v.svg !== undefined ? v.svg : resolveView(r, r.views[v.ext]) + v.add;
function plateSVG(r, which) { const v = which === 'reveal' ? r.reveal : r.views[Math.min(which, r.views.length - 1)]; return `<svg class="plate-svg" viewBox="0 0 ${v.w} ${v.h}" role="img" aria-label="Clue plate">${resolveView(r, v)}<g class="ov"></g></svg>`; }
const G = {
  ll(g, x, y) { const lon = g.lw + x / g.w * (g.le - g.lw); return g.type === 'lin' ? [lon, g.ln - y / g.h * (g.ln - g.ls)] : [lon, (2 * Math.atan(Math.exp((g.y0 - y) / g.k)) - Math.PI / 2) * 180 / Math.PI]; },
  xy(g, lon, lat) { const x = (lon - g.lw) / (g.le - g.lw) * g.w; return g.type === 'lin' ? [x, (g.ln - lat) / (g.ln - g.ls) * g.h] : [x, g.y0 - g.k * Math.log(Math.tan(Math.PI / 4 + lat * Math.PI / 360))]; },
};
const pinMark = ([x, y]) => `<g class="pin" transform="translate(${x.toFixed(1)},${y.toFixed(1)})"><path d="M0,0L-6.5,-17A8.5,8.5 0 1 1 6.5,-17Z"/><circle cy="-22.5" r="2.7"/></g>`;
const tgtMark = ([x, y]) => `<g class="tgt" transform="translate(${x.toFixed(1)},${y.toFixed(1)})"><circle r="9"/><circle r="9"/><path d="M-14,0H-5M5,0H14M0,-14V-5M0,5V14"/></g>`;
// tap to jump, drag from anywhere to nudge: the finger never has to sit on the mark
function livePlate(svg, geo, sv, kind, changed) {
  const ov = $('.ov', svg), W = geo.w, H = geo.h;
  const pos = e => { const r = svg.getBoundingClientRect(); return [(e.clientX - r.left) / r.width * W, (e.clientY - r.top) / r.height * H]; };
  const cur = () => kind === 'parallel' ? [W / 2, G.xy(geo, geo.lw, sv.g)[1]] : G.xy(geo, sv.g[0], sv.g[1]);
  const put = (x, y) => { sv.g = kind === 'parallel' ? +G.ll(geo, 0, clamp(y, 2, H - 2))[1].toFixed(3) : G.ll(geo, clamp(x, 0, W), clamp(y, 0, H)).map(v => +v.toFixed(3)); };
  const paint = () => { if (sv.g == null) { ov.innerHTML = ''; return; } const p = cur(); ov.innerHTML = kind === 'parallel' ? `<g class="pline"><path class="halo" d="M0,${p[1].toFixed(1)}H${W}"/><path d="M0,${p[1].toFixed(1)}H${W}"/><rect x="${W - 30}" y="${(p[1] - 9).toFixed(1)}" width="24" height="18" rx="4"/></g>` : pinMark(p); };
  let st = null;
  svg.addEventListener('touchmove', e => e.preventDefault(), { passive: false });
  svg.addEventListener('pointerdown', e => { try { svg.setPointerCapture(e.pointerId); } catch (x) { /* older Safari */ } const p = pos(e); let fresh = false; if (sv.g == null) { put(p[0], p[1]); fresh = true; sfx.pin(); paint(); changed(); } st = { p, from: cur(), moved: false, fresh }; });
  svg.addEventListener('pointermove', e => { if (!st) return; const p = pos(e), dx = p[0] - st.p[0], dy = p[1] - st.p[1]; if (!st.moved && Math.hypot(dx, dy) < 4) return; st.moved = true; put(st.from[0] + dx, st.from[1] + dy); paint(); });
  svg.addEventListener('pointerup', e => { if (!st) return; if (!st.moved && !st.fresh) { const p = pos(e); put(p[0], p[1]); sfx.pin(); } st = null; paint(); changed(); });
  svg.addEventListener('pointercancel', () => { st = null; });
  paint();
  return { paint, nudge(dy) { if (sv.g == null) put(W / 2, H / 2); else { const p = cur(); put(p[0], p[1] + dy); } paint(); changed(); } };
}

/* ---------------------------------------------------------------- Geography Detective */
function geoUI(r, ctx) {
  const sv = ctx.sv; sv.h ??= 0;
  const A = r.answer, kind = r.kind, geo0 = r.views[0].geo;
  const isImg = r.views[0].svg && r.views[0].svg.includes('<image');
  const credit = () => { const c = (r.sources || []).find(s => /^Image:/.test(s.t)); return c ? P('credit', esc(c.t)) : null; };
  const kmTo = ll => geoDistance(ll, [A.lon, A.lat]) * KM;

  function commit() {
    let pct, detail, km = null;
    if (kind === 'choice') { pct = sv.g === A.correct ? 1 : 0; detail = pct ? 'right' : 'missed'; }
    else if (kind === 'parallel') { const e = Math.abs(sv.g - A.lat); pct = linePct(e, A); detail = e < 0.15 ? 'on the line' : `${e.toFixed(1)}° ${sv.g > A.lat ? 'north' : 'south'}`; }
    else if (A.region) {
      const inside = geoContains({ type: 'Polygon', coordinates: [A.region] }, sv.g);
      km = inside ? 0 : Math.min(...A.region.map(p => geoDistance(p, sv.g) * KM));
      pct = inside ? 1 : km <= 25 ? 0.5 : 0; detail = inside ? 'right lake' : km <= 25 ? 'on the shore' : 'wrong lake';
    } else { km = kmTo(sv.g); pct = pinPct(km, A); detail = offText(km); }
    sv.r = { id: r.id, mode: 'geo', score: score(pct, cap(sv.h)), max: 100, hints: sv.h, detail, pct, km };
    ctx.commit(sv.r); chime(pct); draw();
  }

  function draw() {
    const done = !!sv.r, parts = [metaRow(ctx.left, MODES.geo.name)];
    const plate = el(`<div class="plate">${plateSVG(r, done ? 'reveal' : sv.h)}</div>`);
    const svg = $('svg', plate);
    let ready = () => sv.g != null, lock = button('Lock in guess', commit); let tools = null;

    if (!done) {
      parts.push(plate, isImg ? credit() : null, el(`<h1 class="prompt">${esc(r.prompt)}</h1>`));
      if (kind === 'imgpin' || kind === 'parallel') {
        plate.classList.add('live');
        const lp = livePlate(svg, geo0, sv, kind, () => { lock.disabled = !ready(); ctx.save(); });
        if (kind === 'parallel') { tools = [button('▲', () => lp.nudge(-1), 'ghost nb'), button('▼', () => lp.nudge(1), 'ghost nb')]; tools[0].setAttribute('aria-label', 'Nudge the line up'); tools[1].setAttribute('aria-label', 'Nudge the line down'); }
        parts.push(P('sub', kind === 'parallel' ? 'Tap or drag anywhere on the map to move the line. The arrows nudge it.' : `Tap the ${isImg ? 'image' : 'map'} to drop your pin. Drag from anywhere to nudge it.`));
      } else if (kind === 'globe') {
        const toClue = () => { sv.w = 0; ctx.save(); draw(); };
        if (sv.w) {
          const host = el('<div></div>'), thumb = el(`<button type="button" class="thumb" aria-label="Back to the clue">${plateSVG(r, sv.h)}</button>`);
          thumb.addEventListener('click', toClue);
          lock.disabled = !ready(); mount([host, thumb]); view.classList.add('wide'); dock(button('Clue', toClue, 'ghost nb'), lock);
          globe = new Globe(host, { center: sv.c || startCentre(r), k: sv.k || 1, touched: sv.g != null, calm, onchange: c => { sv.g = c.map(v => +v.toFixed(3)); sv.c = sv.g; sv.k = globe ? +globe.k.toFixed(2) : sv.k || 1; lock.disabled = false; ctx.save(); } });
          return;
        }
        parts.push(P('sub', sv.g != null ? 'Your pin is placed. Open the globe to adjust it, or lock it in.' : 'Study the clue, then open the globe to place your pin.'), hintsBlock(r, sv, ctx, draw));
        lock.disabled = !ready(); mount(parts);
        const openG = button(sv.g != null ? 'Globe' : 'Open the globe', () => { sv.w = 1; ctx.save(); draw(); }, sv.g != null ? 'ghost nb' : '');
        dock(openG, sv.g != null ? lock : null);
        return;
      } else parts.push(choiceList(A.choices, sv, () => { lock.disabled = false; ctx.save(); }));
      parts.push(hintsBlock(r, sv, ctx, draw));
      lock.disabled = !ready();
      mount(parts); dock(...(tools || []), lock);
      return;
    }
    // ---- reveal: guess and answer on the same map, then the details worth noticing
    const res = sv.r, ov = $('.ov', svg);
    let verdict;
    if (kind === 'choice') verdict = (res.pct ? 'Correct: ' : 'It was: ') + A.choices[A.correct];
    else if (kind === 'parallel') verdict = res.detail === 'on the line' ? `Right on ${A.name}.` : `You put ${A.name} ${res.detail} of where it runs.`;
    else if (A.region) verdict = res.pct === 1 ? `Yes: ${A.name}.` : `It was ${A.name}.`;
    else verdict = res.km < 1 ? `${cap1(A.name)}: exactly there.` : `${cap1(A.name)}: you were ${res.detail}.`;
    parts.push(stamp(res.score, cap(res.hints), res.hints ? `${res.hints} hint${res.hints > 1 ? 's' : ''}` : ''), el(`<h1 class="verdict">${esc(verdict)}</h1>`));
    if (kind === 'globe') {
      const host = el('<div></div>'); parts.push(host);
      queueMicrotask(() => { globe = new Globe(host, { center: sv.g, k: sv.k || 1, touched: true, calm, onwide: () => { view.classList.toggle('wide'); requestAnimationFrame(() => globe && globe.size()); } }); globe.showResult(sv.g, [A.lon, A.lat], r.overlay, A.kmax); });
    } else if (kind === 'imgpin') {
      const a = G.xy(geo0, A.lon, A.lat), g = G.xy(geo0, sv.g[0], sv.g[1]);
      ov.innerHTML = `<path class="link" d="M${g[0].toFixed(1)},${g[1].toFixed(1)}L${a[0].toFixed(1)},${a[1].toFixed(1)}"/>${A.region ? '' : tgtMark(a)}${pinMark(g)}`;
    } else if (kind === 'parallel') {
      const y = G.xy(geo0, geo0.lw, sv.g)[1].toFixed(1);
      ov.innerHTML = `<path class="gline halo" d="M0,${y}H${geo0.w}"/><path class="gline" d="M0,${y}H${geo0.w}"/>`;
    }
    parts.push(plate, isImg ? credit() : null);
    if (kind === 'parallel') parts.push(P('fine', 'Dashed line: your guess. Solid line: the answer.'));
    if (kind === 'imgpin' && !A.region) parts.push(P('fine', 'Pin: your guess. Green target: the answer.'));
    if (kind === 'choice') parts.push(choiceList(A.choices, sv, null, { done: sv.g, correct: A.correct }));
    parts.push(notesList(r.reveal.notes), P('explain', esc(r.explain)), ...deepBlock(r));
    if (r.assumptions) parts.push(P('fine', '<b>Assumes:</b> ' + esc(r.assumptions)));
    parts.push(sourcesBlock(r));
    mount(parts); dock(button(ctx.nextLabel, ctx.next));
  }
  draw();
}
const cap1 = s => s.charAt(0).toUpperCase() + s.slice(1);
// start the globe facing a neutral hemisphere, never the answer
function startCentre(r) { const lon = r.answer.lon; return [lon > -30 && lon < 150 ? 60 : -60, 15]; }

/* ---------------------------------------------------------------- Language Detective */
function langUI(r, ctx) {
  const sv = ctx.sv; sv.h ??= 0;
  const evHTML = () => r.ev ? el(`<div class="ev${r.ev.length === 1 ? ' one' : ''}">${r.ev.map(e => `<div><span class="n">${esc(e.n)}</span>${e.tr ? `<span class="tr">${esc(e.tr)}</span>` : ''}${e.en ? `<span class="en">${esc(e.en)}</span>` : ''}</div>`).join('')}</div>`) : null;
  const signHTML = showTr => r.sign ? el(`<figure style="margin:0;display:flex;flex-direction:column;gap:6px"><div class="sign">${r.sign.lines.map(l => `<span class="n${l.rtl ? ' rtl' : ''}">${esc(l.n)}</span>`).join('')}</div><figcaption class="fine">${esc(r.sign.cap)}${showTr && r.sign.lines.some(l => l.tr) ? '. Reads: ' + esc([...new Set(r.sign.lines.map(l => l.tr).filter(Boolean))].join(' / ')) : ''}</figcaption></figure>`) : null;
  function commit() { const ok = sv.g === r.correct; sv.r = { id: r.id, mode: r.mode, score: ok ? cap(sv.h) : 0, max: 100, hints: sv.h, detail: ok ? 'right' : 'missed', pct: ok ? 1 : 0 }; ctx.commit(sv.r); chime(sv.r.pct); draw(); }
  function draw() {
    const parts = [metaRow(ctx.left, MODES[r.mode].name)];
    if (!sv.r) {
      const lock = button('Lock in answer', commit); lock.disabled = sv.g == null;
      parts.push(signHTML(false), evHTML(), el(`<h1 class="prompt">${esc(r.prompt)}</h1>`), choiceList(r.choices, sv, () => { lock.disabled = false; ctx.save(); }), hintsBlock(r, sv, ctx, draw));
      mount(parts); dock(lock); return;
    }
    const c = r.choices[r.correct], name = c.n ? c.n + (c.tr ? ` (${c.tr})` : '') : c.t;
    parts.push(stamp(sv.r.score, cap(sv.r.hints), sv.r.hints ? `${sv.r.hints} hint${sv.r.hints > 1 ? 's' : ''}` : ''), el(`<h1 class="verdict">${sv.r.pct ? 'Correct: ' : 'It was: '}<span style="font-family:var(--scripts)">${esc(name)}</span></h1>`));
    parts.push(signHTML(true), choiceList(r.choices, sv, null, { done: sv.g, correct: r.correct }));
    if (r.parts) parts.push(el(`<div class="card"><h3>Piece by piece</h3><div class="parts">${r.parts.map(p => `<span class="n">${esc(p.n)}</span><span class="tr">${esc(p.tr || '')}</span><span class="en">${esc(p.en || '')}</span>`).join('')}</div></div>`));
    parts.push(P('explain', esc(r.explain)), ...deepBlock(r), sourcesBlock(r));
    mount(parts); dock(button(ctx.nextLabel, ctx.next));
  }
  draw();
}

/* ---------------------------------------------------------------- Close Enough */
function estUI(r, ctx) {
  const fmt = (v, d) => r.year ? String(Math.round(v)) : FMT(v, d);
  const sv = ctx.sv; sv.st ??= 0;
  const ans = r.answer(), inp = r.input, dg = r.digits ?? 0;
  const minus = t => String(t).replace('-', '−'), unit = t => r.unit === '%' ? t + '%' : r.unit ? `${t} ${r.unit}` : t;
  const show = v => inp.type === 'range' ? inp.buckets[v].label : unit(minus(fmt(v, Number.isInteger(v) ? 0 : 1)));
  function finish() {
    const p1 = estPct(r, sv.g1), revised = sv.g2 != null && sv.g2 !== sv.g1, p2 = revised ? 0.8 * estPct(r, sv.g2) : 0, pct = Math.max(p1, p2), used = revised && p2 > p1 ? sv.g2 : sv.g1;
    let detail;
    if (inp.type === 'range') { const bi = inp.buckets.findIndex(b => ans >= b.lo && ans < b.hi), d = Math.abs(used - bi); detail = d === 0 ? 'right range' : d === 1 ? 'one range off' : 'well off'; }
    else if (r.tol.abs) { const e = Math.abs(used - ans); detail = e < 0.5 ? 'dead on' : `${fmt(e, e < 10 ? 1 : 0)} ${r.unit === '%' ? 'points' : r.unit} off`; }
    else { const e = Math.abs(used - ans) / Math.abs(ans) * 100; detail = e < 0.5 ? 'dead on' : `${e < 10 ? e.toFixed(1) : Math.round(e)}% off`; }
    sv.st = 2; sv.r = { id: r.id, mode: r.mode, score: score(pct), max: 100, hints: 0, detail: detail + (revised ? ', revised' : ''), pct };
    ctx.commit(sv.r); chime(pct); draw();
  }
  function control(key, start) {
    // returns {node, value(), ready()}
    if (inp.type === 'range') { const tmp = { g: sv[key] }; const node = choiceList(inp.buckets.map(b => b.label), tmp, i => { sv[key] = i; changed(); }, { two: false }); return { node, ready: () => sv[key] != null }; }
    if (inp.type === 'number') {
      // digits from the number pad, units from the chips; typed units ("3100 m", "13:06") work too
      const uk = key + 'u', units = (inp.units || [inp.unit]).filter(Boolean), uname = u => (inp.unitNames && inp.unitNames[u]) || u;
      const node = el(`<div style="display:flex;flex-direction:column;gap:8px"><div class="entry"><input id="est-${r.id}" inputmode="decimal" autocomplete="off" enterkeyhint="done" aria-label="Your estimate" value="${sv[key + 't'] != null ? esc(sv[key + 't']) : ''}"><div class="units" role="group" aria-label="Unit">${units.map(u => `<button type="button" class="chip" aria-pressed="${(sv[uk] || inp.unit) === u}" data-u="${u}">${esc(uname(u))}</button>`).join('')}</div></div><p class="err" hidden>Enter a number, for example ${fmt(ans * 0.6, dg)} or ${fmt(ans * 1.7, dg)} ${esc(inp.unit)}.</p></div>`);
      const i = $('input', node), err = $('.err', node);
      const read = () => { sv[key + 't'] = i.value; let v = parseNumber(i.value, inp); const u = sv[uk] || inp.unit; if (v != null && u !== inp.unit && /^[\d.,\s-]+$/.test(i.value.trim())) v *= inp.alt[u]; sv[key] = v; err.hidden = v != null || !i.value.trim(); changed(); };
      i.addEventListener('input', read);
      $$('.units button', node).forEach(bt => bt.addEventListener('click', () => { sv[uk] = bt.dataset.u; $$('.units button', node).forEach(o => o.setAttribute('aria-pressed', o === bt)); read(); }));
      return { node, ready: () => sv[key] != null && isFinite(sv[key]) };
    }
    const v0 = sv[key] ?? start ?? null, mid = Math.round(((inp.min + inp.max) / 2) / inp.step) * inp.step;
    const node = el(`<div style="display:flex;flex-direction:column;gap:8px"><div class="readout"><span>${v0 == null ? '?' : fmt(v0, inp.step < 1 ? 1 : 0)}</span><small>${esc(r.unit)}</small></div><div class="slide"><button type="button" aria-label="Lower">−</button><input type="range" id="est-${r.id}" min="${inp.min}" max="${inp.max}" step="${inp.step}" value="${v0 ?? mid}" aria-label="Your estimate in ${esc(r.unit)}"><button type="button" aria-label="Higher">+</button></div></div>`);
    const range = $('input', node), out = $('.readout span', node), [dn, up] = $$('button', node);
    const set = v => { v = clamp(Math.round(v / inp.step) * inp.step, inp.min, inp.max); v = +v.toFixed(2); range.value = v; sv[key] = v; out.textContent = fmt(v, inp.step < 1 ? 1 : 0); changed(); };
    range.addEventListener('input', () => set(+range.value)); dn.addEventListener('click', () => set((sv[key] ?? mid) - inp.step)); up.addEventListener('click', () => set((sv[key] ?? mid) + inp.step));
    return { node, ready: () => sv[key] != null };
  }
  let changed = () => {};
  function draw() {
    const parts = [metaRow(ctx.left, MODES[r.mode].name)];
    const given = el(`<dl class="given">${r.given.map(([k, v]) => `<dt>${esc(k)}</dt><dd>${esc(v)}</dd>`).join('')}</dl>`);
    if (sv.st === 0) {
      const c = control('g1'), lock = button('Lock in estimate', () => { if (r.bench) { sv.st = 1; sv.g2 = null; sv.g2t = null; ctx.save(); sfx.pin(); draw(); } else finish(); });
      changed = () => { lock.disabled = !c.ready(); ctx.save(); }; lock.disabled = !c.ready();
      parts.push(given, el(`<h1 class="prompt">${esc(r.prompt)}</h1>`), c.node, P('sub', inp.type === 'number' ? (inp.unit ? 'Type a number and pick the unit you are thinking in.' : 'Type a number. Close counts.') : inp.type === 'range' ? 'Pick the range you think it falls in.' : 'Close counts. The nearer you land, the more you score.'));
      mount(parts); dock(lock); return;
    }
    if (sv.st === 1) {
      const c = control('g2', inp.type === 'slider' ? sv.g1 : undefined);
      const keep = button(`Keep ${esc(show(sv.g1))}`, () => { sv.g2 = null; finish(); }, 'ghost'), rev = button('Lock in revised', finish);
      changed = () => { rev.disabled = !(c.ready() && sv.g2 !== sv.g1); ctx.save(); }; rev.disabled = !(c.ready() && sv.g2 != null && sv.g2 !== sv.g1);
      parts.push(given, el(`<h1 class="prompt">${esc(r.prompt)}</h1>`), P('hint', `<b>Second look.</b> ${esc(r.bench())}`), P('sub', `Your first estimate: <b>${esc(show(sv.g1))}</b>. You may revise once. A revised estimate scores at 80%, and the better of your two results counts.`), c.node);
      mount(parts); dock(keep, rev); return;
    }
    const exact = inp.type === 'range' ? `${fmt(ans, 0)}%` : unit(minus(fmt(ans, dg)));
    parts.push(stamp(sv.r.score, 100, sv.r.detail), el(`<h1 class="verdict">The answer: ${esc(exact)}</h1>`));
    if (inp.type !== 'range') parts.push(numberLine(r, ans, sv));
    else parts.push(choiceList(inp.buckets.map(b => b.label), { g: null }, null, { two: false, done: sv.g2 != null && sv.g2 !== sv.g1 ? sv.g2 : sv.g1, correct: inp.buckets.findIndex(b => ans >= b.lo && ans < b.hi) }));
    parts.push(el(`<div class="card"><h3>The quick route</h3><p class="explain">${esc(r.mental)}</p></div>`), given, ...deepBlock(r));
    if (r.assumptions) parts.push(P('fine', '<b>Assumes:</b> ' + esc(r.assumptions)));
    parts.push(sourcesBlock(r));
    mount(parts); dock(button(ctx.nextLabel, ctx.next));
  }
  draw();
}
// guess and answer on one scale, with the full-credit band shaded
function numberLine(r, ans, sv) {
  const fmt = (v, d) => r.year ? String(Math.round(v)) : FMT(v, d);
  const inp = r.input, gs = [sv.g1, sv.g2].filter(v => v != null), lo = inp.type === 'slider' ? inp.min : Math.min(0, ...gs), hi = inp.type === 'slider' ? inp.max : Math.max(ans * 2, ...gs.map(g => g * 1.1));
  const X = v => 14 + clamp((v - lo) / (hi - lo), 0, 1) * 332, [full] = r.tol.rel ? [r.tol.rel[0] * Math.abs(ans)] : [r.tol.abs[0]];
  const revised = sv.g2 != null && sv.g2 !== sv.g1, dg = r.digits ?? 0;
  let s = `<rect class="band" x="${X(ans - full).toFixed(1)}" y="20" width="${(X(ans + full) - X(ans - full)).toFixed(1)}" height="20"/><path class="ax" d="M14,30H346M14,24V36M346,24V36"/><path class="a" d="M${X(ans).toFixed(1)},16V44"/>`;
  s += `<text x="${X(ans).toFixed(1)}" y="11" text-anchor="${X(ans) > 300 ? 'end' : X(ans) < 60 ? 'start' : 'middle'}">answer ${fmt(ans, dg).replace('-', '−')}</text>`;
  if (revised) s += `<circle class="g2" cx="${X(sv.g1).toFixed(1)}" cy="30" r="6"/>`;
  const g = revised ? sv.g2 : sv.g1; s += `<circle class="g" cx="${X(g).toFixed(1)}" cy="30" r="7"/><text x="${X(g).toFixed(1)}" y="58" text-anchor="${X(g) > 300 ? 'end' : X(g) < 60 ? 'start' : 'middle'}">you ${fmt(g, Number.isInteger(g) ? 0 : 1).replace('-', '−')}</text>`;
  return el(`<svg class="line" viewBox="0 0 360 64" role="img" aria-label="Your estimate against the answer">${s}</svg>`);
}

/* ---------------------------------------------------------------- Call the Experiment */
function expUI(r, ctx) {
  const sv = ctx.sv; sv.st ??= 0; const X = EXP[r.id];
  const fig = (v, label) => `<figure><div class="stage">${X.panel(v)}</div><figcaption>${label ? `<b>${esc(label)}</b> ` : ''}${esc(X.caption(v) || '')}</figcaption></figure>`;
  const play = () => { if (X.animate) $$('svg[data-race]', view).forEach(s => X.animate(s, calm())); };
  const tones = v => { if (!X.listen) return null; const L = X.listen(v), box = el(`<div class="tones">${L.map(l => `<button type="button" class="btn ghost small">${esc(l.label)}</button>`).join('')}</div>`); $$('button', box).forEach((b, i) => b.addEventListener('click', () => { const l = L[i]; if (l.tone) tone(l.tone, 0.7, 'sine', 0.09, 0, true); else sweep(l.freq, l.gain, l.dur); })); return box; };
  const wire = () => { if (X.wire) X.wire(view); };
  function draw() {
    const parts = [metaRow(ctx.left, MODES.exp.name + ': ' + r.subject)];
    const st = sv.st;
    if (st === 0) {
      const lock = button('Lock in prediction', () => { sv.st = 1; ctx.save(); (sv.a1 === r.q1.correct ? sfx.good : sfx.miss)(); draw(); }); lock.disabled = sv.a1 == null;
      parts.push(el(`<div class="stage">${X.panel('setup')}</div>`), P('explain', esc(r.setup)), el(`<h1 class="prompt">${esc(r.q1.prompt)}</h1>`), choiceList(r.q1.choices, sv, () => { lock.disabled = false; ctx.save(); }, { key: 'a1', two: false }));
      mount(parts); dock(lock); return;
    }
    const ok1 = sv.a1 === r.q1.correct;
    if (st === 1) {
      const lock = button('Lock in prediction', () => { const ok2 = sv.a2 === r.q2.correct, sc = (ok1 ? 50 : 0) + (ok2 ? 50 : 0); sv.st = 2; sv.r = { id: r.id, mode: 'exp', score: sc, max: 100, hints: 0, detail: `${(ok1 ? 1 : 0) + (ok2 ? 1 : 0)} of 2`, pct: sc / 100 }; ctx.commit(sv.r); chime(sc / 100); draw(); }); lock.disabled = sv.a2 == null;
      parts.push(el(`<h1 class="verdict">${ok1 ? 'Called it.' : 'Not this time.'} ${esc(r.q1.choices[r.q1.correct])}.</h1>`), el(`<div class="pair stack">${fig('A')}</div>`), tones('A'), X.animate ? replay() : null, P('explain', esc(r.r1)));
      parts.push(el(`<p class="vary">${esc(r.vary)}</p>`), el(`<h1 class="prompt">${esc(r.q2.prompt)}</h1>`), choiceList(r.q2.choices, sv, () => { lock.disabled = false; ctx.save(); }, { key: 'a2', two: false }));
      mount(parts); dock(lock); queueMicrotask(play); wire(); return;
    }
    const ok2 = sv.a2 === r.q2.correct;
    parts.push(stamp(sv.r.score, 100, sv.r.detail + ' called'), el(`<h1 class="verdict">${ok2 ? 'Called it.' : 'Not this time.'} ${esc(r.q2.choices[r.q2.correct])}.</h1>`));
    parts.push(el(`<div class="pair${X.stack ? ' stack' : ''}">${fig('A', 'Before.')}${fig('B', 'After the change.')}</div>`), X.animate ? replay() : null);
    if (X.listen) { const lb = X.listenLabels || ['Before:', 'After the change:']; parts.push(P('fine', lb[0]), tones('A'), P('fine', lb[1]), tones('B')); }
    parts.push(P('explain', esc(r.r2)), el(`<ol class="notes"><li><span>→</span><div>${esc(r.friend)}</div></li></ol>`), ...deepBlock(r), P('fine', '<b>Assumes:</b> ' + esc(r.assumptions)), sourcesBlock(r));
    mount(parts); dock(button(ctx.nextLabel, ctx.next)); queueMicrotask(play); wire();
  }
  const replay = () => { const b = el('<button type="button" class="btn ghost small" style="align-self:flex-start">Run it again</button>'); b.addEventListener('click', play); return b; };
  draw();
}

/* ---------------------------------------------------------------- quick pin (endless run only): a named city, straight onto the globe */
function pinUI(r, ctx) {
  const sv = ctx.sv; sv.h ??= 0; const A = r.answer;
  const widen = () => { view.classList.toggle('wide'); requestAnimationFrame(() => globe && globe.size()); };
  function commit() {
    const km = geoDistance(sv.g, [A.lon, A.lat]) * KM, pct = pinPct(km, A);
    sv.r = { id: r.id, mode: 'pin', score: score(pct, cap(sv.h)), max: 100, hints: sv.h, detail: offText(km), pct, km };
    ctx.commit(sv.r); chime(pct); draw();
  }
  function draw() {
    const parts = [metaRow(ctx.left, 'Quick pin')], host = el('<div></div>');
    if (!sv.r) {
      const lock = button('Lock in guess', commit); lock.disabled = sv.g == null;
      parts.push(el(`<h1 class="prompt">${esc(r.prompt)}</h1>`), host, hintsBlock(r, sv, ctx, draw));
      mount(parts); dock(lock);
      globe = new Globe(host, { center: sv.c || startCentre(r), k: sv.k || 1, touched: sv.g != null, calm, onwide: widen, onchange: c => { sv.g = c.map(v => +v.toFixed(3)); sv.c = sv.g; sv.k = globe ? +globe.k.toFixed(2) : sv.k || 1; lock.disabled = false; ctx.save(); } });
      return;
    }
    const res = sv.r;
    parts.push(stamp(res.score, cap(res.hints), res.hints ? `${res.hints} hint${res.hints > 1 ? 's' : ''}` : ''), el(`<h1 class="verdict">${esc(res.km < 1 ? `${r.name}: exactly there.` : `${r.name}: you were ${res.detail}.`)}</h1>`), host,
      P('explain', esc(r.note)), P('fine', 'A quick round. The position comes from a map dataset, so there is no written clue to study.'), sourcesBlock(r));
    mount(parts); dock(button(ctx.nextLabel, ctx.next));
    queueMicrotask(() => { globe = new Globe(host, { center: sv.g, k: sv.k || 1, touched: true, calm, onwide: widen }); globe.showResult(sv.g, [A.lon, A.lat], null, A.kmax); });
  }
  draw();
}

/* ---------------------------------------------------------------- the endless run
   Two written rounds, then one quick round, for as long as you like. Written rounds you have not seen come first,
   and none returns until the whole bank has been dealt. Nothing is lost by stopping: the run waits where you left it. */
const SOLID = 60; // a round at or above this keeps the streak going
const heldToday = () => { const D = S.daily[today()]; return D && !D.done ? D.rounds : []; };
function runDeck() {
  const mix = a => a.map(r => [Math.random(), r]).sort((x, y) => x[0] - y[0]).map(x => x[1]);
  // spread the four games out: no two rounds of one game in a row where that can be avoided
  const spread = list => { const out = [], pool = list.slice(); while (pool.length) { let i = pool.findIndex(r => !out.length || r.mode !== out[out.length - 1].mode); if (i < 0) i = 0; out.push(pool.splice(i, 1)[0]); } return out; };
  const all = Object.values(ROUND), isNew = r => !S.seen[r.mode].includes(r.id);
  return [...spread(mix(all.filter(isNew))), ...spread(mix(all.filter(r => !isNew(r))))].map(r => r.id);
}
function runDeal() {
  const R = S.run; let id;
  if (R.d % 3 === 2) {
    if (R.q % 2 === 0 && QUICK.cities) { if (!R.pins || !R.pins.length) R.pins = pinOrder(); id = 'q:pin:' + R.pins.pop(); }
    else { id = newQuick(R.recent); R.recent = [...R.recent, id].slice(-12); }
    R.q++;
  }
  else {
    R.deck = R.deck.filter(x => ROUND[x]);
    if (!R.deck.length) { R.deck = runDeck(); R.laps++; }
    const held = heldToday(); let i = R.deck.findIndex(x => !held.includes(x)); if (i < 0) i = 0; // today's unfinished daily rounds wait their turn
    id = R.deck.splice(i, 1)[0]; const r = ROUND[id]; if (!S.seen[r.mode].includes(id)) S.seen[r.mode].push(id);
  }
  R.d++; R.cur = { id, no: R.n + 1, sv: {} }; save();
}
function runUI() {
  if (!S.run) S.run = { n: 0, d: 0, pts: 0, streak: 0, q: 0, laps: 0, deck: runDeck(), recent: [], cur: null };
  const R = S.run;
  if (!R.cur || !getRound(R.cur.id)) runDeal();
  const r = getRound(R.cur.id);
  play(r, { sv: R.cur.sv, left: `Endless run, round ${R.cur.no}`, save, nextLabel: 'Next round',
    commit: res => {
      R.n++; R.pts += res.score;
      if (res.score >= SOLID) { R.streak++; if (R.streak > S.best.streak) S.best.streak = R.streak; if (!R.day || R.day.k !== today()) R.day = { k: today(), best: 0 }; if (R.streak > R.day.best) { R.day.best = R.streak; queueScore('endless', today(), R.streak); } if (R.streak >= 3) toast(`Streak: ${R.streak} solid rounds`); }
      else { if (R.streak >= 3) toast(`Streak ends at ${R.streak}`); R.streak = 0; }
      save(); header();
    },
    next: () => { R.cur = null; save(); render(); } });
}
function runCard() {
  const R = S.run, going = R && R.n > 0;
  const card = el(`<div class="today run"><p class="n">Endless run</p><p>${going ? `${fmt(R.n)} round${R.n === 1 ? '' : 's'} so far, averaging ${fmt(R.pts / R.n)} points. Streak ${R.streak}, best ${S.best.streak}.` : 'Every game, mixed, for as long as you like. Stop whenever: the run waits for you.'}</p></div>`);
  card.append(button(going ? 'Keep going' : 'Start the endless run', () => go('run')));
  return card;
}

/* ---------------------------------------------------------------- tabs and the leaderboard */
function tabs(active) {
  const bar = el('<nav class="tabs" aria-label="Sections"></nav>');
  [['daily', 'Today'], ['home', 'Games'], ['board', 'Leaderboard']].forEach(([v, label]) => { const b = el(`<button type="button"${v === active ? ' aria-current="page"' : ''}>${label}</button>`); b.addEventListener('click', () => go(v)); bar.append(b); });
  return bar;
}
// scores wait in a small outbox until they reach the database, so a dead connection loses nothing
function queueScore(mode, day, score) {
  if (!S.name) return;
  S.out = S.out.filter(e => !(e.mode === mode && e.day === day)); S.out.push({ mode, day, score }); save(); flushScores();
}
let flushing = false;
async function flushScores() {
  if (flushing || !boardOn() || !S.name || !S.out.length) return; flushing = true;
  for (const e of S.out.slice()) {
    try { await postScore({ ...e, name: S.name, device: S.dev }); S.sent[e.day + '|' + e.mode] = e.score; S.out = S.out.filter(x => !(x.mode === e.mode && x.day === e.day && x.score === e.score)); save(); }
    catch (x) { break; } // try again on the next visit
  }
  flushing = false;
}
// everything from today that is worth posting, for a player who has just picked a name
function queueToday() {
  const D = S.daily[today()]; if (D && D.done) queueScore('daily', today(), D.total);
  if (S.run && S.run.day && S.run.day.k === today() && S.run.day.best > 0) queueScore('endless', today(), S.run.day.best);
}
const BV = { mode: 'daily', back: 0 }; // which board is showing, and how many days back
function boardUI() {
  const d = new Date(); d.setDate(d.getDate() - BV.back); const day = dayKey(d), n = dayNo(d), isToday = BV.back === 0;
  const parts = [tabs('board'), el('<h1 class="h1">Leaderboard</h1>')];
  const seg = el('<div class="seg" role="group" aria-label="Which board"></div>');
  [['daily', 'Daily run'], ['endless', 'Endless streak']].forEach(([m, label]) => { const b = el(`<button type="button" aria-pressed="${BV.mode === m}">${label}</button>`); b.addEventListener('click', () => { BV.mode = m; render(); }); seg.append(b); });
  const step = el(`<div class="step"><button type="button" class="icon" aria-label="Previous day"${n <= 1 ? ' disabled' : ''}>‹</button><span>${isToday ? 'Today' : dayLabel(d)}, Daily № ${n}</span><button type="button" class="icon" aria-label="Next day"${isToday ? ' disabled' : ''}>›</button></div>`);
  const [prev, next] = $$('button', step); prev.addEventListener('click', () => { BV.back++; render(); }); next.addEventListener('click', () => { BV.back = Math.max(0, BV.back - 1); render(); });
  parts.push(seg, step, P('sub', BV.mode === 'daily' ? 'Everyone plays the same five rounds and final clue. Your score posts once, when you finish.' : 'The longest run of solid rounds (60 points or more) in the endless run that day.'));

  // your own line, from this device
  const D = S.daily[day], mine = BV.mode === 'daily' ? (D && D.done ? D.total : null) : (S.run && S.run.day && S.run.day.k === day ? S.run.day.best : null);
  const list = el('<div class="board" aria-live="polite"></div>'); parts.push(list);
  const rows = data => `<ol class="rows">${data.map((e, i) => `<li${S.name && e.name === S.name && e.score === mine ? ' class="me"' : ''}><span class="k">${i + 1}</span><span>${esc(e.name)}</span><span class="v">${fmt(e.score)}</span></li>`).join('')}</ol>`;
  const own = () => mine == null ? '' : `<p class="fine">Your ${BV.mode === 'daily' ? 'score' : 'best streak'} on this device: <b>${fmt(mine)}</b>.</p>`;
  if (!boardOn()) list.innerHTML = `<p class="explain">The shared leaderboard is not connected in this copy of the game.${SITE ? ` It lives on the website: <a href="${esc(SITE)}" target="_blank" rel="noopener">${esc(SITE.replace(/^https?:\/\//, ''))}</a>` : ''}</p>${own()}`;
  else {
    list.innerHTML = '<p class="sub">Fetching scores…</p>';
    const want = BV.mode + day;
    flushScores().then(() => fetchBoard(day, BV.mode)).then(data => {
      if (S.view !== 'board' || want !== BV.mode + dayKey(d) || !list.isConnected) return;
      list.innerHTML = data.length ? rows(data) + own() : `<p class="explain">No scores for this day yet.${isToday ? (BV.mode === 'daily' ? ' Finish today’s run to post the first.' : ' Put solid rounds together in the endless run to post the first.') : ''}</p>${own()}`;
    }).catch(() => { if (S.view !== 'board' || !list.isConnected) return; list.innerHTML = '<p class="explain">Could not reach the leaderboard. Check your connection and try again.</p>' + own(); const again = button('Try again', () => render(), 'ghost small'); again.style.alignSelf = 'flex-start'; list.append(again); });
  }

  // who you are on the board
  const box = el(`<div class="card namebox"><h3>${S.name ? 'Playing as' : 'Join the leaderboard'}</h3><div class="entry"><input type="text" maxlength="20" autocomplete="nickname" autocapitalize="words" spellcheck="false" aria-label="Name shown on the leaderboard" placeholder="Your name" value="${esc(S.name)}"></div></div>`);
  const input = $('input', box), saveName = button(S.name ? 'Change name' : 'Join', () => {
    const v = input.value.replace(/\s+/g, ' ').trim().slice(0, 20); if (!v) { toast('Type a name first'); input.focus(); return; }
    S.name = v; save(); queueToday(); toast(boardOn() ? 'You are on the board' : 'Name saved'); render();
  }, 'small');
  box.append(saveName, P('fine', 'Your name and scores are public to anyone who opens the leaderboard. No account, no email. Scores are sent from your device, so play fair.'));
  parts.push(box);
  mount(parts); dock();
}

/* ---------------------------------------------------------------- sessions */
const UI = { geo: geoUI, lang: langUI, est: estUI, exp: expUI };
// the newer categories reuse two of these screens: each of their rounds names its engine
const play = (r, ctx) => (r.mode === 'pin' ? pinUI : UI[r.engine || r.mode])(r, ctx);
const today = () => dayKey();
function daily() {
  const k = today();
  if (!S.daily[k]) { const n = dayNo(), plan = dailyPlan(n); S.daily[k] = { n, rounds: plan.rounds, fid: plan.final.id, themed: plan.themed, idx: 0, cur: {}, results: [], done: false }; const keys = Object.keys(S.daily).sort(); while (keys.length > 60) delete S.daily[keys.shift()]; save(); }
  return S.daily[k];
}
const sum = D => D.results.reduce((a, r) => a + r.score, 0);
function header() {
  const D = S.daily[today()], inDaily = S.view === 'daily' && D;
  const trail = $('#trail'), pts = $('#pts');
  trail.hidden = !inDaily;
  if (inDaily) {
    trail.innerHTML = [0, 1, 2, 3, 4].map(i => `<i class="pip${D.results[i] ? ' s' + band(D.results[i].score) : ''}${i === D.idx && !D.done ? ' now' : ''}"></i>`).join('') + `<i class="pip fin${D.fin ? (D.fin.ok ? ' s2' : ' s0') : ''}${D.idx === 5 && !D.done ? ' now' : ''}"></i>`;
    trail.setAttribute('aria-label', `Round ${Math.min(D.idx + 1, 6)} of 6`);
    pts.innerHTML = `${fmt(D.done ? D.total : sum(D))}<small>pts</small>`;
  } else if (S.view === 'run' && S.run) pts.innerHTML = `${S.run.streak}<small>streak</small>`;
  else pts.textContent = '';
  $('#menu').setAttribute('aria-label', S.view === 'home' ? 'Back to today’s run' : 'Map room: all games and settings');
  const snd = $('#snd'); snd.setAttribute('aria-pressed', String(S.mute)); snd.setAttribute('aria-label', S.mute ? 'Sound is off. Turn sound on' : 'Sound is on. Turn sound off');
  snd.innerHTML = `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 9.5h3.5L12 5.5v13l-4.5-4H4z"/>${S.mute ? '<path d="M16 9.5l5 5M21 9.5l-5 5"/>' : '<path d="M15.5 9a4.2 4.2 0 0 1 0 6M18 6.5a7.8 7.8 0 0 1 0 11"/>'}</svg>`;
  document.documentElement.classList.toggle('calm', !!S.calm);
}
function go(v) { S.view = v; save(); render(); }
function render() {
  if (S.day !== today()) { S.day = today(); S.view = 'daily'; save(); }
  const v = S.view || 'daily';
  if (v === 'home') homeUI(); else if (v === 'board') boardUI(); else if (v === 'run') runUI(); else if (v.startsWith('free:')) freeUI(v.slice(5)); else { S.view = 'daily'; dailyUI(); }
  header();
}
function dailyUI() {
  const D = daily();
  if (D.done) return summaryUI(D);
  if (D.idx >= 5) return finalUI(D);
  const r = ROUND[D.rounds[D.idx]];
  play(r, { sv: D.cur, left: `Daily № ${D.n}, round ${D.idx + 1} of 5`, save, nextLabel: D.idx === 4 ? 'On to the final clue' : 'Next round',
    commit: res => { D.results[D.idx] = res; save(); header(); },
    next: () => { D.idx++; D.cur = {}; save(); render(); } });
}
function freeUI(mode) {
  const pool = BANK[mode].map(r => r.id), D = S.daily[today()], held = D && !D.done ? D.rounds : [];
  if (!S.free || S.free.mode !== mode || !ROUND[S.free.id]) {
    let left = pool.filter(id => !S.seen[mode].includes(id) && !held.includes(id));
    if (!left.length) { S.seen[mode] = []; left = pool.filter(id => !held.includes(id)); if (!left.length) left = pool; }
    const id = left[Math.floor(Math.random() * left.length)];
    S.free = { mode, id, sv: {} }; S.seen[mode].push(id); save();
  }
  const r = ROUND[S.free.id], seen = S.seen[mode].length;
  play(r, { sv: S.free.sv, left: `Free play, ${Math.min(seen, pool.length)} of ${pool.length}`, save, nextLabel: 'Next clue', commit: () => save(), next: () => { S.free = null; save(); render(); } });
}

/* ---------------------------------------------------------------- final clue with a wager */
function finalUI(D) {
  const F = findFinal(D.fid), bank = sum(D); D.fs ??= 'wager'; D.wager ??= Math.round(bank / 2 / 5) * 5;
  const parts = [metaRow(`Daily № ${D.n}, final clue`, 'Wager and answer')];
  if (D.fs === 'wager') {
    parts.push(P('sub', 'The category is'), el(`<h1 class="cat">${esc(F.category)}</h1>`), P('explain', `You have <b>${fmt(bank)}</b> points. Wager any part of them. A right answer adds your wager; a wrong one takes it away.`));
    const box = el(`<div style="display:flex;flex-direction:column;gap:10px"><div class="readout"><span>${D.wager}</span><small>points wagered</small></div><div class="slide"><button type="button" aria-label="Wager less">−</button><input type="range" id="wager" min="0" max="${bank}" step="5" value="${D.wager}" aria-label="Your wager"><button type="button" aria-label="Wager more">+</button></div><div class="wchips">${[['None', 0], ['Quarter', 0.25], ['Half', 0.5], ['All of it', 1]].map(([n, f]) => `<button type="button" class="btn ghost small" data-f="${f}">${n}</button>`).join('')}</div></div>`);
    const range = $('input', box), out = $('.readout span', box), set = v => { D.wager = clamp(Math.round(v / 5) * 5, 0, bank); if (v >= bank) D.wager = bank; range.value = D.wager; out.textContent = D.wager; save(); };
    range.addEventListener('input', () => set(+range.value)); const [dn, up] = $$('.slide button', box); dn.addEventListener('click', () => set(D.wager - 5)); up.addEventListener('click', () => set(D.wager + 5));
    $$('.wchips button', box).forEach(b => b.addEventListener('click', () => set(bank * +b.dataset.f)));
    if (bank > 0) parts.push(box); else { D.wager = 0; parts.push(P('sub', 'Nothing to wager today, so this one is for pride.')); }
    mount(parts); dock(button('Lock wager and see the clue', () => { D.fs = 'clue'; save(); sfx.pin(); render(); }));
  } else if (D.fs === 'clue') {
    parts.push(P('sub', `${esc(F.category)}. You wagered <b>${fmt(D.wager)}</b>.`), el(`<p class="clue">${esc(F.clue)}</p>`));
    const box = el(`<div class="entry"><input id="final-answer" type="text" autocomplete="off" autocapitalize="off" spellcheck="false" enterkeyhint="done" aria-label="Your answer" placeholder="Your answer" value="${esc(D.ft || '')}"></div>`), i = $('input', box);
    const submit = () => { const t = i.value.trim(); if (!t) return; const ok = matches(t, F.accept); D.fin = { text: t, ok }; D.fs = 'done'; D.total = Math.max(0, bank + (ok ? D.wager : -D.wager)); save(); (ok ? sfx.good : sfx.miss)(); render(); };
    const lock = button('Submit answer', submit); lock.disabled = !i.value.trim();
    i.addEventListener('input', () => { D.ft = i.value; lock.disabled = !i.value.trim(); save(); }); i.addEventListener('keydown', e => { if (e.key === 'Enter') submit(); });
    parts.push(box, P('fine', 'Spelling is judged kindly. No need to phrase it as a question.'));
    mount(parts); dock(lock);
  } else {
    const ok = D.fin.ok;
    parts.push(el(`<div class="stamp">${ok ? '+' : '−'}${fmt(D.wager)}<small>${ok ? 'wager won' : 'wager lost'}</small></div>`), el(`<h1 class="verdict">${ok ? 'Correct: ' : 'It was: '}${esc(F.answer)}</h1>`), P('sub', `You wrote: <b>${esc(D.fin.text)}</b>${D.fin.appeal ? ' (counted on appeal)' : ''}`), el(`<p class="clue">${esc(F.clue)}</p>`), P('explain', esc(F.explain)), ...deepBlock(F), sourcesBlock(F));
    if (!ok) { const a = button('My answer was right: count it', () => { D.fin.ok = true; D.fin.appeal = true; D.total = bank + D.wager; save(); render(); }, 'ghost small'); a.style.alignSelf = 'flex-start'; parts.push(a, P('fine', 'For a spelling the checker missed. An appeal is marked in your shared result.')); }
    mount(parts); dock(button('See today’s result', () => { D.done = true; delete D.cur; save(); queueScore('daily', today(), D.total); render(); }));
  }
}

/* ---------------------------------------------------------------- result and share text (no answers in it) */
const SQ = ['□', '◧', '■'];
function shareText(D) {
  const lines = D.results.map((r, i) => { const bits = [r.detail]; if (r.hints) bits.push(`${r.hints} hint${r.hints > 1 ? 's' : ''}`); return `${i + 1} ${MODES[r.mode].short} ${r.score}: ${bits.join(', ')}`; });
  const d = new Date(), [y, m, dd] = Object.keys(S.daily).find(k => S.daily[k] === D).split('-').map(Number); d.setFullYear(y, m - 1, dd);
  return [`Daily Vibe № ${D.n} (${dayLabel(d)})`, `${D.results.map(r => SQ[band(r.score)]).join(' ')} ${D.fin.ok ? '◆' : '◇'}  ${fmt(D.total)} pts`, ...lines, `Final: wagered ${fmt(D.wager)} of ${fmt(sum(D))}, ${D.fin.ok ? 'right' : 'wrong'}${D.fin.appeal ? ' (on appeal)' : ''}`, ...(SITE ? [SITE] : [])].join('\n');
}
function modeList() {
  const icons = { geo: '<path d="M17 4c-5 0-9 4-9 9 0 7 9 17 9 17s9-10 9-17c0-5-4-9-9-9z"/><circle cx="17" cy="13" r="3"/>', lang: '<path d="M5 7h24v16H17l-6 6v-6H5z"/><path d="M11 13h12M11 18h7"/>', est: '<path d="M5 13c4-5 8 4 12 0s8-5 12 0M5 22c4-5 8 4 12 0s8-5 12 0"/>', exp: '<path d="M13 4h8M14.5 4v9L6 27c-1 2 0 3 2 3h18c2 0 3-1 2-3l-8.5-14V4"/><path d="M10 21h14"/>' };
  Object.assign(icons, { hist: '<circle cx="17" cy="17" r="11"/><path d="M17 10v7l5 3"/>', sky: '<circle cx="15" cy="18" r="8"/><path d="M4 24c8 2 20-6 26-14"/><circle cx="27" cy="8" r="2"/>', life: '<path d="M17 29s-11-7-11-15a6 6 0 0 1 11-3 6 6 0 0 1 11 3c0 8-11 15-11 15z"/><path d="M8 17h5l2-4 3 8 2-4h6"/>', arts: '<path d="M12 25V8l14-3v17"/><circle cx="9" cy="25" r="3.5"/><circle cx="23" cy="22" r="3.5"/>' });
  const D = S.daily[today()], held = D && !D.done ? D.rounds : [];
  const box = el('<div class="modes"></div>');
  Object.keys(MODES).forEach(m => {
    const n = BANK[m].length, left = BANK[m].filter(r => !S.seen[m].includes(r.id) && !held.includes(r.id)).length;
    const b = el(`<button type="button" class="mode"><svg viewBox="0 0 34 34" aria-hidden="true">${icons[m]}</svg><div><b>${MODES[m].name}</b><span>${MODES[m].blurb}</span></div><em>${left || n} new</em></button>`);
    b.addEventListener('click', () => { if (S.free && S.free.mode !== m) S.free = null; go('free:' + m); }); box.append(b);
  });
  return box;
}
function summaryUI(D) {
  const parts = [tabs('daily'), metaRow(`Daily № ${D.n}`, dayLabel()), el(`<div class="total">${fmt(D.total)}<small>of a possible 1,000</small></div>`)];
  if (D.themed) parts.push(P('sub', 'Today’s five rounds shared a thread, named in the final clue.'));
  parts.push(el(`<ol class="rows">${D.results.map((r, i) => `<li><span class="k">${i + 1}</span><span>${MODES[r.mode].name}<br><span class="d">${esc(ROUND[r.id] ? ROUND[r.id].title : '')}: ${esc(r.detail)}${r.hints ? `, ${r.hints} hint${r.hints > 1 ? 's' : ''}` : ''}</span></span><span class="v">${r.score}</span></li>`).join('')}<li><span class="k">F</span><span>Final clue<br><span class="d">wagered ${fmt(D.wager)}, ${D.fin.ok ? 'right' : 'wrong'}</span></span><span class="v">${D.fin.ok ? '+' : '−'}${fmt(D.wager)}</span></li></ol>`));
  const ta = el(`<textarea class="share" id="share-text" readonly aria-label="Result to share">${esc(shareText(D))}</textarea>`);
  const copy = button('Copy result for the group chat', () => { const t = ta.value; const fallback = () => { ta.focus(); ta.select(); let ok = false; try { ok = document.execCommand('copy'); } catch (e) { /* ignore */ } toast(ok ? 'Copied. No answers in it.' : 'Select the text above and copy it.'); }; if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(t).then(() => toast('Copied. No answers in it.'), fallback); else fallback(); });
  parts.push(ta, copy, button(S.name ? 'See today’s leaderboard' : 'Post your score to the leaderboard', () => go('board'), 'ghost'), P('fine', 'The next daily run unlocks at midnight, your time. Missing a day costs nothing.'), el('<h2 class="h1" style="font-size:22px;margin-top:6px">Keep playing</h2>'), runCard(), modeList());
  mount(parts); dock();
}

/* ---------------------------------------------------------------- map room */
function homeUI() {
  const D = S.daily[today()], n = dayNo();
  const parts = [tabs('home'), el('<h1 class="h1">Map room</h1>')];
  const card = el(`<div class="today"><p class="n">Daily № ${n}</p><p>${D && D.done ? `Finished with ${fmt(D.total)} points.` : D && (D.idx > 0 || (D.cur && (D.cur.r || D.cur.h || D.cur.g != null))) ? `In progress: round ${Math.min(D.idx + 1, 5)} of 5, ${fmt(sum(D))} points so far.` : 'Five rounds and a final clue with a wager. The same run for everyone today.'}</p></div>`);
  card.append(button(D && D.done ? 'See today’s result' : D && D.idx > 0 ? 'Pick up where you left off' : 'Start today’s run', () => go('daily')));
  parts.push(card, runCard(), el('<h2 class="h1" style="font-size:22px">One game at a time</h2>'), modeList());
  const past = Object.keys(S.daily).filter(k => S.daily[k].done).sort().reverse().slice(0, 7);
  if (past.length) parts.push(el('<h2 class="h1" style="font-size:22px">Field log</h2>'), el(`<ol class="rows">${past.map(k => { const d = S.daily[k], [y, m, dd] = k.split('-').map(Number); return `<li><span class="k">№${d.n}</span><span>${dayLabel(new Date(y, m - 1, dd))}<br><span class="d">${d.results.map(r => SQ[band(r.score)]).join(' ')} ${d.fin.ok ? '◆' : '◇'}</span></span><span class="v">${fmt(d.total)}</span></li>`; }).join('')}</ol>`));
  const tog = el('<div class="toggles"></div>');
  const t1 = button(S.mute ? 'Sound: off' : 'Sound: on', () => { S.mute = !S.mute; save(); render(); if (!S.mute) sfx.pin(); }, 'ghost small'), t2 = button(S.calm ? 'Motion: reduced' : 'Motion: on', () => { S.calm = !S.calm; save(); render(); }, 'ghost small');
  t1.setAttribute('aria-pressed', String(!S.mute)); t2.setAttribute('aria-pressed', String(!S.calm)); tog.append(t1, t2);
  const counts = Object.keys(MODES).map(m => `${BANK[m].length} ${MODES[m].short.toLowerCase()}`).join(', ') + ` and ${BANK.finals.length + BANK.themes.length} final clues`;
  parts.push(el('<h2 class="h1" style="font-size:22px">Settings</h2>'), tog, P('fine', 'Scoring: every round is worth 100. A hint costs 20. Pins lose points with distance, estimates with how far off they land, and a second guess after a benchmark scores at 80%. In the endless run, a round of 60 or more keeps your streak going.'), P('fine', `The bank holds these written rounds: ${counts}. The endless run adds quick rounds between the written ones: ${QUICK.cities} cities to pin, placed from Natural Earth data, and mental-math estimates worked out from the numbers on screen.`), P('fine', `Each written round was checked against the source linked on its reveal. Satellite views are NASA Blue Marble and NOAA relief imagery; maps are drawn from Natural Earth data. Progress is saved in this browser only.`));
  mount(parts); dock();
}

/* ---------------------------------------------------------------- boot */
$('#home').addEventListener('click', () => go(S.view === 'home' ? 'daily' : 'home'));
$('#menu').addEventListener('click', () => go(S.view === 'home' ? 'daily' : 'home'));
$('#snd').addEventListener('click', () => { S.mute = !S.mute; save(); header(); if (!S.mute) sfx.pin(); });
document.addEventListener('visibilitychange', () => { if (!document.hidden && S.day !== today()) render(); });
render();
