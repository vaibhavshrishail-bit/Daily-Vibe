import { geoDistance, geoContains } from 'd3-geo';
import { diffOf, plated, FINAL_MIN } from './core.js';
import { $, $$, el, esc, clamp, KM, fmt, store, BANK, ROUND, MODES, dayKey, dayNo, dayLabel, dailyPlan, findFinal, HINT_COST, cap, pinPct, linePct, estPct, score, band, parseNumber, matches, decoysOf, decoyIn, decoySay, offText, kmToLine, orderPct, sortPct, matchPct, speedTier, SPEED, SPEED_FROM, readSecs, pastRounds } from './core.js';
import { land, isolines, pathsOf } from './topo.mjs';
import { Globe } from './globe.js';
import { EXP } from './exp.js';
import { quickRound, nextQuick, QUICK, fillRound, fillFinal, levelFor, nextFor, nextScaled, gameCount } from './quick.js';
import { makePuzzles } from './puzui.js';
import { SITE, OFFLINE, boardOn, fetchBoard, postScore, newDevice, createGroup, joinGroup, fetchGroup, nameOK, newShare, rateRound, saveBackup, loadBackup, saveProgress, findPlayer, takePlayer, pullProgress } from './board.js';

const FMT = fmt; // the estimation screens shadow fmt so that years print without a thousands comma

const S = store.data;
let syncT = 0, syncing = null, syncAt = 0, syncDirty = false; // the copy kept with the leaderboard: see “found again by name”
const save = () => { store.save(); syncSoon(); };
const view = $('#view'), dockEl = $('#dock');
const calm = () => S.calm || matchMedia('(prefers-reduced-motion: reduce)').matches;
let globe = null;
const getRound = id => ROUND[id] || quickRound(id) || fillRound(id);
const getFinal = id => findFinal(id) || fillFinal(id);
const BUILD = typeof __BUILD__ === 'string' ? __BUILD__ : 'dev';
// The stylesheet travels inside this script. A page left in a browser's cache can then never dress a newer game in old styles.
if (typeof __CSS__ === 'string' && !document.getElementById('dv-css')) { const st = document.createElement('style'); st.id = 'dv-css'; st.textContent = __CSS__; document.head.append(st); }
// A shared result link (…/s/721/) opens the game in place. Pin the base address, then put the game's own address back in the bar.
try { const root = new URL('./', document.baseURI), b = document.querySelector('base'); if (b && root.origin === location.origin && root.pathname !== location.pathname) { b.href = root.href; history.replaceState(null, '', root.pathname + location.search + location.hash); } } catch (e) { /* stay where we are */ }
const ISSUES = 'https://github.com/vaibhavshrishail-bit/Daily-Vibe/issues/new';
if (S.a2hs && S.a2hsUntil == null) S.a2hsUntil = dayNo() + 7; // put away under the old rule, which was for good: it comes back in a week
S.best ??= { streak: 0 }; S.asked ??= []; S.groups ??= []; S.out ??= []; S.sent ??= {}; S.name ??= ''; S.dev ||= newDevice(); S.badges ??= {}; S.how ??= S.name || S.run || Object.keys(S.daily || {}).length ? 1 : 0; // anyone who played before the introduction existed skips it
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
let dress = null; // set by a view that adds its own furniture to every screen it mounts: the endless trivia run's streak strip
function mount(nodes) { $$('.sheetwrap').forEach(x => x.remove()); if (globe) { globe.destroy(); globe = null; } view.className = ''; view.replaceChildren(...nodes.filter(Boolean)); if (dress) dress(); missTip(); window.scrollTo(0, 0); }
function dock(...btns) { const list = btns.filter(Boolean); if (DOCKHINT && list.length) list.unshift(DOCKHINT); DOCKHINT = null; dockEl.replaceChildren(...list); } // a round with hints left puts its hint button first
function button(label, fn, cls = '') { const b = el(`<button type="button" class="btn ${cls}">${label}</button>`); b.addEventListener('click', fn); return b; }
function toast(msg, ms = 1800, cls = '') { $$('.toast').forEach(t => t.remove()); const t = el(`<div class="toast${cls ? ' ' + cls : ''}" role="status">${esc(msg)}</div>`); document.body.append(t); setTimeout(() => t.remove(), ms); }
const P = (cls, html) => el(`<p class="${cls}">${html}</p>`);
// the line above a round: where you are on the left, and on the right the game, with its emblem when the game is given
const metaRow = (a, b, game) => el(`<div class="meta"><span>${esc(a)}</span> <span${game ? ` class="gm g-${game}"><svg viewBox="0 0 34 34" aria-hidden="true">${ICON[game] || ''}</svg` : ''}>${esc(b)}</span></div>`);
// the longer explanation under every reveal
function deepBlock(r) { return r && r.deep ? [el(`<section class="deep"><h2>The longer story</h2><p>${esc(r.deep)}</p></section>`)] : []; }
// what is on screen right now, for the report button
let CUR = null;
function reportText() {
  const r = CUR && CUR.r, sv = (CUR && CUR.ctx.sv) || {}, res = sv.r || {}, ans = {}; if (!r) return '';
  for (const k of ['g', 'g1', 'g2', 'g1t', 'g2t', 'h', 'a1', 'a2']) if (sv[k] != null) ans[k] = sv[k];
  return ['Daily Vibe: problem with a question', `Question: ${r.id} (${r.mode}${r.engine ? ', ' + r.engine : ''})`, `Where: ${CUR.ctx.left}`, `Asked: ${r.prompt || r.title || ''}`, `My answer: ${JSON.stringify(ans)}`,
    `Scored: ${res.score != null ? `${res.score}${res.bonus ? ' +' + res.bonus : ''} (${res.detail || ''})` : 'not answered yet'}`, `Build: ${BUILD}`, `Device: ${navigator.userAgent}`, `Screen: ${innerWidth}×${innerHeight}, ${window.matchMedia && matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light'}`, 'What looked wrong: '].join('\n');
}
function sourcesBlock(r) {
  const list = (r.sources || []).map(s => `<span>${s.u ? `<a href="${esc(s.u)}" target="_blank" rel="noopener">${esc(s.t)}</a>` : esc(s.t)}</span>`).join('');
  const box = el(`<div class="srcwrap">${list ? `<p class="src" aria-label="Sources">${list}</p>` : `<p class="src"><span>Worked out from the ${r.mode === 'logic' ? 'clues' : 'numbers'} shown. No outside facts.</span></p>`}</div>`);
  const b = el('<button type="button" class="report">Report a problem with this question</button>'); b.addEventListener('click', () => { const t = reportText(); copyText(t, 'Details copied. Send them to whoever shared the game with you.'); const old = $('.reportlink', box); if (old) old.remove(); box.append(el(`<a class="report reportlink" target="_blank" rel="noopener" href="${esc(ISSUES + '?title=' + encodeURIComponent('Question ' + (CUR ? CUR.r.id : '')) + '&body=' + encodeURIComponent(t))}">Or file it on GitHub (needs a GitHub account)</a>`)); }); box.append(b);
  return box;
}
function stamp(got, max, small) { return el(`<div class="stamp" aria-label="${got} of ${max} points">${got} <small>of ${max}${small ? '<br>' + esc(small) : ''}</small></div>`); }
function notesList(notes) { return el(`<ol class="notes">${notes.map((n, i) => `<li><span>${i + 1}</span><div>${esc(n)}</div></li>`).join('')}</ol>`); }
// Two players took the numbered rings on a revealed map for something else. One line says what they are.
const ringNote = r => r.reveal && /pl-badge/.test(r.reveal.svg || '') ? P('fine ringnote', 'The numbered rings on the map mark the places described below.') : null;
// Hints. The button to take one sits in two places so that it cannot be missed: in the button bar at the bottom of the screen, beside
// the answer button, and in the page with the hints already taken.
const BULB = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 18h6M10 21h4M12 3a6 6 0 0 0-3.6 10.8c.6.5 1 1.300 1 2.200h5.200c0-.900.400-1.700 1-2.200A6 6 0 0 0 12 3z"/></svg>';
let DOCKHINT = null;
/* Hints are there to be used: a hint costs 20 points and a missed round can cost all 100. Three things say so at the moment it matters.
   1. A player still on a question 20 seconds after its reading time, with no hint taken, sees the hint buttons light up and one line
      on the price of a hint against a miss (stuckWatch).
   2. A round that scores under 40 with no hint taken, where hints were on offer, gets one line on the reveal: the first two times in
      a day only, so a long endless session is not nagged (missTip).
   3. A finished daily trivia run with two or more such rounds says so once, under the list of rounds. */
const STUCK_AFTER = 20, HINT_PRICE = `A hint costs ${HINT_COST} points. A miss can cost the whole round.`;
let STUCK = { id: null, t0: 0, timer: 0 };
function stuckWatch(round, sv, box) {
  if (STUCK.id !== round.id) STUCK = { id: round.id, t0: performance.now(), timer: 0 };
  clearTimeout(STUCK.timer);
  const due = () => {
    if (sv.r || sv.h || !box.isConnected || $('.hinttip', box)) return;
    const chip = $('.hintchip', box), lab = chip && $('span', chip), dk = $('.dockhint', dockEl);
    if (!chip) return; chip.classList.add('due'); if (dk) dk.classList.add('due');
    if (lab && lab.firstChild) lab.firstChild.textContent = 'Stuck? Take a hint ';
    box.append(P('fine hinttip', HINT_PRICE));
  };
  STUCK.timer = setTimeout(due, Math.max(0, (readSecs(round) + STUCK_AFTER) * 1000 - (performance.now() - STUCK.t0)));
}
function missTip() {
  const c = CUR, st = $('.stamp', view), meta = view.firstElementChild; if (!c || !c.ctx.commit || !st || $('.misstip', view)) return;
  if (!meta || !meta.classList.contains('meta') || !meta.textContent.includes(c.ctx.left)) return; // only on that round's own reveal
  const sv = c.ctx.sv, res = sv && sv.r; if (!res || res.score >= 40 || res.hints || !(c.r.hints || []).length) return;
  if (!sv.tip) { const k = today(); if (!S.tips || S.tips.k !== k) S.tips = { k, n: 0 }; if (S.tips.n >= 2) return; S.tips.n++; sv.tip = 1; c.ctx.save(); }
  ($('.speedline', view) || st).insertAdjacentElement('afterend', el(`<p class="misstip"><b>No hint taken.</b> When you are unsure, try one first: a hint costs ${HINT_COST} points, and a miss can cost the whole round.</p>`));
}
function hintsBlock(round, sv, ctx, redraw) {
  const box = el('<div class="hints" aria-live="polite"></div>');
  for (let i = 0; i < sv.h; i++) box.append(P('hint', `<b>Hint ${i + 1}.</b> ${esc(round.hints[i])}`));
  if (!sv.r && sv.h < round.hints.length) {
    const take = () => {
      const y = window.scrollY; sv.h++; ctx.save(); sfx.hint(); redraw();
      // Redrawing sends the page back to the top. Stay where the player was, mark the new hint, and make sure it is clear of the button bar and the header.
      const h = $$('.hints .hint', view)[sv.h - 1]; if (!h) return; h.classList.add('new'); window.scrollTo(0, y);
      const floor = (dockEl.getBoundingClientRect().top || innerHeight) - 12, bar = $('.bar', document), roof = (bar ? bar.getBoundingClientRect().bottom : 0) + 10, r = h.getBoundingClientRect();
      if (r.bottom > floor) window.scrollBy(0, r.bottom - floor); else if (r.top < roof) window.scrollBy(0, r.top - roof);
    };
    const left = round.hints.length - sv.h, b = el(`<button type="button" class="chip hintchip">${BULB}<span>${sv.h ? 'Another hint' : 'Need a hint?'} <small>${left} left</small></span> <b>−${HINT_COST}</b></button>`);
    b.addEventListener('click', take);
    const row = el('<div class="hint-row"></div>'); row.append(b); box.append(row);
    DOCKHINT = el(`<button type="button" class="dockhint" aria-label="Take a hint for ${HINT_COST} points. ${left} left.">${BULB}<span>Hint</span><b>−${HINT_COST}</b></button>`); DOCKHINT.addEventListener('click', take);
    if (!sv.h) stuckWatch(round, sv, box);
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
const pinMark = ([x, y], k = 1) => `<g class="pin" transform="translate(${x.toFixed(1)},${y.toFixed(1)})${k < 0.99 ? ` scale(${k.toFixed(3)})` : ''}"><path d="M0,0L-6.5,-17A8.5,8.5 0 1 1 6.5,-17Z"/><circle cy="-22.5" r="2.7"/></g>`;
const tgtMark = ([x, y]) => `<g class="tgt" transform="translate(${x.toFixed(1)},${y.toFixed(1)})"><circle r="9"/><circle r="9"/><path d="M-14,0H-5M5,0H14M0,-14V-5M0,5V14"/></g>`;
// Any map plate can be zoomed up to four times: pinch it, or use the + and − buttons. Zooming changes the part of the plate on show
// (the SVG viewBox), so the plate keeps its size on the page. When zoomed, two fingers slide the view; on a plate with no pin to
// place, one finger does too.
function zoomable(plate, svg, live) {
  const vb = svg.viewBox.baseVal, W = vb.width, H = vb.height, view = { x: 0, y: 0, w: W, h: H }; if (!W || !H) return; svg._view = view;
  const ctl = el('<div class="z-ctl"><button type="button" aria-label="Zoom in">+</button><button type="button" aria-label="Zoom out" disabled>−</button></div>'), [zin, zout] = $$('button', ctl);
  const apply = () => {
    view.w = clamp(view.w, W / 4, W); view.h = view.w * H / W; view.x = clamp(view.x, 0, W - view.w); view.y = clamp(view.y, 0, H - view.h);
    svg.setAttribute('viewBox', `${view.x.toFixed(2)} ${view.y.toFixed(2)} ${view.w.toFixed(2)} ${view.h.toFixed(2)}`);
    const z = W / view.w; zout.disabled = z <= 1.01; zin.disabled = z >= 3.99; plate.classList.toggle('zoomed', z > 1.01); if (!live) svg.style.touchAction = z > 1.01 ? 'none' : '';
    if (svg._onview) svg._onview();
  };
  const zoomAt = (f, px, py) => { const z = clamp(W / view.w * f, 1, 4), rx = (px - view.x) / view.w, ry = (py - view.y) / view.h; view.w = W / z; view.h = H / z; view.x = px - rx * view.w; view.y = py - ry * view.h; apply(); };
  const focus = () => (svg._focus && svg._focus()) || [view.x + view.w / 2, view.y + view.h / 2]; // zoom toward the pin if there is one
  zin.addEventListener('click', () => { const p = focus(); if (svg._focus && svg._focus()) { view.x = p[0] - view.w / 2; view.y = p[1] - view.h / 2; } zoomAt(1.6, p[0], p[1]); });
  zout.addEventListener('click', () => { const p = focus(); zoomAt(1 / 1.6, p[0], p[1]); });
  plate.append(ctl);
  const pts = new Map(), at = e => { const r = svg.getBoundingClientRect(); return [(e.clientX - r.left) / r.width, (e.clientY - r.top) / r.height]; }; let g = null;
  svg.addEventListener('pointerdown', e => {
    pts.set(e.pointerId, at(e));
    if (pts.size === 2) { svg._pinch = true; if (svg._cancel) svg._cancel(); const [a, b] = [...pts.values()]; g = { d: Math.hypot(a[0] - b[0], a[1] - b[1]) || 0.01, c: [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2], v: { ...view } }; }
    else if (pts.size === 1 && !live && W / view.w > 1.01) { g = { one: at(e), v: { ...view } }; try { svg.setPointerCapture(e.pointerId); } catch (x) { /* older Safari */ } }
  });
  svg.addEventListener('pointermove', e => {
    if (!pts.has(e.pointerId)) return; pts.set(e.pointerId, at(e)); if (!g) return;
    if (g.one && pts.size === 1) { const p = at(e); view.x = g.v.x - (p[0] - g.one[0]) * g.v.w; view.y = g.v.y - (p[1] - g.one[1]) * g.v.h; apply(); return; }
    if (pts.size >= 2 && g.d) { const [a, b] = [...pts.values()], d = Math.hypot(a[0] - b[0], a[1] - b[1]) || 0.01, c = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2], z = clamp(W / g.v.w * d / g.d, 1, 4), px = g.v.x + g.c[0] * g.v.w, py = g.v.y + g.c[1] * g.v.h;
      view.w = W / z; view.h = H / z; view.x = px - c[0] * view.w; view.y = py - c[1] * view.h; apply(); } // the spot under the fingers stays under them
  });
  const end = e => { pts.delete(e.pointerId); if (pts.size < 2 && g && g.d) g = null; if (pts.size === 0) { g = null; setTimeout(() => { svg._pinch = false; }, 0); } };
  svg.addEventListener('pointerup', end); svg.addEventListener('pointercancel', end);
  svg.addEventListener('touchmove', e => { if (e.touches.length > 1 || plate.classList.contains('zoomed')) e.preventDefault(); }, { passive: false });
}
// tap to jump, drag from anywhere to nudge: the finger never has to sit on the mark
function livePlate(svg, geo, sv, kind, changed) {
  const ov = $('.ov', svg), W = geo.w, H = geo.h;
  const view = () => svg._view || { x: 0, y: 0, w: W, h: H }; // the part of the plate on show: all of it until the player zooms in
  const pos = e => { const r = svg.getBoundingClientRect(), v = view(); return [v.x + (e.clientX - r.left) / r.width * v.w, v.y + (e.clientY - r.top) / r.height * v.h]; };
  const cur = () => kind === 'parallel' ? [W / 2, G.xy(geo, geo.lw, sv.g)[1]] : G.xy(geo, sv.g[0], sv.g[1]);
  const put = (x, y) => { sv.g = kind === 'parallel' ? +G.ll(geo, 0, clamp(y, 2, H - 2))[1].toFixed(3) : G.ll(geo, clamp(x, 0, W), clamp(y, 0, H)).map(v => +v.toFixed(3)); };
  const paint = () => { if (sv.g == null) { ov.innerHTML = ''; return; } const p = cur(); ov.innerHTML = kind === 'parallel' ? `<g class="pline"><path class="halo" d="M0,${p[1].toFixed(1)}H${W}"/><path d="M0,${p[1].toFixed(1)}H${W}"/><rect x="${W - 30}" y="${(p[1] - 9).toFixed(1)}" width="24" height="18" rx="4"/></g>` : pinMark(p, view().w / W); };
  let st = null;
  svg.addEventListener('touchmove', e => e.preventDefault(), { passive: false });
  svg.addEventListener('pointerdown', e => { if (svg._pinch) return; try { svg.setPointerCapture(e.pointerId); } catch (x) { /* older Safari */ } const p = pos(e), g0 = sv.g == null ? null : JSON.parse(JSON.stringify(sv.g)); let fresh = false; if (sv.g == null) { put(p[0], p[1]); fresh = true; sfx.pin(); paint(); changed(); } st = { p, from: cur(), moved: false, fresh, g0 }; });
  svg.addEventListener('pointermove', e => { if (!st || svg._pinch) return; const p = pos(e), dx = p[0] - st.p[0], dy = p[1] - st.p[1]; if (!st.moved && Math.hypot(dx, dy) < 4) return; st.moved = true; put(st.from[0] + dx, st.from[1] + dy); paint(); });
  svg.addEventListener('pointerup', e => { if (!st || svg._pinch) return; if (!st.moved && !st.fresh) { const p = pos(e); put(p[0], p[1]); sfx.pin(); } st = null; paint(); changed(); });
  svg.addEventListener('pointercancel', () => { st = null; });
  // a second finger means a pinch, not a pin: whatever the first finger did is undone
  svg._cancel = () => { if (!st) return; sv.g = st.g0; st = null; paint(); changed(); };
  svg._onview = paint; svg._focus = () => sv.g == null ? null : cur();
  paint();
  return { paint, nudge(dy) { if (sv.g == null) put(W / 2, H / 2); else { const p = cur(); put(p[0], p[1] + dy); } paint(); changed(); } };
}

/* ---------------------------------------------------------------- Geography Detective */
// The scoring rule, said before the guess: what to pin, how close earns full marks, and what a near miss on the right feature earns.
function goalLine(r) {
  const A = r.answer; let t = '';
  if (r.kind === 'parallel') t = `<b>Scoring</b> Full marks within ${A.full}° of the line.`;
  else if (r.mode === 'pin') t = `<b>Pin</b> The center of the city. Full marks within ${fmt(A.full)} km.`;
  else if (r.target) t = `<b>Pin</b> ${esc(cap1(r.target))}.${A.region ? '' : ` Full marks within ${fmt(A.full)} km.`}${A.along ? ` Elsewhere on ${esc(A.along.what)} earns ${Math.round(A.along.pct * 100)}%.` : ''}`;
  return t ? el(`<p class="goal">${t}</p>`) : null;
}
function geoUI(r, ctx) {
  const sv = ctx.sv; sv.h ??= 0;
  const A = r.answer, kind = r.kind, geo0 = r.views[0].geo;
  const isImg = r.views[0].svg && r.views[0].svg.includes('<image');
  const credit = () => { const c = (r.sources || []).find(s => /^Image:/.test(s.t)); return c ? P('credit', esc(c.t)) : null; };
  const kmTo = ll => geoDistance(ll, [A.lon, A.lat]) * KM;

  function commit() {
    let pct, detail, km = null, along = false;
    if (kind === 'choice') { pct = sv.g === A.correct ? 1 : 0; detail = pct ? 'right' : 'missed'; }
    else if (kind === 'parallel') { const e = Math.abs(sv.g - A.lat); pct = linePct(e, A); detail = e < 0.15 ? 'on the line' : `${e.toFixed(1)}° ${sv.g > A.lat ? 'north' : 'south'}`; }
    else if (A.region) {
      const inside = geoContains({ type: 'Polygon', coordinates: [A.region] }, sv.g);
      km = inside ? 0 : Math.min(...A.region.map(p => geoDistance(p, sv.g) * KM));
      pct = inside ? 1 : km <= 25 ? 0.5 : 0; detail = inside ? 'right lake' : km <= 25 ? 'on the shore' : 'wrong lake';
    } else {
      km = kmTo(sv.g); pct = pinPct(km, A); detail = offText(km);
      // the right river but the wrong spot on it: most of the detective work is done, so it earns a fixed share
      if (A.along && r.overlay && pct < A.along.pct && kmToLine(sv.g, r.overlay) <= A.along.km) { pct = A.along.pct; along = true; }
    }
    sv.r = { id: r.id, mode: 'geo', score: score(pct, cap(sv.h)), max: 100, hints: sv.h, detail, pct, km, along };
    ctx.commit(sv.r); chime(pct); draw();
  }

  function draw() {
    const done = !!sv.r, parts = [metaRow(ctx.left, MODES.geo.name, 'geo')];
    const plate = el(`<div class="plate">${plateSVG(r, done ? 'reveal' : sv.h)}</div>`);
    const svg = $('svg', plate); zoomable(plate, svg, !done && (kind === 'imgpin' || kind === 'parallel'));
    let ready = () => sv.g != null, lock = button('Lock in guess', commit); let tools = null;

    if (!done) {
      parts.push(plate, isImg ? credit() : null, el(`<h1 class="prompt">${esc(r.prompt)}</h1>`), goalLine(r));
      if (kind === 'imgpin' || kind === 'parallel') {
        plate.classList.add('live');
        const lp = livePlate(svg, geo0, sv, kind, () => { lock.disabled = !ready(); ctx.save(); });
        if (kind === 'parallel') { tools = [button('▲', () => lp.nudge(-1), 'ghost nb'), button('▼', () => lp.nudge(1), 'ghost nb')]; tools[0].setAttribute('aria-label', 'Nudge the line up'); tools[1].setAttribute('aria-label', 'Nudge the line down'); }
        parts.push(P('sub', kind === 'parallel' ? 'Tap or drag anywhere on the map to move the line. The arrows nudge it.' : `Tap the ${isImg ? 'image' : 'map'} to drop your pin. Drag from anywhere to nudge it. Pinch, or use + and −, to zoom in.`));
      } else if (kind === 'globe') {
        const toClue = () => { sv.w = 0; ctx.save(); draw(); };
        if (sv.w) {
          const host = el('<div></div>'), thumb = el(`<button type="button" class="thumb" aria-label="Back to the clue">${plateSVG(r, sv.h)}</button>`);
          thumb.addEventListener('click', toClue);
          lock.disabled = !ready(); mount([host, thumb, goalLine(r)]); view.classList.add('wide'); dock(button('Clue', toClue, 'ghost nb'), lock);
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
    const verdict = geoVerdict(r, res);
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
    if ((kind === 'imgpin' || kind === 'globe') && !A.region) parts.push(P('fine', res.along ? `Your pin is on ${esc(A.along.what)}, which earns ${Math.round(A.along.pct * 100)}% of the round. Full marks needed a pin within ${fmt(A.full)} km of ${esc(A.name)}.` : `Scoring: full marks within ${fmt(A.full)} km of ${esc(A.name)}, then fewer points the farther away the pin lands.`));
    if (kind === 'choice') parts.push(choiceList(A.choices, sv, null, { done: sv.g, correct: A.correct }));
    parts.push(ringNote(r), notesList(r.reveal.notes), P('explain', esc(r.explain)), ...deepBlock(r));
    if (r.assumptions) parts.push(P('fine', '<b>Assumes:</b> ' + esc(r.assumptions)));
    parts.push(sourcesBlock(r));
    mount(parts); dock(button(ctx.nextLabel, ctx.next));
  }
  draw();
}
const cap1 = s => s.charAt(0).toUpperCase() + s.slice(1);
// Titles and badge names carry a capital on every word. A word that brings its own capitals or a digit is left as written (pH, 3D),
// and a heading that is a sentence or a question, ending in a period or a question mark, is left alone.
const tcWord = w => /^[a-z]+[A-Z]/.test(w) || /\d/.test(w) ? w : w.replace(/^([“‘("']*)(\p{Ll})/u, (m, p, c) => p + c.toUpperCase());
const tc = s => String(s).split(/(\s+|-)/).map(tcWord).join('');
function titleCase(root) {
  const hs = root.matches && root.matches('h1, h2, h3') ? [root] : root.querySelectorAll ? [...root.querySelectorAll('h1, h2, h3')] : [];
  for (const h of hs) { if (h.matches('.verdict, .prompt') || /[.?!]\s*$/.test(h.textContent)) continue; for (const n of h.childNodes) if (n.nodeType === 3) { const t = tc(n.nodeValue); if (t !== n.nodeValue) n.nodeValue = t; } }
}
function geoVerdict(r, res) {
  const A = r.answer, kind = r.kind;
  if (kind === 'choice') return (res.pct ? 'Correct: ' : 'It was: ') + A.choices[A.correct];
  if (kind === 'parallel') return res.detail === 'on the line' ? `Right on ${A.name}.` : `You put ${A.name} ${res.detail} of where it runs.`;
  if (A.region) return res.pct === 1 ? `Yes: ${A.name}.` : `It was ${A.name}.`;
  if (res.along) return `Right ${A.along.what.replace(/^the /, '')}, wrong spot: ${A.name} was ${res.detail.replace(/ off$/, '')} away.`;
  return res.km < 1 ? `${cap1(A.name)}: exactly there.` : `${cap1(A.name)}: you were ${res.detail}.`;
}
// start the globe facing a neutral hemisphere, never the answer
function startCentre(r) { const lon = r.answer.lon; return [lon > -30 && lon < 150 ? 60 : -60, 15]; }

/* ---------------------------------------------------------------- Language Detective */
// the evidence a choice round shows: a sign, a figure, example cards, a table of facts
function roundBits(r) {
  const figHTML = () => r.figure ? el(`<div class="fig">${r.figure}</div>`) : null;
  const givenHTML = () => r.given ? el(`<dl class="given${r.given.some(([, v]) => String(v).length > 34) ? ' prose' : ''}">${r.given.map(([k, v]) => `<dt>${esc(k)}</dt><dd>${esc(v)}</dd>`).join('')}</dl>`) : null;
  const evHTML = () => r.ev ? el(`<div class="ev${r.ev.length === 1 || r.evWide ? ' one' : ''}">${r.ev.map(e => `<div><span class="n">${esc(e.n)}</span>${e.tr ? `<span class="tr">${esc(e.tr)}</span>` : ''}${e.en ? `<span class="en">${esc(e.en)}</span>` : ''}</div>`).join('')}</div>`) : null;
  const signHTML = showTr => r.sign ? el(`<figure style="margin:0;display:flex;flex-direction:column;gap:6px"><div class="sign">${r.sign.lines.map(l => `<span class="n${l.rtl ? ' rtl' : ''}">${esc(l.n)}</span>`).join('')}</div><figcaption class="fine">${esc(r.sign.cap)}${showTr && r.sign.lines.some(l => l.tr) ? '. Reads: ' + esc([...new Set(r.sign.lines.map(l => l.tr).filter(Boolean))].join(' / ')) : ''}</figcaption></figure>`) : null;
  const cluesHTML = () => r.clues ? notesList(r.clues) : null;
  // what is on show, named for the player: "Language: Swahili". A round leaves it out only where the name is itself the answer or a hint
  const showsHTML = () => { if (!r.shows) return null; const at = r.shows.indexOf(': '); return el(at < 0 ? `<p class="shows"><b>${esc(r.shows)}</b></p>` : `<p class="shows">${esc(r.shows.slice(0, at))}: <b>${esc(r.shows.slice(at + 2))}</b></p>`); };
  return { figHTML, givenHTML, evHTML, signHTML, cluesHTML, showsHTML };
}
function langUI(r, ctx) {
  const sv = ctx.sv; sv.h ??= 0;
  const { figHTML, givenHTML, evHTML, signHTML, cluesHTML, showsHTML } = roundBits(r);
  function commit() { const ok = sv.g === r.correct; sv.r = { id: r.id, mode: r.mode, score: ok ? cap(sv.h) : 0, max: 100, hints: sv.h, detail: ok ? 'right' : 'missed', pct: ok ? 1 : 0 }; ctx.commit(sv.r); chime(sv.r.pct); draw(); }
  function draw() {
    const parts = [metaRow(ctx.left, MODES[r.mode].name + (r.subject ? ': ' + r.subject : ''), r.mode)];
    if (!sv.r) {
      const lock = button('Lock in answer', commit); lock.disabled = sv.g == null;
      parts.push(el(`<h1 class="prompt">${esc(r.prompt)}</h1>`), showsHTML(), signHTML(false), figHTML(), evHTML(), givenHTML(), cluesHTML(), hintsBlock(r, sv, ctx, draw), choiceList(r.choices, sv, () => { lock.disabled = false; ctx.save(); }));
      mount(parts); dock(lock); return;
    }
    const c = r.choices[r.correct], name = c.n ? c.n + (c.tr ? ` (${c.tr})` : '') : c.t;
    parts.push(stamp(sv.r.score, cap(sv.r.hints), sv.r.hints ? `${sv.r.hints} hint${sv.r.hints > 1 ? 's' : ''}` : ''), el(`<h1 class="verdict">${sv.r.pct ? 'Correct: ' : 'It was: '}<span style="font-family:var(--scripts)">${esc(name)}</span></h1>`));
    parts.push(showsHTML(), signHTML(true), figHTML(), givenHTML(), cluesHTML(), choiceList(r.choices, sv, null, { done: sv.g, correct: r.correct }));
    if (r.parts) parts.push(el(`<div class="card"><h3>${esc(r.partsTitle || 'In detail')}</h3><div class="parts">${r.parts.map(p => `<span class="n">${esc(p.n)}</span> <span class="tr">${esc(p.tr || '')}</span> <span class="en">${esc(p.en || '')}</span>`).join('')}</div></div>`));
    parts.push(P('explain', esc(r.explain)), ...(r.assumptions ? [P('fine', `<b>Assumes:</b> ${esc(r.assumptions)}`)] : []), ...deepBlock(r), sourcesBlock(r));
    mount(parts); dock(button(ctx.nextLabel, ctx.next));
  }
  draw();
}

/* ---------------------------------------------------------------- put in order
   Tap the items in the order asked for. Each one tapped moves up into a numbered list; tapping it there takes it back out.
   Credit is for pairs the right way round, scaled so a random order earns nothing: all right 100, one neighboring pair swapped 67,
   two swaps 33. A round lists its items in the right order; the order they are first shown in is fixed by the round's id. */
function ordShown(r) {
  const n = r.items.length, idx = r.items.map((_, i) => i); let s = 2166136261; for (const ch of String(r.id)) s = Math.imul(s ^ ch.charCodeAt(0), 16777619);
  const rnd = () => { s = (s + 0x6D2B79F5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  for (let i = n - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [idx[i], idx[j]] = [idx[j], idx[i]]; }
  if (idx.every((v, i) => v === i)) idx.push(idx.shift()); // never handed over already solved
  return idx;
}
const ordWords = p => p === 1 ? 'All in order' : p > 0.6 ? 'One pair the wrong way round' : p > 0.3 ? 'Two pairs the wrong way round' : 'Out of order';
function orderKey(r, o) { // the right order, each item with its figure and, where the player put it elsewhere, their place for it
  return el(`<ol class="ordkey">${r.items.map((it, i) => { const at = o ? o.indexOf(i) : -1, ok = at === i; return `<li class="${at < 0 ? '' : ok ? 'ok' : 'off'}"><span class="k">${i + 1}</span><span class="t">${esc(it.t)}${it.v ? `<small>${esc(it.v)}</small>` : ''}</span>${at < 0 || ok ? '' : `<em>you: ${at + 1}</em>`}</li>`; }).join('')}</ol>`);
}
function orderUI(r, ctx) {
  const sv = ctx.sv; sv.h ??= 0; sv.o ??= [];
  const n = r.items.length, shown = ordShown(r), ends = r.ends || ['First', 'Last'], { figHTML, givenHTML, evHTML, showsHTML } = roundBits(r);
  function commit() { const pct = orderPct(sv.o); sv.r = { id: r.id, mode: r.mode, score: Math.round(cap(sv.h) * pct), max: 100, hints: sv.h, detail: ordWords(pct).toLowerCase(), pct }; ctx.commit(sv.r); chime(pct); draw(); }
  function draw() {
    const parts = [metaRow(ctx.left, MODES[r.mode].name + (r.subject ? ': ' + r.subject : ''), r.mode)];
    if (!sv.r) {
      const lock = button('Lock in order', commit), box = el('<div class="ord"></div>');
      const paint = () => {
        box.innerHTML = '';
        if (sv.o.length) box.append(el(`<p class="ordend">${esc(ends[0])}</p>`));
        sv.o.forEach((i, k) => { const b = el(`<button type="button" class="orditem placed" data-i="${i}" aria-label="Number ${k + 1}: ${esc(r.items[i].t)}. Tap to take it back out."><span class="k">${k + 1}</span><span class="t">${esc(r.items[i].t)}</span><span class="x" aria-hidden="true">×</span></button>`); b.addEventListener('click', () => { sv.o.splice(k, 1); ctx.save(); paint(); }); box.append(b); });
        if (sv.o.length === n) box.append(el(`<p class="ordend">${esc(ends[1])}</p>`));
        const rest = shown.filter(i => !sv.o.includes(i));
        if (rest.length) box.append(el(`<p class="ordnext">${sv.o.length ? `Tap the next one: ${sv.o.length + 1} of ${n}` : `Tap them in order. ${esc(ends[0])} first.`}</p>`));
        rest.forEach(i => { const b = el(`<button type="button" class="orditem" data-i="${i}"><span class="k"></span><span class="t">${esc(r.items[i].t)}</span></button>`); b.addEventListener('click', () => { sv.o.push(i); ctx.save(); paint(); }); box.append(b); });
        lock.disabled = sv.o.length < n;
      };
      paint();
      parts.push(el(`<h1 class="prompt">${esc(r.prompt)}</h1>`), showsHTML(), figHTML(), evHTML(), givenHTML(), hintsBlock(r, sv, ctx, draw), box);
      mount(parts); dock(lock); return;
    }
    parts.push(stamp(sv.r.score, cap(sv.r.hints), sv.r.hints ? `${sv.r.hints} hint${sv.r.hints > 1 ? 's' : ''}` : ''), el(`<h1 class="verdict">${esc(ordWords(sv.r.pct))}${sv.r.pct === 1 ? '.' : '. The right order:'}</h1>`), orderKey(r, sv.o),
      P('explain', esc(r.explain)), ...deepBlock(r), sourcesBlock(r));
    mount(parts); dock(button(ctx.nextLabel, ctx.next));
  }
  draw();
}

/* ---------------------------------------------------------------- sort into two groups
   Every item gets a two-way switch. Credit is the share put right, scaled so that guessing earns nothing. */
const hintNote = sv => sv.r.hints ? `${sv.r.hints} hint${sv.r.hints > 1 ? 's' : ''}` : '';
function sortKey(r, s) { // each group with its items and figures; an item the player put in the other group is marked
  return el(`<div class="srtkey">${r.bins.map((b, k) => `<section class="card"><h3>${esc(b)}</h3><ul>${r.items.map((it, i) => it.b !== k ? '' : `<li class="${!s || s[i] == null ? '' : s[i] === k ? 'ok' : 'off'}"><span>${esc(it.t)}</span>${it.v ? `<small>${esc(it.v)}</small>` : ''}</li>`).join('')}</ul></section>`).join('')}</div>`);
}
function sortUI(r, ctx) {
  const sv = ctx.sv; sv.h ??= 0; sv.s ??= r.items.map(() => null);
  const n = r.items.length, shown = ordShown(r), short = r.short || r.bins, B = roundBits(r);
  const words = p => p === 1 ? 'All in the right group' : `${Math.round((p + 1) / 2 * n)} of ${n} in the right group`;
  function commit() { const pct = sortPct(sv.s, r.items); sv.r = { id: r.id, mode: r.mode, score: Math.round(cap(sv.h) * pct), max: 100, hints: sv.h, detail: `${sv.s.filter((b, i) => b === r.items[i].b).length} of ${n} right`, pct }; ctx.commit(sv.r); chime(pct); draw(); }
  function draw() {
    const parts = [metaRow(ctx.left, MODES[r.mode].name + (r.subject ? ': ' + r.subject : ''), r.mode)];
    if (!sv.r) {
      const lock = button('Lock in groups', commit), box = el('<div class="srt"></div>');
      shown.forEach(i => { const row = el(`<div class="srtrow" data-i="${i}"><span class="t">${esc(r.items[i].t)}</span><div class="seg" role="group" aria-label="${esc(r.items[i].t)}">${short.map((b, k) => `<button type="button" data-k="${k}" aria-pressed="${sv.s[i] === k}">${esc(b)}</button>`).join('')}</div></div>`);
        $$('button', row).forEach(b => b.addEventListener('click', () => { sv.s[i] = +b.dataset.k; ctx.save(); $$('button', row).forEach(x => x.setAttribute('aria-pressed', String(x === b))); lock.disabled = sv.s.some(v => v == null); })); box.append(row); });
      lock.disabled = sv.s.some(v => v == null);
      parts.push(el(`<h1 class="prompt">${esc(r.prompt)}</h1>`), B.showsHTML(), B.figHTML(), B.evHTML(), B.givenHTML(), hintsBlock(r, sv, ctx, draw), box);
      mount(parts); dock(lock); return;
    }
    parts.push(stamp(sv.r.score, cap(sv.r.hints), hintNote(sv)), el(`<h1 class="verdict">${esc(words(sv.r.pct))}.</h1>`), sortKey(r, sv.s), P('explain', esc(r.explain)), ...deepBlock(r), sourcesBlock(r));
    mount(parts); dock(button(ctx.nextLabel, ctx.next));
  }
  draw();
}
/* ---------------------------------------------------------------- match pairs
   Left column in a fixed shuffled order, right column in alphabetical or numerical order. The first open item on the left is ready:
   tap its partner on the right. Tap anything already matched to undo it. One right is what chance gives, so credit starts from two. */
const matchRight = r => r.pairs.map((_, i) => i).sort((a, b) => String(r.pairs[a][1]).localeCompare(String(r.pairs[b][1]), 'en', { numeric: true }));
function matchKey(r, m) {
  return el(`<ol class="ordkey mtkey">${r.pairs.map((p, i) => { const ok = m && m[i] === i, said = m && m[i] != null && !ok ? r.pairs[m[i]][1] : null; return `<li class="${!m || m[i] == null ? '' : ok ? 'ok' : 'off'}"><span class="k">${i + 1}</span><span class="t">${esc(p[0])}<small>${esc(p[1])}${p[2] ? ` · ${esc(p[2])}` : ''}</small></span>${said ? `<em>you: ${esc(said)}</em>` : ''}</li>`; }).join('')}</ol>`);
}
function matchUI(r, ctx) {
  const sv = ctx.sv; sv.h ??= 0; sv.m ??= r.pairs.map(() => null);
  const n = r.pairs.length, left = ordShown({ id: r.id, items: r.pairs }), right = matchRight(r), B = roundBits(r), good = m => m.filter((v, i) => v === i).length;
  let cur = left.find(i => sv.m[i] == null) ?? null;
  function commit() { const pct = matchPct(sv.m); sv.r = { id: r.id, mode: r.mode, score: Math.round(cap(sv.h) * pct), max: 100, hints: sv.h, detail: `${good(sv.m)} of ${n} matched`, pct }; ctx.commit(sv.r); chime(pct); draw(); }
  function draw() {
    const parts = [metaRow(ctx.left, MODES[r.mode].name + (r.subject ? ': ' + r.subject : ''), r.mode)];
    if (!sv.r) {
      const lock = button('Lock in matches', commit), box = el('<div class="mtc"><div class="col"></div><div class="col"></div></div>'), [cl, cr] = $$('.col', box);
      const paint = () => {
        cl.innerHTML = ''; cr.innerHTML = '';
        left.forEach((i, row) => { const b = el(`<button type="button" class="mt${cur === i ? ' sel' : ''}${sv.m[i] != null ? ' done' : ''}" data-l="${i}" aria-pressed="${cur === i}"><span class="k">${row + 1}</span><span class="t">${esc(r.pairs[i][0])}</span></button>`);
          b.addEventListener('click', () => { if (sv.m[i] != null) { sv.m[i] = null; ctx.save(); } cur = i; paint(); }); cl.append(b); });
        right.forEach(j => { const owner = sv.m.indexOf(j), b = el(`<button type="button" class="mt${owner >= 0 ? ' done' : ''}" data-r="${j}"><span class="k">${owner >= 0 ? left.indexOf(owner) + 1 : ''}</span><span class="t">${esc(r.pairs[j][1])}</span></button>`);
          b.addEventListener('click', () => { if (owner >= 0) { sv.m[owner] = null; cur = owner; } else if (cur != null) { sv.m[cur] = j; cur = left.find(i => sv.m[i] == null) ?? null; } ctx.save(); paint(); }); cr.append(b); });
        lock.disabled = sv.m.some(v => v == null);
      };
      paint();
      parts.push(el(`<h1 class="prompt">${esc(r.prompt)}</h1>`), B.showsHTML(), B.figHTML(), B.evHTML(), B.givenHTML(), hintsBlock(r, sv, ctx, draw), P('fine', 'The highlighted one on the left is ready: tap its partner on the right. Tap a matched one to undo it.'), box);
      mount(parts); dock(lock); return;
    }
    parts.push(stamp(sv.r.score, cap(sv.r.hints), hintNote(sv)), el(`<h1 class="verdict">${good(sv.m) === n ? 'All matched.' : `${good(sv.m)} of ${n} matched. The pairs:`}</h1>`), matchKey(r, sv.m), P('explain', esc(r.explain)), ...deepBlock(r), sourcesBlock(r));
    mount(parts); dock(button(ctx.nextLabel, ctx.next));
  }
  draw();
}
/* ---------------------------------------------------------------- tap the diagram
   The round's figure is an original drawing whose tappable parts carry data-z. Nothing is labeled until the reveal. */
function spotFigure(r, picked, done) {
  const box = el(`<div class="spot${done ? ' done' : ''}">${r.figure}</div>`);
  $$('[data-z]', box).forEach(z => { const k = z.dataset.z; if (!done) { z.setAttribute('role', 'button'); z.setAttribute('tabindex', '0'); z.setAttribute('aria-label', 'A part of the drawing'); } if (k === picked) z.classList.add(done ? (k === r.correct ? 'right' : 'wrong') : 'on'); if (done && k === r.correct) z.classList.add('right'); });
  return box;
}
function spotUI(r, ctx) {
  const sv = ctx.sv; sv.h ??= 0;
  function commit() { const ok = sv.g === r.correct; sv.r = { id: r.id, mode: r.mode, score: ok ? cap(sv.h) : 0, max: 100, hints: sv.h, detail: ok ? 'right' : 'missed', pct: ok ? 1 : 0 }; ctx.commit(sv.r); chime(sv.r.pct); draw(); }
  function draw() {
    const parts = [metaRow(ctx.left, MODES[r.mode].name + (r.subject ? ': ' + r.subject : ''), r.mode)], name = k => (r.zones.find(z => z.k === k) || {}).t || '';
    if (!sv.r) {
      const lock = button('Lock in answer', commit), fig = spotFigure(r, sv.g, false); lock.disabled = sv.g == null;
      const pick = z => { sv.g = z.dataset.z; ctx.save(); $$('[data-z]', fig).forEach(x => x.classList.toggle('on', x === z)); lock.disabled = false; };
      $$('[data-z]', fig).forEach(z => { z.addEventListener('click', () => pick(z)); z.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); pick(z); } }); });
      parts.push(el(`<h1 class="prompt">${esc(r.prompt)}</h1>`), hintsBlock(r, sv, ctx, draw), fig, P('fine', 'Tap a part of the drawing.'));
      mount(parts); dock(lock); return;
    }
    parts.push(stamp(sv.r.score, cap(sv.r.hints), hintNote(sv)), el(`<h1 class="verdict">${sv.r.pct ? 'Correct: ' : 'It was: '}${esc(name(r.correct))}</h1>`), ...(sv.r.pct || sv.g == null ? [] : [P('sub', `You tapped: <b>${esc(name(sv.g))}</b>`)]), spotFigure(r, sv.g, true),
      el(`<div class="card"><h3>${esc(r.partsTitle || 'The parts')}</h3><div class="parts">${r.zones.filter(z => z.en).map(z => `<span class="n">${esc(z.t)}</span> <span class="tr"></span> <span class="en">${esc(z.en)}</span>`).join('')}</div></div>`), P('explain', esc(r.explain)), ...deepBlock(r), sourcesBlock(r));
    mount(parts); dock(button(ctx.nextLabel, ctx.next));
  }
  draw();
}

/* ---------------------------------------------------------------- Close Enough */
function estUI(r, ctx) {
  const fmt = (v, d) => r.year ? String(Math.round(v)) : FMT(v, d);
  const sv = ctx.sv; sv.st ??= 0;
  const ans = r.answer(), inp = r.input, dg = r.digits ?? 0;
  const minus = t => String(t).replace('-', '−'), unit = t => r.unit === '%' || r.unit === '°' ? t + r.unit : r.unit ? `${t} ${r.unit}` : t;
  const show = v => inp.type === 'range' ? inp.buckets[v].label : unit(minus(fmt(v, Number.isInteger(v) ? 0 : 1)));
  function finish() {
    const p1 = estPct(r, sv.g1), revised = sv.g2 != null && sv.g2 !== sv.g1, p2 = revised ? 0.8 * estPct(r, sv.g2) : 0, pct = Math.max(p1, p2), used = revised && p2 > p1 ? sv.g2 : sv.g1;
    let detail;
    if (inp.type === 'range') { const bi = inp.buckets.findIndex(b => ans >= b.lo && ans < b.hi), d = Math.abs(used - bi); detail = d === 0 ? 'right range' : d === 1 ? 'one range off' : 'well off'; }
    else if (r.tol.abs) { const e = Math.abs(used - ans); detail = e < 0.5 ? 'dead on' : r.unit === '°' ? `${fmt(e, e < 10 ? 1 : 0)}° off` : `${fmt(e, e < 10 ? 1 : 0)} ${r.unit === '%' ? 'points' : r.unit} off`; }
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
      const MAGS = { thousand: 1e3, million: 1e6, billion: 1e9, trillion: 1e12 }, mag = MAGS[inp.unit];
      const spoken = (v, typed, u) => mag ? `${nice(v * mag)}${Math.abs(v * mag) >= 1000 ? ` (${bigWords(v * mag)})` : ''}` : u !== inp.unit && typed != null ? `${nice(typed)} ${uname(u)} = ${unit(nice(v))}` : unit(nice(v));
      const node = el(`<div style="display:flex;flex-direction:column;gap:8px"><div class="entry"><input id="est-${r.id}" inputmode="decimal" autocomplete="off" enterkeyhint="done" aria-label="Your estimate" value="${sv[key + 't'] != null ? esc(sv[key + 't']) : ''}"><div class="units" role="group" aria-label="Unit">${units.map(u => `<button type="button" class="chip" aria-pressed="${(sv[uk] || inp.unit) === u}" data-u="${u}">${esc(uname(u))}</button>`).join('')}</div></div><p class="reads" aria-live="polite"></p><p class="err" hidden>Enter a number, for example ${fmt(ans * 0.6, dg)} or ${fmt(ans * 1.7, dg)} ${esc(inp.unit)}.</p></div>`);
      const i = $('input', node), err = $('.err', node), says = $('.reads', node);
      // a bare number takes the selected unit; a count typed out in full (1,200,000) is read as that count whatever the unit chip says
      const read = quiet => {
        sv[key + 't'] = i.value; const typed = parseNumber(i.value, inp), u = sv[uk] || inp.unit, bare = /^[\d.,\s-]+$/.test(i.value.trim()); let v = typed;
        if (v != null && bare) { if (mag && Math.abs(v) >= 1e5) v /= mag; else if (u !== inp.unit) v *= inp.alt[u]; }
        sv[key] = v; err.hidden = v != null || !i.value.trim(); says.textContent = v == null || !isFinite(v) ? '' : 'Your answer: ' + spoken(v, bare ? typed : null, u); if (quiet !== true) changed();
      };
      if (sv[key + 't']) read(true);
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
    const parts = [metaRow(ctx.left, MODES[r.mode].name, r.mode)];
    const given = el(`<dl class="given">${r.given.map(([k, v]) => `<dt>${esc(k)}</dt><dd>${esc(v)}</dd>`).join('')}</dl>`);
    if (sv.st === 0) {
      const c = control('g1'), lock = button('Lock in estimate', () => { if (r.bench) { sv.st = 1; sv.g2 = null; sv.g2t = null; ctx.save(); sfx.pin(); draw(); } else finish(); });
      changed = () => { lock.disabled = !c.ready(); ctx.save(); }; lock.disabled = !c.ready();
      parts.push(el(`<h1 class="prompt">${esc(r.prompt)}</h1>`), given, c.node, P('sub', inp.type === 'number' ? (inp.units && inp.units.length > 1 ? 'Type a number and pick its unit. The line under the box shows how your answer will be read.' : 'Type a number. Close counts.') : inp.type === 'range' ? 'Pick the range you think it falls in.' : 'Close counts. The nearer you land, the more you score.'));
      mount(parts); dock(lock); return;
    }
    if (sv.st === 1) {
      const c = control('g2', inp.type === 'slider' ? sv.g1 : undefined);
      const keep = button(`Keep ${esc(show(sv.g1))}`, () => { sv.g2 = null; finish(); }, 'ghost'), rev = button('Lock in revised', finish);
      changed = () => { rev.disabled = !(c.ready() && sv.g2 !== sv.g1); ctx.save(); }; rev.disabled = !(c.ready() && sv.g2 != null && sv.g2 !== sv.g1);
      parts.push(el(`<h1 class="prompt">${esc(r.prompt)}</h1>`), given, P('hint', `<b>Second look.</b> ${esc(r.bench())}`), P('sub', `Your first estimate: <b>${esc(show(sv.g1))}</b>. You may revise once. A revised estimate scores at 80%, and the better of your two results counts.`), c.node);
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
const nice = v => (+Number(v).toPrecision(6)).toLocaleString('en-US', { maximumFractionDigits: 6 });
const bigWords = n => { for (const [w, m] of [['trillion', 1e12], ['billion', 1e9], ['million', 1e6], ['thousand', 1e3]]) if (Math.abs(n) >= m) return `${nice(+(n / m).toPrecision(4))} ${w}`; return nice(n); };
function numberLine(r, ans, sv) {
  const fmt = (v, d) => r.year ? String(Math.round(v)) : FMT(v, d);
  const inp = r.input, gs = [sv.g1, sv.g2].filter(v => v != null), lo = inp.type === 'slider' ? inp.min : Math.min(0, ...gs), hi = inp.type === 'slider' ? inp.max : Math.max(ans * 2, ...gs.map(g => g * 1.1));
  const X = v => 14 + clamp((v - lo) / (hi - lo), 0, 1) * 332, [full] = r.tol.rel ? [r.tol.rel[0] * Math.abs(ans)] : [r.tol.abs[0]];
  const revised = sv.g2 != null && sv.g2 !== sv.g1, dg = r.digits ?? 0;
  let s = `<rect class="band" x="${X(ans - full).toFixed(1)}" y="20" width="${(X(ans + full) - X(ans - full)).toFixed(1)}" height="20"/><path class="ax" d="M14,30H346M14,24V36M346,24V36"/><path class="a" d="M${X(ans).toFixed(1)},16V44"/>`;
  s += `<text x="${X(ans).toFixed(1)}" y="11" text-anchor="${X(ans) > 300 ? 'end' : X(ans) < 60 ? 'start' : 'middle'}">answer ${fmt(ans, dg).replace('-', '−')}</text>`;
  if (revised) s += `<circle class="g2" cx="${X(sv.g1).toFixed(1)}" cy="30" r="6"/>`;
  const g = revised ? sv.g2 : sv.g1; s += `<circle class="g" cx="${X(g).toFixed(1)}" cy="30" r="7"/><text x="${X(g).toFixed(1)}" y="58" text-anchor="${X(g) > 300 ? 'end' : X(g) < 60 ? 'start' : 'middle'}">you ${(g !== 0 && Math.abs(g) < 0.05 ? String(+g.toPrecision(2)) : fmt(g, Number.isInteger(g) ? 0 : 1)).replace('-', '−')}</text>`;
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
    const parts = [metaRow(ctx.left, MODES.exp.name + ': ' + r.subject, 'exp')];
    const st = sv.st;
    if (st === 0) {
      const lock = button('Lock in prediction', () => { sv.st = 1; ctx.save(); (sv.a1 === r.q1.correct ? sfx.good : sfx.miss)(); draw(); }); lock.disabled = sv.a1 == null;
      parts.push(el(`<div class="stage">${X.panel('setup')}</div>`), P('explain', esc(r.setup)), el(`<h1 class="prompt">${esc(r.q1.prompt)}</h1>`), choiceList(r.q1.choices, sv, () => { lock.disabled = false; ctx.save(); }, { key: 'a1', two: false }));
      mount(parts); dock(lock); return;
    }
    const ok1 = sv.a1 === r.q1.correct;
    if (st === 1) {
      const lock = button('Lock in prediction', () => { const ok2 = sv.a2 === r.q2.correct, sc = (ok1 ? 50 : 0) + (ok2 ? 50 : 0); sv.st = 2; sv.r = { id: r.id, mode: 'exp', score: sc, max: 100, hints: 0, detail: `${(ok1 ? 1 : 0) + (ok2 ? 1 : 0)} of 2`, pct: sc / 100 }; ctx.commit(sv.r); chime(sc / 100); draw(); }); lock.disabled = sv.a2 == null;
      parts.push(el(`<h1 class="verdict">${ok1 ? 'Correct: ' : 'It was: '}${esc(r.q1.choices[r.q1.correct])}.</h1>`), el(`<div class="pair stack">${fig('A')}</div>`), tones('A'), X.animate ? replay() : null, P('explain', esc(r.r1)));
      parts.push(el(`<p class="vary">${esc(r.vary)}</p>`), el(`<h1 class="prompt">${esc(r.q2.prompt)}</h1>`), choiceList(r.q2.choices, sv, () => { lock.disabled = false; ctx.save(); }, { key: 'a2', two: false }));
      mount(parts); dock(lock); queueMicrotask(play); wire(); return;
    }
    const ok2 = sv.a2 === r.q2.correct;
    parts.push(stamp(sv.r.score, 100, sv.r.detail + ' called'), el(`<h1 class="verdict">${ok2 ? 'Correct: ' : 'It was: '}${esc(r.q2.choices[r.q2.correct])}.</h1>`));
    parts.push(el(`<div class="pair${X.stack ? ' stack' : ''}">${fig('A', 'Before.')}${fig('B', 'After the change.')}</div>`), X.animate ? replay() : null);
    if (X.listen) { const lb = X.listenLabels || ['Before:', 'After the change:']; parts.push(P('fine', lb[0]), tones('A'), P('fine', lb[1]), tones('B')); }
    parts.push(P('explain', esc(r.r2)), el(`<ol class="notes"><li><span>→</span><div>${esc(r.friend)}</div></li></ol>`), ...deepBlock(r), P('fine', '<b>Assumes:</b> ' + esc(r.assumptions)), sourcesBlock(r));
    mount(parts); dock(button(ctx.nextLabel, ctx.next)); queueMicrotask(play); wire();
  }
  const replay = () => { const b = el('<button type="button" class="btn ghost small" style="align-self:flex-start">Run it again</button>'); b.addEventListener('click', play); return b; };
  draw();
}

/* ---------------------------------------------------------------- quick pin (endless trivia run only): a named city, straight onto the globe */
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
      parts.push(el(`<h1 class="prompt">${esc(r.prompt)}</h1>`), goalLine(r), host, hintsBlock(r, sv, ctx, draw));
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

/* ---------------------------------------------------------------- the endless trivia run
   Every question here is computed: city positions, distances and country areas from map data, and arithmetic from the numbers on screen.
   None of the written rounds is dealt, so the run never overlaps the daily. Each device keeps a record of what it has been asked,
   and nothing on that record is asked again. Nothing is lost by stopping: the run waits where you left it.
   The point of the run is the streak: rounds of 60 points or more in a row. A round under 60 sets it back to 0 and the run goes on.
   The questions climb with the streak, in three levels (quick.js: levelFor, LEVELS for geography, RATING for every other game), and
   drop back to Level 1 when the streak breaks. Every round screen says where the player stands, and every reveal says what happened. */
const SOLID = 60; // a round at or above this keeps the streak going
const LEVEL_AT = [0, 1, 2].map(l => { let k = 0; while (levelFor(k) < l) k++; return k; }), runLevel = k => levelFor(k || 0) + 1; // the streak at which each level begins: 0, 5, 15
const LEVEL_SAYS = ['Two-way choices, familiar names and one-step sums', 'Four options, closer calls and a step of working', 'Matching, ordering and estimates with little to lean on'];
const ladder = R => el(`<div class="ladder" role="group" aria-label="Streak ${R.streak || 0}, level ${runLevel(R.streak)} of 3, best streak ${S.best.streak || 0}"><span>Streak <b>${fmt(R.streak || 0)}</b></span><span>Level <b>${runLevel(R.streak)}</b> of 3</span><span>Best <b>${fmt(S.best.streak || 0)}</b></span></div>`);
function runDress() { // on every screen of a round: the strip under the round label, and after the answer a line on what the round did to the streak
  const R = S.run, meta = view.firstElementChild; if (!R || !meta || !meta.classList.contains('meta') || $('.ladder', view)) return;
  meta.insertAdjacentElement('afterend', ladder(R));
  const st = $('.stamp', view), c = R.cur && R.cur.st; if (!st || !c) return;
  const lv = runLevel(c.now), next = LEVEL_AT[lv], more = next ? `${next - c.now} more to Level ${lv + 1}.` : 'This is the top level.';
  const t = c.now ? (c.up ? `<b>Streak ${c.now}: Level ${lv}.</b> The questions get harder from here.` : `<b>Streak ${c.now}${c.best ? ', a new best' : ''}.</b> ${more}`)
    : c.was ? `<b>Streak over at ${c.was}.</b> A round under ${SOLID} points starts the count again from 0${runLevel(c.was) > 1 ? ', back on Level 1' : ''}.` : `<b>No streak yet.</b> A round of ${SOLID} points or more starts one.`;
  st.insertAdjacentElement('afterend', el(`<p class="speedline${c.now ? ' won' : ''}">${t}</p>`));
}
const ROTA = ['geo', 'hist', 'lang', 'ideas', 'sky', 'est', 'life', 'matter', 'exp', 'arts', 'logic', 'world', 'earth', 'built']; // Field Guide has written rounds only, so it is not in the endless trivia run // the endless trivia run takes the games strictly in turn, so each gets an equal share
const ASKED = new Set(S.asked);
function runDeal() {
  const R = S.run; let got = null;
  R.mc ??= {}; // how many questions each game has dealt in this run: within a game, the kinds of question also take turns
  for (let k = 0; k < ROTA.length && !got; k++) { const m = ROTA[(R.d + k) % ROTA.length]; got = nextScaled(m, ASKED, R.mc[m] || 0, R.recent || [], levelFor(R.streak || 0)); if (got) R.mc[m] = (R.mc[m] || 0) + 1; } // harder as the streak grows
  if (!got) { const id = `q:math:${QUICK.templates[R.d % QUICK.templates.length]}:${1 + Math.floor(Math.random() * 1e9)}`; got = { id, sig: id }; } // every family spent: unreachable in practice
  ASKED.add(got.sig); S.asked.push(got.sig);
  if (got.id.startsWith('q:math:')) R.recent = [...(R.recent || []).filter(x => !x.includes(':')), got.id.split(':')[2]].slice(-5); // spread the arithmetic types out
  R.d++; R.q = (R.q || 0) + 1; R.cur = { id: got.id, no: R.n + 1, sv: {} }; save();
}
// shown once, the first time the run is opened: the goal, how a streak grows and breaks, and the three levels
function runHowUI(back) {
  const going = S.run && S.run.n > 0, li = (b, t, d) => `<li><b>${b}</b><div><strong>${d}</strong><span>${t}</span></div></li>`;
  mount([tabs('home'), metaRow('Endless trivia run', 'How it works'), el('<h1 class="h1">Build the longest streak</h1>'),
    el(`<ul class="rules">${[`Each round is worth 100 points, and a hint costs ${HINT_COST}. A right answer after two hints is still a solid round, so use them.`, `A solid round, ${SOLID} points or more, adds 1 to your streak.`, `A round under ${SOLID} sets the streak back to 0. The run itself goes on for as long as you like.`, 'The longer the streak, the harder the questions. A broken streak starts again on Level 1.'].map(t => `<li>${esc(t)}</li>`).join('')}</ul>`),
    el(`<div class="card"><h3>Three levels</h3><ul class="lvls">${LEVEL_SAYS.map((t, i) => li(i + 1, esc(t), i ? `From a streak of ${LEVEL_AT[i]}` : `Streak 0 to ${LEVEL_AT[1] - 1}`)).join('')}</ul></div>`),
    P('fine', 'Your longest streak of the day goes on the Endless Trivia leaderboard. Stop whenever you like: the run waits where you left it, and no question comes round twice.')]);
  dock(button(back ? 'Back' : going ? 'Keep going' : 'Start the endless trivia run', () => { S.runHow = 1; save(); if (back) go('home'); else render(); }));
}
function runUI() {
  if (!S.run) S.run = { n: 0, d: 0, pts: 0, streak: 0, q: 0, recent: [], cur: null };
  const R = S.run;
  if (!R.cur || !getRound(R.cur.id)) runDeal();
  const r = getRound(R.cur.id); dress = runDress;
  play(r, { sv: R.cur.sv, left: `Endless trivia, round ${R.cur.no}`, save, nextLabel: 'Next round',
    commit: res => {
      R.n++; R.pts += res.score;
      const was = R.streak || 0, bestWas = S.best.streak || 0;
      if (res.score >= SOLID) { R.streak = was + 1; if (R.streak > S.best.streak) S.best.streak = R.streak; if (!R.day || R.day.k !== today()) R.day = { k: today(), best: 0 }; if (R.streak > R.day.best) { R.day.best = R.streak; queueScore('endless', today(), R.streak); } }
      else R.streak = 0;
      R.cur.st = { was, now: R.streak, up: runLevel(R.streak) > runLevel(was), best: R.streak > bestWas && bestWas > 0 }; // kept with the round, so a refresh on the reveal says the same thing
      if (R.cur.st.up) toast(`Level ${runLevel(R.streak)}: harder questions`, 2200);
      lifeRound(res); checkBadges(); save(); header();
    },
    next: () => { R.cur = null; save(); render(); } });
}
const bankSize = () => QUICK.count ? `More than ${fmt(Math.floor(QUICK.count.total / 1e5) * 1e5)}` : 'Thousands of';
function runCard() {
  const R = S.run, going = R && R.n > 0;
  const card = el(`<div class="today run"><p class="n">Endless Trivia Run</p><p><b>The goal: your longest streak.</b> A round of ${SOLID} points or more adds 1. A round under ${SOLID} sets it back to 0. The questions get harder at a streak of ${LEVEL_AT[1]}, and again at ${LEVEL_AT[2]}.</p></div>`);
  if (going) card.append(ladder(R));
  card.append(P('fine', going ? `${fmt(R.n)} round${R.n === 1 ? '' : 's'} so far, averaging ${fmt(R.pts / R.n)} points.` : `${bankSize()} computed questions across every game. None repeats, and none comes from the daily.`));
  card.append(button(going ? 'Keep going' : 'Start the endless trivia run', () => go('run')));
  if (S.runHow) { const how = el('<button type="button" class="report">How the endless trivia run works</button>'); how.addEventListener('click', () => { dress = null; runHowUI(true); }); card.append(how); } // the first screen again, for anyone who wants the three levels spelled out
  return card;
}

/* ---------------------------------------------------------------- tabs, the leaderboard and sharing */
function tabs(active) {
  const bar = el('<nav class="tabs" aria-label="Sections"></nav>');
  [['daily', 'Today'], ['home', 'Games'], ['board', 'Leaderboard']].forEach(([v, label]) => { const b = el(`<button type="button"${v === active ? ' aria-current="page"' : ''}>${label}</button>`); b.addEventListener('click', () => go(v)); bar.append(b); });
  if (!updateReady) return bar;
  const wrap = el('<div style="display:flex;flex-direction:column;gap:10px"></div>'), up = el('<button type="button" class="update">A new version of Daily Vibe is ready. Tap to load it.</button>'); up.addEventListener('click', () => freshLoad(newBuild || BUILD)); wrap.append(bar, up); return wrap;
}
const ord = n => { const v = n % 100, s = ['th', 'st', 'nd', 'rd']; return n + (s[(v - 20) % 10] || s[v] || s[0]); };
// days in a row with a finished daily trivia run, counting back from today (or from yesterday while today is still open)
const onTime = k => { const D = S.daily[k]; return !!(D && D.done && !D.late); };
function dayStreak() { let n = 0; const d = new Date(); if (!onTime(dayKey(d))) d.setDate(d.getDate() - 1); while (onTime(dayKey(d))) { n++; d.setDate(d.getDate() - 1); } return n; }
// a run as six characters: how full each of the five rounds was (0, 1 or 2) and whether the Final Clue was right. No answers in it.
const pattern = D => D.results.map(r => band(r.score)).join('') + (D.fin && D.fin.ok ? '1' : '0');
const okPattern = p => typeof p === 'string' && /^[0-2]{5}[01]$/.test(p);
const squares = p => okPattern(p) ? `<span class="sq" role="img" aria-label="Round by round: ${[...p.slice(0, 5)].map(c => ['missed', 'partly', 'solid'][c]).join(', ')}; Final Clue ${p[5] === '1' ? 'right' : 'wrong'}">${[...p.slice(0, 5)].map(c => `<i class="b${c}"></i>`).join('')}<i class="fin b${p[5] === '1' ? 2 : 0}"></i></span>` : '';
function nextRunIn() { const now = new Date(), m = Math.max(1, Math.round((new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1) - now) / 60000)); return m >= 60 ? `${Math.floor(m / 60)} h ${m % 60} min` : `${m} min`; }
function copyText(t, done = 'Copied') {
  const fallback = () => { const ta = el('<textarea readonly style="position:fixed;left:-999px;top:0"></textarea>'); ta.value = t; document.body.append(ta); ta.select(); let ok = false; try { ok = document.execCommand('copy'); } catch (e) { /* ignore */ } ta.remove(); toast(ok ? done : 'Could not copy here. Select the text and copy it.'); };
  if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(t).then(() => toast(done), fallback); else fallback();
}

// scores wait in a small outbox until they reach the database, so a dead connection loses nothing
/* ---------------------------------------------------------------- found again by name
   Browser storage is not a safe place to be the only copy: two players' phones came back as strangers every day, because each shared
   link they opened landed in a browser with nothing saved. So a named player's progress is also kept with the leaderboard, and a
   browser that types that name and says "that is me" gets it back: the same place on the board, the streak, the badges, and today's
   run if it has been played. There is no password. The name is the key. */
const slim = () => { const c = JSON.parse(JSON.stringify(S)); delete c.free; delete c.join; delete c.place; delete c.late; c.view = 'home'; if (JSON.stringify(c).length > 220000) delete c.asked; return c; };
function syncSoon() { if (!boardOn() || !S.name) return; syncDirty = true; clearTimeout(syncT); syncT = setTimeout(() => syncNow(), Math.max(4000, 20000 - (Date.now() - syncAt))); } // after a pause, and no more often than every 20 seconds
function syncNow(now) {
  if (!boardOn() || !S.name || !(syncDirty || now)) return Promise.resolve();
  if (syncing) { if (now) syncing.then(() => syncNow(true)); return syncing; }
  clearTimeout(syncT); syncDirty = false; syncAt = Date.now();
  return syncing = saveProgress(S.dev, S.name, slim(), S.rev)
    .then(x => { if (!x) return; if (x.stale && x.payload) { adopt(x.payload, x.rev); syncDirty = true; setTimeout(() => syncNow(), 600); } else if (x.rev) { S.rev = x.rev; store.save(); } })
    .catch(() => { /* offline, or a database without saves: the browser's own copy carries on */ }).finally(() => { syncing = null; });
}
// Two browsers on one phone can hold the same player. What each has done is kept: a finished day beats an unfinished one, counters take
// the larger figure, and lists are joined. Everything about this visit (the screen, the sound setting, scores waiting to be sent) stays.
const later = (a, b) => (String(a || '') >= String(b || '') ? a : b);
function mergeState(T) {
  if (!T || typeof T !== 'object' || typeof T.daily !== 'object') return false;
  let changedToday = false; const k0 = today();
  for (const [k, t] of Object.entries(T.daily || {})) { const m = S.daily[k]; if (!t || !Array.isArray(t.rounds)) continue; if (!m || (!m.done && (t.done || (t.idx || 0) > (m.idx || 0)))) { S.daily[k] = t; if (k === k0) changedToday = true; } }
  const keys = Object.keys(S.daily).sort(); while (keys.length > 60) delete S.daily[keys.shift()];
  if (T.puz && typeof T.puz === 'object') { S.puz ||= {}; for (const [k, t] of Object.entries(T.puz)) { const m = S.puz[k]; if (!t || !Array.isArray(t.res)) continue; if (!m || (!m.done && (t.done || (t.idx || 0) > (m.idx || 0)))) { S.puz[k] = t; if (k === k0) changedToday = true; } } }
  if (T.life && typeof T.life === 'object') { const L = S.life ||= { games: {} }, theirsLater = String(T.life.sl || '') > String(L.sl || '');
    for (const [f, v] of Object.entries(T.life)) { if (f === 'games') continue; if (typeof v === 'number') L[f] = f === 'sn' ? (theirsLater ? v : String(T.life.sl || '') === String(L.sl || '') ? Math.max(L[f] || 0, v) : L[f] || 0) : Math.max(L[f] || 0, v); else if (typeof v === 'string') L[f] = later(L[f], v); }
    L.games ||= {}; for (const [g, v] of Object.entries(T.life.games || {})) L.games[g] = Math.max(L.games[g] || 0, v || 0); }
  for (const [b, when] of Object.entries(T.badges || {})) if (!S.badges[b]) S.badges[b] = when;
  for (const [m, list] of Object.entries(T.seen || {})) S.seen[m] = [...new Set([...(S.seen[m] || []), ...(Array.isArray(list) ? list : [])])];
  if (Array.isArray(T.asked)) for (const sig of T.asked) if (!ASKED.has(sig)) { ASKED.add(sig); S.asked.push(sig); }
  if (T.best && typeof T.best.streak === 'number') S.best.streak = Math.max(S.best.streak || 0, T.best.streak);
  if (!S.run && T.run) S.run = T.run;
  for (const g of T.groups || []) if (g && g.code && !S.groups.some(x => x.code === g.code)) S.groups.push(g);
  S.how = Math.max(S.how || 0, T.how || 0); S.runHow = Math.max(S.runHow || 0, T.runHow || 0); if (T.fn) { S.fn ||= {}; for (const [m, n] of Object.entries(T.fn)) S.fn[m] = Math.max(S.fn[m] || 0, n || 0); }
  if (T.played) noteRuns(Object.entries(T.played).map(([day, v]) => ({ day, ...v })));
  return changedToday;
}
const inRound = () => { const v = S.view || 'daily', D = S.daily[today()]; return v === 'run' || v === 'puz' || v.startsWith('free:') || v === 'late' || (v === 'daily' && D && !D.done && (D.idx > 0 || D.go || (D.cur && (D.cur.r || D.cur.h)))); };
function adopt(payload, rev) { const today2 = mergeState(payload); S.rev = rev; store.save(); if (today2 || !inRound()) render(); }
// Days this player already has on the board that this browser did not see being played. Such a day is not offered again.
function noteRuns(runs) {
  let changed = false; S.played ||= {};
  for (const r of Array.isArray(runs) ? runs : []) { if (!r || !/^\d{4}-\d\d-\d\d$/.test(String(r.day)) || typeof r.score !== 'number') continue; const d = S.daily[r.day];
    if (d && d.done && !d.late) { if (S.played[r.day]) { delete S.played[r.day]; changed = true; } continue; }
    if (!S.played[r.day] || S.played[r.day].score !== r.score) { S.played[r.day] = { score: r.score, ...(r.detail ? { detail: r.detail } : {}) }; changed = true; } }
  return changed;
}
// when the game opens: has another browser holding this player saved since, and is today already on the board?
function pullNow() {
  if (!boardOn() || !S.name) return Promise.resolve();
  return pullProgress(S.dev, S.rev).then(x => { if (!x) return; const had = !!(S.played && S.played[today()]); let again = noteRuns(x.runs);
    if (x.payload) { const t = mergeState(x.payload); S.rev = x.rev; again = again || t || !inRound(); } else if (x.rev > (S.rev || 0)) S.rev = x.rev;
    store.save(); if (again && (!inRound() || had !== !!(S.played && S.played[today()]) || (S.daily[today()] && S.daily[today()].done))) render(); }).catch(() => { /* offline: play from this browser's copy */ });
}
// "That is me": this browser carries on as the named player
function becomePlayer(p, to) {
  const played = {}; for (const r of p.runs || []) if (r && r.day && typeof r.score === 'number') played[r.day] = { score: r.score, ...(r.detail ? { detail: r.detail } : {}) };
  const keep = { mute: S.mute, calm: S.calm, a2hs: S.a2hs, a2hsUntil: S.a2hsUntil };
  if (p.payload && typeof p.payload === 'object' && typeof p.payload.daily === 'object') {
    for (const k of Object.keys(played)) if (p.payload.daily[k] && p.payload.daily[k].done && !p.payload.daily[k].late) delete played[k];
    const next = { ...p.payload, ...keep, name: p.name, dev: p.device, rev: p.rev || 0, played: { ...(p.payload.played || {}), ...played }, how: 1, view: to === 'late' ? 'daily' : to, day: today(), free: null, out: [], v: 1 };
    try { localStorage.setItem(KEY, JSON.stringify(next)); location.reload(); return; } catch (e) { /* no storage: carry on in memory */ }
    Object.keys(S).forEach(k => { delete S[k]; }); Object.assign(S, next); S.seen ||= {}; Object.keys(MODES).forEach(m => { S.seen[m] ??= []; }); S.asked ||= []; S.groups ||= []; S.sent ||= {}; S.badges ||= {}; S.best ||= { streak: 0 };
  } else { S.name = p.name; S.dev = p.device; S.rev = p.rev || 0; S.played = played; S.how = 1; }
  store.save(); render();
}

function queueScore(mode, day, score, detail) {
  if (!S.name) return;
  S.out = S.out.filter(e => !(e.mode === mode && e.day === day)); S.out.push({ mode, day, score, ...(detail ? { detail } : {}) }); save(); flushScores();
}
let flushing = null;
function flushScores() {
  if (flushing) return flushing; // one already under way: wait for it, so the caller sees the board with this score on it
  if (!boardOn() || !S.name || !S.out.length) return Promise.resolve();
  return flushing = sendScores().finally(() => { flushing = null; });
}
async function sendScores() {
  for (const e of S.out.slice()) {
    try { await postScore({ ...e, name: S.name, device: S.dev }); S.sent[e.day + '|' + e.mode] = e.score; S.out = S.out.filter(x => !(x.mode === e.mode && x.day === e.day && x.score === e.score)); save(); }
    catch (x) {
      if (/name not allowed|name required/.test(x.reason || '')) { const taken = /another player/.test(x.reason || ''); S.name = ''; save(); toast(taken ? 'That name belongs to another player. Pick another.' : 'That name is not allowed on the leaderboard. Pick another.', taken ? 3200 : 1800); render(); return; }
      if (/does not match|out of range|unknown board/.test(x.reason || '')) { S.out = S.out.filter(q => q !== e && !(q.mode === e.mode && q.day === e.day)); save(); continue; } // it can never be accepted: stop resending it
      break; // no connection, or the board is busy: try again on the next visit
    }
  }
}
// everything from today that is worth posting, for a player who has just picked a name
function queueToday() {
  const D = S.daily[today()]; if (D && D.done) queueScore('daily', today(), D.total, pattern(D));
  if (S.run && S.run.day && S.run.day.k === today() && S.run.day.best > 0) queueScore('endless', today(), S.run.day.best);
}
// where this player stands in a fetched board: { rank, total, ahead } or null
function placeIn(data, mine) {
  const i = S.name && mine != null ? data.findIndex(e => e.name === S.name && e.score === mine) : -1; if (i < 0) return null;
  const rank = data.filter(e => e.score > mine).length + 1, total = data.length;
  return { rank, total, ahead: total >= 5 ? Math.round((total - rank) / (total - 1) * 100) : null };
}

/* The top three as peaks on one ridge, drawn to scale: the height of each summit is its score. */
let ridgeN = 0;
function ridge(top, meIdx, mode) {
  const W = 360, base = 150, maxH = 104, peak = Math.max(...top.map(e => e.score), 1), id = 'rg' + (++ridgeN);
  const axis = mode !== 'endless' ? Math.max(500, Math.ceil(peak / 250) * 250) : Math.max(4, Math.ceil(peak / 4) * 4), y = s => base - s / axis * maxH;
  const slots = top.length >= 3 ? [[1, 80], [0, 180], [2, 284]] : top.length === 2 ? [[0, 124], [1, 244]] : [[0, 180]]; // second, first, third from left to right
  const P = slots.map(([i, x]) => ({ i, x, y: y(top[i].score), e: top[i] })), pts = [];
  P.forEach((p, k) => {
    const h = base - p.y, left = k === 0 ? [Math.max(4, p.x - h * 0.95 - 26), base] : null, right = k === P.length - 1 ? [Math.min(W - 4, p.x + h * 0.95 + 26), base] : null;
    if (left) pts.push(left);
    pts.push([p.x - h * 0.3 - 8, p.y + h * 0.42], [p.x - 9, p.y + 9], [p.x, p.y], [p.x + 11, p.y + 12], [p.x + h * 0.34 + 8, p.y + h * 0.46]);
    if (right) pts.push(right); else { const q = P[k + 1], v = base - Math.min(h, base - q.y) * 0.34; pts.push([(p.x + q.x) / 2, v]); }
  });
  const d = 'M' + pts.map(p => p.map(v => v.toFixed(1)).join(',')).join('L') + 'Z';
  const facets = P.map(p => { const h = base - p.y; return `<path d="M${p.x},${p.y.toFixed(1)}L${(p.x + 11).toFixed(1)},${(p.y + 12).toFixed(1)}L${(p.x + h * 0.34 + 8).toFixed(1)},${(p.y + h * 0.46).toFixed(1)}L${(p.x + h * 0.7 + 40).toFixed(1)},${base}L${(p.x + 4).toFixed(1)},${base}Z"/>`; }).join('');
  const lines = [0.5, 1].map(f => `<path class="rg-ax" d="M12,${y(axis * f).toFixed(1)}H${W - 12}"/><text class="rg-axt" x="${W - 12}" y="${(y(axis * f) - 4).toFixed(1)}" text-anchor="end">${fmt(axis * f)}</text>`).join('');
  const short = s => s.length > 13 ? s.slice(0, 12) + '…' : s;
  const marks = P.map(p => `<g class="rg-f${p.i === 0 ? ' first' : ''}"><path class="pole" d="M${p.x},${p.y.toFixed(1)}v-17"/><path class="flag" d="M${p.x},${(p.y - 17).toFixed(1)}l13,4.5l-13,4.5z"/><text class="rg-s" x="${p.x}" y="${(p.y - 24).toFixed(1)}" text-anchor="middle">${fmt(p.e.score)}</text></g>`
    + `<text class="rg-n${p.i === meIdx ? ' me' : ''}" x="${p.x}" y="${base + 19}" text-anchor="middle">${esc(short(p.e.name))}</text><text class="rg-r" x="${p.x}" y="${base + 36}" text-anchor="middle">${ord(p.i + 1)}${p.i === meIdx ? ', you' : ''}</text>`).join('');
  const alt = top.map((e, i) => `${ord(i + 1)}: ${e.name}, ${fmt(e.score)}`).join('; ');
  return el(`<svg class="ridge" viewBox="0 0 ${W} 196" role="img" aria-label="${esc('Top of the board. ' + alt)}"><rect class="rg-bg" width="${W}" height="196" rx="10"/>${lines}<clipPath id="${id}"><path d="${d}"/></clipPath><g class="rg-m"><path class="rg-land" d="${d}"/><g class="rg-shade" clip-path="url(#${id})">${facets}</g></g><path class="rg-base" d="M12,${base}H${W - 12}"/>${marks}</svg>`);
}

/* A picture to share: drawn on a canvas so it can go straight to the phone's share sheet. */
function drawCard(o) {
  const W = 1080, H = 1350, c = document.createElement('canvas'); c.width = W; c.height = H; const x = c.getContext('2d');
  const INK = '#07120e', SHEET = '#e8f0ea', GOLD = '#e6c36a', CY = '#4de8ff', LAND = '#12402f', SHADE = '#0b2d21', MAG = '#ff4fa3', DIM = '#9db8ab', RULE = '#123226';
  const DISP = '"Marcellus", Georgia, serif', UI = '"Exo 2", system-ui, sans-serif';
  const T = (t, px, py, font, fill, align = 'left') => { x.font = font; x.fillStyle = fill; x.textAlign = align; x.fillText(t, px, py); };
  x.fillStyle = INK; x.fillRect(0, 0, W, H);
  { const O = { w: W, h: H, seed: 11, hills: 9, step: 18, levels: 14 }, P = pathsOf(isolines(land(O), O)); // contour lines: the same generator as the page background
    x.strokeStyle = 'rgba(230,195,106,.1)'; x.lineWidth = 2.2; x.stroke(new Path2D(P.reg)); x.strokeStyle = 'rgba(230,195,106,.2)'; x.lineWidth = 3; x.stroke(new Path2D(P.idx)); }
  T('Daily Vibe', 84, 152, `400 70px ${DISP}`, GOLD); T(o.tag, W - 84, 152, `600 40px ${UI}`, DIM, 'right');
  x.fillStyle = GOLD; x.fillRect(84, 186, 96, 3); x.fillStyle = CY; x.fillRect(190, 186, 44, 3);
  if (o.list) {
    T(o.title, 84, 300, `400 56px ${DISP}`, SHEET);
    o.list.forEach((e, i) => { const yy = 430 + i * 128;
      if (e.me) { x.fillStyle = '#12313a'; x.fillRect(60, yy - 78, W - 120, 112); x.fillStyle = MAG; x.fillRect(60, yy - 78, 10, 112); }
      T(String(e.rank), 104, yy, `400 66px ${DISP}`, e.rank === 1 ? MAG : GOLD); T(e.name.length > 17 ? e.name.slice(0, 16) + '…' : e.name, 210, yy - 4, `600 52px ${UI}`, SHEET); T(fmt(e.score), W - 96, yy, `400 66px ${DISP}`, SHEET, 'right'); });
    if (o.foot) T(o.foot, 84, 430 + o.list.length * 128 + 10, `600 40px ${UI}`, DIM);
  } else {
    T(o.big, W / 2, 620, `400 ${o.big.length > 4 ? 250 : 310}px ${DISP}`, GOLD, 'center'); T(o.bigLabel, W / 2, 704, `600 46px ${UI}`, DIM, 'center');
    if (okPattern(o.pattern)) { // five squares and the Final Clue's diamond
      const s = 104, gap = 26, total = 5 * (s + gap) + s, x0 = (W - total) / 2, y0 = 780;
      [...o.pattern.slice(0, 5)].forEach((ch, i) => { const px = x0 + i * (s + gap); x.fillStyle = GOLD; if (ch === '2') x.fillRect(px, y0, s, s); else if (ch === '1') x.fillRect(px, y0, s / 2, s); x.lineWidth = 6; x.strokeStyle = GOLD; x.strokeRect(px + 3, y0 + 3, s - 6, s - 6); });
      const cx = x0 + 5 * (s + gap) + s / 2, cy = y0 + s / 2, r = s * 0.52; x.beginPath(); x.moveTo(cx, cy - r); x.lineTo(cx + r, cy); x.lineTo(cx, cy + r); x.lineTo(cx - r, cy); x.closePath(); x.lineWidth = 6; x.strokeStyle = MAG; x.stroke(); if (o.pattern[5] === '1') { x.fillStyle = MAG; x.fill(); }
    }
    (o.lines || []).forEach((t, i) => T(t, W / 2, (okPattern(o.pattern) ? 1000 : 840) + i * 64, `600 46px ${UI}`, i ? DIM : SHEET, 'center'));
  }
  // a ridge along the bottom, with the address on it
  const R = [[0, 1212], [150, 1168], [300, 1224], [470, 1138], [610, 1208], [760, 1158], [930, 1228], [1080, 1178]];
  x.fillStyle = LAND; x.beginPath(); x.moveTo(0, H); R.forEach(p => x.lineTo(p[0], p[1])); x.lineTo(W, H); x.closePath(); x.fill();
  x.fillStyle = SHADE; [[470, 1138, 610, 1208], [150, 1168, 300, 1224], [760, 1158, 930, 1228]].forEach(([ax, ay, bx, by]) => { x.beginPath(); x.moveTo(ax, ay); x.lineTo(bx, by); x.lineTo(ax + 30, H); x.lineTo(ax - 10, H); x.closePath(); x.fill(); });
  x.fillStyle = LAND; x.fillRect(0, 1262, W, H - 1262); x.strokeStyle = CY; x.lineWidth = 3; x.beginPath(); R.forEach((p, k) => (k ? x.lineTo(p[0], p[1]) : x.moveTo(p[0], p[1]))); x.stroke();
  T(o.site, W / 2, 1314, `600 36px ${UI}`, SHEET, 'center');
  return c;
}
// show the picture full-screen with a share button; where the phone cannot share a picture, share or copy the text
function showCard(o, text, label, link, better) {
  $$('.cardview').forEach(n => n.remove());
  const wrap = el(`<div class="cardview" role="dialog" aria-modal="true" aria-label="${esc(label)}"><div class="cardimg"></div><div class="cardbtns"></div></div>`); document.body.append(wrap);
  const fonts = document.fonts && document.fonts.load ? Promise.all([document.fonts.load('400 100px "Marcellus"'), document.fonts.load('600 40px "Exo 2"')]).catch(() => {}) : Promise.resolve();
  let file = null;
  fonts.then(() => { if (!wrap.isConnected) return; const c = drawCard(o); c.setAttribute('role', 'img'); c.setAttribute('aria-label', label + '. ' + text.replace(/\n/g, '. ')); $('.cardimg', wrap).append(c); if (c.toBlob) c.toBlob(b => { if (b) try { file = new File([b], 'daily-vibe.png', { type: 'image/png' }); } catch (e) { /* no File here */ } }, 'image/png'); });
  // One message, one bubble. The link on its own arrives as a single tappable card (for a daily result, a card with the score on it).
  // The picture on its own is for saving, or for places where a link is not wanted.
  const canShare = !!navigator.share; let url = link || SITE || '';
  if (better) better.then(u => { if (u && wrap.isConnected) url = u; }).catch(() => { /* the plain link still works */ }); // the fuller card's link, as soon as it is ready
  const share = button(canShare ? 'Share' : url ? 'Copy link' : 'Copy to share', () => {
    if (!canShare) return copyText(url || text, url ? 'Link copied. Paste it anywhere.' : 'Copied. Paste it anywhere.');
    navigator.share(url ? { url } : { text }).catch(() => {});
  });
  const pic = button('Picture', () => { if (file) navigator.share({ files: [file] }).catch(() => {}); }, 'ghost');
  const copy = button('Copy text', () => copyText(text), 'ghost'), close = button('Close', () => wrap.remove(), 'ghost');
  const sharesFiles = () => { try { return !!(file && canShare && navigator.canShare && navigator.canShare({ files: [file] })); } catch (e) { return false; } };
  pic.hidden = true; const t = setInterval(() => { if (!wrap.isConnected) return clearInterval(t); if (file) { pic.hidden = !sharesFiles(); clearInterval(t); } }, 150);
  if (url) wrap.insertBefore(el(`<p class="cardhint">${canShare ? 'Share sends one link. It arrives as a single card' : 'The link opens as a card'}${link ? ' with your score and each round on it' : ''}, and a tap opens the game.</p>`), $('.cardbtns', wrap));
  $('.cardbtns', wrap).append(share, pic, copy, close); close.focus();
}
const siteShort = () => (SITE || 'Daily Vibe').replace(/^https?:\/\//, '').replace(/\/$/, '');
// Sharing a daily result is one tap: it sends one link, which arrives as a card with the score, the squares and each round on it.
// That card is drawn from numbers registered with the leaderboard database, so the link is prepared as soon as the result is on screen
// (the share sheet has to open in the same tap, with no waiting), and the share button is held back for the moment that takes
// (shareGate). If the numbers cannot be registered, or there is no database, the link is the plain score card.
const SHARING = new Map(), sleep = ms => new Promise(f => setTimeout(f, ms));
const shareWanted = D => !!(SITE && boardOn() && D && D.done && D.results.length === 5 && !(D.sc && D.scv === 2)); // scv 2: registered with each round's speed bonus
function prepShare(D, place) {
  const k = Object.keys(S.daily).find(q => S.daily[q] === D);
  if (!k || !shareWanted(D)) return Promise.resolve();
  if (SHARING.has(k)) return SHARING.get(k);
  const total = clamp(Math.round(D.total), 0, 1500), rounds = D.results.map(r => r.score), bonus = D.results.reduce((a, r) => a + (r.bonus || 0), 0);
  const going = newShare({ p_device: S.dev, p_day: k, p_n: D.n, p_total: total, p_rounds: rounds, p_bonus: bonus, p_fin: total - rounds.reduce((a, b) => a + b, 0) - bonus, p_detail: pattern(D),
    p_rank: place ? place.rank : null, p_of: place ? place.total : null, p_streak: D.late ? 0 : dayStreak(), p_late: !!D.late, p_bonuses: D.results.map(r => r.bonus || 0) })
    .then(code => { if (Number.isInteger(code)) { D.sc = `${code}/?k=${Math.random().toString(36).slice(2, 8)}`; D.scv = 2; save(); } }).catch(() => { /* the plain link still works */ }).finally(() => SHARING.delete(k));
  SHARING.set(k, going); return going;
}
// A share button waits for its card: it is held, saying so, until the link is ready. It opens anyway after six seconds, with the
// plain score link, so a slow or missing connection never takes sharing away.
function shareGate(btn, D, ready) {
  if (!shareWanted(D)) return; const label = btn.textContent; let open = false;
  const done = () => { if (open) return; open = true; btn.disabled = false; btn.textContent = label; btn.removeAttribute('aria-busy'); };
  btn.disabled = true; btn.textContent = 'Preparing your card…'; btn.setAttribute('aria-busy', 'true');
  ready.then(done, done); setTimeout(done, 6000);
}
function shareResult(D, place) {
  const total = clamp(Math.round(D.total), 0, 1500), url = SITE ? (D.sc ? `${SITE}c/${D.sc}` : `${SITE}s/${total}/`) : '';
  if (!url) return shareCard(D, place); // a copy with no public address: the picture and the text are what can be shared
  if (navigator.share) navigator.share({ url }).catch(() => { /* closed without sending */ });
  else copyText(url, 'Link copied. Paste it into a message.');
  prepShare(D, place);
}
// the other ways: a picture to save or send, and the text
function shareCard(D, place) {
  const k = Object.keys(S.daily).find(q => S.daily[q] === D), streak = dayStreak(), [yy, mm, dd] = k.split('-').map(Number);
  const lines = [...(D.late ? ['Played late, for practice'] : []), ...(place ? [`${ord(place.rank)} of ${place.total} on the day’s board`] : []), ...(streak >= 2 && !D.late ? [`${streak}-day streak`] : [])];
  const total = clamp(Math.round(D.total), 0, 1500);
  showCard({ tag: `№ ${D.n}`, big: fmt(D.total), bigLabel: `points on ${dayLabel(new Date(yy, mm - 1, dd))}`, pattern: pattern(D), lines, site: siteShort() }, shareText(D, place), `Result card for Daily number ${D.n}`, SITE ? (D.sc ? `${SITE}c/${D.sc}` : `${SITE}s/${total}/`) : '', null);
}

// After a first finished run, in a browser tab: how to keep the game one tap away. Shown until dismissed, never when already installed.
/* Add to Home Screen. A web page cannot open that sheet itself on an iPhone, so the card leads to the exact steps for the browser in
   use. Where the browser offers its own install prompt (Chrome on Android and on a computer), a button uses it. */
let INSTALL = null; window.addEventListener('beforeinstallprompt', e => { e.preventDefault(); INSTALL = e; });
const isInstalled = () => !!((window.matchMedia && matchMedia('(display-mode: standalone)').matches) || navigator.standalone);
const SHAREGLYPH = '<svg class="glyph" viewBox="0 0 24 24" role="img" aria-label="a square with an arrow pointing up"><path d="M12 15V3.5M7.5 7.5 12 3l4.5 4.5M8 10.5H5.5v10h13v-10H16" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"/></svg>';
function a2hsSteps() {
  const ua = navigator.userAgent, ios = /iPhone|iPad|iPod/.test(ua) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  const add = 'Scroll down the list and tap <b>Add to Home Screen</b>.', done = 'Tap <b>Add</b>. The gold DV icon appears on your Home Screen.';
  if (ios && /CriOS/.test(ua)) return ['In Chrome on your iPhone', [`Tap the share icon ${SHAREGLYPH} at the end of the address bar.`, add, done]];
  if (ios && /FxiOS|EdgiOS|OPiOS/.test(ua)) return ['In this browser on your iPhone', [`Open the browser’s menu and tap <b>Share</b> ${SHAREGLYPH}.`, add, done]];
  if (ios) return ['In Safari on your iPhone', [`Tap the share icon ${SHAREGLYPH} in the toolbar. If it is not showing, tap <b>•••</b> first.`, add, done]];
  if (/Android/.test(ua)) return ['On your Android phone', ['Open the browser’s menu: the three dots at the top right.', 'Tap <b>Add to Home screen</b> or <b>Install app</b>.', 'Confirm. The gold DV icon appears on your Home screen.']];
  return ['On a computer', ['Open the browser’s menu.', 'Choose <b>Install Daily Vibe</b>, <b>Add to Dock</b> or <b>Create shortcut</b>, whichever your browser offers.']];
}
function a2hsUI() {
  const [where, steps] = a2hsSteps(), ios = /iPhone|iPad|iPod/.test(navigator.userAgent);
  const parts = [tabs('home'), el('<h1 class="h1">Add to Home Screen</h1>'),
    el('<div class="a2hs"><img src="apple-touch-icon.png" alt="The Daily Vibe icon: the letters DV in gold" width="76" height="76"><p class="explain">Daily Vibe gets its own icon and opens full screen, like an app. A website cannot add itself, so it takes three taps in your browser.</p></div>'),
    el(`<section class="card"><h3>${esc(where)}</h3><ol class="steps">${steps.map(s => `<li><div>${s}</div></li>`).join('')}</ol>${ios ? '<p class="fine">No “Add to Home Screen” in the list? Scroll to the bottom of it, tap Edit Actions, and switch it on.</p>' : ''}</section>`)];
  if (isInstalled()) parts.splice(2, 0, P('fine', 'You are using the Home Screen app right now.'));
  mount(parts);
  const btns = [button('Done', () => { S.a2hs = 1; S.a2hsUntil = dayNo() + 30; save(); render(); })];
  if (INSTALL) btns.unshift(button('Install now', () => { const p = INSTALL; INSTALL = null; p.prompt(); S.a2hs = 1; S.a2hsUntil = dayNo() + 30; save(); }, 'ghost'));
  dock(...btns);
}
// The card is offered at the top of the first screen, the Games tab and the Personal section, and again on a finished run, to anyone
// who is not already in the Home Screen app. "Not now" puts it away for three days; saying the steps are done, for thirty.
const a2hsDue = () => !isInstalled() && !((S.a2hsUntil || 0) > dayNo());
function installNudge(top) {
  if (!a2hsDue()) return null;
  if (top === 'bar') { // one line, for the top of the first screen, where the name box must stay in view
    const bar = el('<section class="a2hsbar" aria-label="Add Daily Vibe to your Home Screen"><img src="apple-touch-icon.png" alt="" width="40" height="40"><p><b>Add Daily Vibe to your Home Screen</b><span>One tap to open, and your name and streak stay on this phone.</span></p></section>');
    bar.append(button('How', () => { a2hsUI(); header(); }, 'small')); return bar; }
  const box = el(`<section class="card nudge${top ? ' top' : ''}" aria-label="Add Daily Vibe to your Home Screen"><div class="a2hs"><img src="apple-touch-icon.png" alt="" width="56" height="56"><div><h3>Add Daily Vibe to your Home Screen</h3><p class="explain">One tap to open, full screen, and your name, streak and badges stay on this phone.</p></div></div></section>`);
  const row = el('<div class="row"></div>'); row.append(button('Show me how', () => { a2hsUI(); header(); }, 'small'), button('Not now', () => { S.a2hsUntil = dayNo() + 3; save(); box.remove(); }, 'ghost small')); box.append(row);
  return box;
}

/* ---------------------------------------------------------------- your stats: worked out from the daily trivia runs saved on this device */
function statsUI() {
  const days = Object.entries(S.daily).filter(([, d]) => d.results && d.results.length).sort((a, b) => a[0] < b[0] ? -1 : 1), G = {}, tiers = {}, miss = []; let rounds = 0, pts = 0, clock = 0, timed = 0, finR = 0, finN = 0, wagered = 0, held = 0;
  for (const [k, d] of days) {
    d.results.forEach((r, i) => { const g = gameOf(r.mode), o = G[g] ||= { n: 0, pts: 0, solid: 0 }; o.n++; o.pts += r.score; if (r.score >= SOLID) o.solid++; rounds++; pts += r.score;
      if (r.tier) { const t = r.tier === 'Slowww Solve' ? 'Slow Solve' : r.tier; tiers[t] = (tiers[t] || 0) + 1; if (r.ms != null) { clock += Math.max(0, r.ms - (r.read || 0)); timed++; } }
      if (r.score < SOLID) miss.push({ k, d, i, r, diff: diffOf(r.id, g) }); });
    if (d.fin) { finN++; if (d.fin.ok) finR++; if (d.wager != null) { wagered += d.wager; held += (d.results.reduce((a, r) => a + r.score + (r.bonus || 0), 0)) || 0; } }
  }
  const parts = [tabs('home'), el('<h1 class="h1">Your stats</h1>'), P('explain', `From the ${days.length} daily trivia run${days.length === 1 ? '' : 's'} saved on this device.`)];
  parts.push(el(`<div class="statgrid"><div><b>${rounds ? Math.round(pts / rounds) : 0}</b><span>average points a round, out of 100</span></div><div><b>${fmt(S.life.qs || 0)}</b><span>questions answered in every mode</span></div><div><b>${finN ? `${finR} of ${finN}` : '0'}</b><span>Final Clues right</span></div><div><b>${held ? Math.round(100 * wagered / held) + '%' : '0%'}</b><span>of your points wagered, on average</span></div></div>`));
  const order = Object.keys(G).sort((a, b) => G[b].pts / G[b].n - G[a].pts / G[a].n);
  parts.push(el(`<section class="card"><h3>By game, in the daily</h3>${order.map(g => { const o = G[g], avg = Math.round(o.pts / o.n); return `<div class="statrow g-${g}"><div><b>${esc(MODES[g].name)}</b><small>${o.n} round${o.n === 1 ? '' : 's'}, ${o.solid} solid</small></div><div class="bar2" role="img" aria-label="${avg} of 100"><i style="width:${avg}%"></i></div><div class="v">${avg}</div></div>`; }).join('')}<p class="fine">Average points a round. Solid means 60 or more.</p></section>`));
  if (timed) { const names = [...SPEED.map(t => t[2]), 'Slow Solve'], all = names.reduce((a, t) => a + (tiers[t] || 0), 0) || 1;
    parts.push(el(`<section class="card"><h3>Speed</h3>${names.map(t => `<div class="statrow"><div><b>${esc(t)}</b></div><div class="bar2" role="img" aria-label="${tiers[t] || 0} of ${all}"><i style="width:${Math.round(100 * (tiers[t] || 0) / all)}%"></i></div><div class="v">${tiers[t] || 0}</div></div>`).join('')}<p class="fine">Your clock averaged ${(clock / timed / 1000).toFixed(1)} seconds a round, after the reading time.</p></section>`)); }
  miss.sort((a, b) => b.diff - a.diff || a.r.score - b.r.score);
  if (miss.length) { const list = el(`<ol class="rows tap">${miss.slice(0, 6).map((m, n) => `<li><button type="button" data-n="${n}" aria-label="See the question and the answer"><span class="k">${m.diff}</span> <span>${esc(MODES[gameOf(m.r.mode)].name)}<br><span class="d">Daily Trivia № ${m.d.n}: ${esc((getRound(m.r.id) || {}).title || '')}</span></span><span class="v">${m.r.score}</span></button></li>`).join('')}</ol>`);
    $$('button', list).forEach(b => b.addEventListener('click', () => { const m = miss[+b.dataset.n]; reviewUI(m.d, m.i, true); }));
    parts.push(el('<h2 class="h1" style="font-size:22px">Your hardest misses</h2>'), P('sub', 'Rounds under 60 points, hardest first. The number on the left is the difficulty out of 10. Tap one to see it again.'), list); }
  mount(parts); dock(button('Back', () => go('me')));
}

/* ---------------------------------------------------------------- how hard was it? A 1 to 10 rating for each question of a finished daily.
   Saved on the device at once and sent to the leaderboard database when there is one; anything not yet sent is sent on the next visit. */
function sendRatings(D, key, onStat) {
  if (!boardOn() || !D.rate) return; D.rsent ??= {};
  for (const [slot, v] of Object.entries(D.rate)) {
    if (D.rsent[slot] === v) continue;
    const i = +slot, res = D.results[i], isF = i >= D.results.length;
    rateRound({ p_device: S.dev, p_day: key, p_slot: i, p_id: String(isF ? D.fid : res.id).slice(0, 60), p_rating: v, p_game: isF ? 'final' : gameOf(res.mode), p_score: isF ? (D.fin.ok ? D.wager : -D.wager) : res.score + (res.bonus || 0), p_late: !!D.late })
      .then(st => { D.rsent[slot] = v; if (st && st.n) (D.rstat ??= {})[slot] = [st.n, st.avg]; save(); if (onStat) onStat(i); }).catch(() => { /* kept on the device; sent next time */ });
  }
}
function rateBlock(D, key) {
  D.rate ??= {};
  const items = [...D.results.map((r, i) => ({ slot: i, k: String(i + 1), name: MODES[gameOf(r.mode)].name, title: (getRound(r.id) || {}).title || '' })), { slot: D.results.length, k: 'F', name: 'Final Clue', title: (getFinal(D.fid) || {}).category || '' }];
  const stat = i => { const st = D.rstat && D.rstat[i]; return D.rate[i] && st && st[0] >= 2 ? `Everyone so far: ${st[1]} from ${st[0]} ratings` : ''; };
  const full = Object.keys(D.rate).length >= items.length;
  const box = el(`<details class="card rate"${full ? '' : ' open'}><summary><h3>${full ? 'Difficulty rated. Thank you.' : 'How hard was each question?'}</h3></summary><p class="fine">Tap a number for each: 1 is no trouble at all, 10 is very hard. It helps set the difficulty of future runs.</p>${items.map(it =>
    `<div class="rq" data-s="${it.slot}"><p><span class="k">${it.k}</span> <b>${esc(it.name)}</b> <span class="d">${esc(it.title)}</span></p><div class="scale" role="radiogroup" aria-label="${esc(it.name)}: difficulty from 1 to 10">${[1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map(v => `<button type="button" role="radio" aria-checked="${D.rate[it.slot] === v}" data-v="${v}">${v}</button>`).join('')}</div><p class="avg" aria-live="polite">${esc(stat(it.slot))}</p></div>`).join('')}<p class="fine thanks" aria-live="polite"></p></details>`);
  const thanks = $('.thanks', box), tally = () => { const n = Object.keys(D.rate).length; thanks.textContent = n >= items.length ? 'All six rated. Thank you.' : n ? `${n} of ${items.length} rated.` : ''; };
  const onStat = i => { const p = $(`.rq[data-s="${i}"] .avg`, box); if (p) p.textContent = stat(i); };
  $$('.rq', box).forEach(rq => $$('button', rq).forEach(b => b.addEventListener('click', () => {
    const slot = +rq.dataset.s, v = +b.dataset.v; D.rate[slot] = v; save(); sfx.pin();
    $$('button', rq).forEach(o => o.setAttribute('aria-checked', String(o === b))); tally(); sendRatings(D, key, onStat);
  })));
  tally(); sendRatings(D, key, onStat);
  return box;
}

const BV = { mode: 'daily', back: 0, grp: null, making: false }; // which board is showing, how many days back, and whose scores (everyone, or one friends board)
const inviteText = g => `Join my Daily Vibe board “${g.name}”: ${SITE}#g=${g.code}`;
// an invite link was opened: join that board as soon as there is a name to join with
function settleJoin() {
  const code = S.join; if (!code || !S.name || !boardOn() || settleJoin.busy) return; settleJoin.busy = true;
  joinGroup(code, S.dev).then(name => { S.groups = [...S.groups.filter(g => g.code !== code), { code, name: String(name || 'Friends') }]; BV.grp = code; toast(`You joined ${name}`); }, x => { toast(/no such group/.test(x.reason || '') ? 'That invite link is no longer valid.' : /full|too many/.test(x.reason || '') ? 'That board cannot take more players.' : 'Could not join the board. Try the link again later.'); if (!x.reason) return 'keep'; })
    .then(keep => { if (keep !== 'keep') delete S.join; settleJoin.busy = false; save(); if (S.view === 'board') render(); });
}
// The player's own section of the Leaderboard tab: badges, record, stats, past runs and settings. Nothing here is a game.
function personalParts() {
  const parts = [installNudge(true), ...badgeBlock(), ...recordBlock()];
  if (Object.values(S.daily).some(d => d.results && d.results.length)) parts.push(button('Your stats: every game, your speed, your misses', () => { statsUI(); header(); }, 'ghost'));
  parts.push(...pastBlock());
  const tog = el('<div class="toggles"></div>');
  const t1 = button(S.mute ? 'Sound: off' : 'Sound: on', () => { S.mute = !S.mute; save(); render(); if (!S.mute) sfx.pin(); }, 'ghost small'), t2 = button(S.calm ? 'Motion: reduced' : 'Motion: on', () => { S.calm = !S.calm; save(); render(); }, 'ghost small');
  t1.setAttribute('aria-pressed', String(!S.mute)); t2.setAttribute('aria-pressed', String(!S.calm)); tog.append(t1, t2, button('How to play', () => { howUI(null); header(); }, 'ghost small'), button('Add to Home Screen', () => { a2hsUI(); header(); }, 'ghost small')); if (boardOn()) tog.append(button('Move to another phone', () => { moveUI(); header(); }, 'ghost small'));
  parts.push(el('<h2 class="h1" style="font-size:22px">Settings</h2>'), tog);
  return parts;
}
function boardUI() {
  checkBadges();
  const d = new Date(); d.setDate(d.getDate() - BV.back); const day = dayKey(d), n = dayNo(d), isToday = BV.back === 0;
  const me = S.view === 'me', head = el(`<div class="bhead"><h1 class="h1">${me ? 'Personal' : 'Leaderboard'}</h1>${!me && isToday && BV.mode !== 'endless' ? `<span>Next run in ${nextRunIn()}</span>` : ''}</div>`), pz = BV.mode === 'puzzle', pn = PZ.noOf(day), QZ = pz && S.puz && S.puz[day] && S.puz[day].done ? S.puz[day] : null;
  const parts = [tabs('board'), head];
  const seg = el('<div class="seg" role="group" aria-label="Which board"></div>');
  [['daily', 'Daily Trivia'], ['endless', 'Endless Trivia'], ['puzzle', 'Daily Puzzles'], ['me', 'Personal']].forEach(([m, label]) => { const b = el(`<button type="button" aria-pressed="${me ? m === 'me' : BV.mode === m}">${label}</button>`); b.addEventListener('click', () => { if (m === 'me') return go('me'); BV.mode = m; go('board'); }); seg.append(b); });
  if (me) { parts.push(seg, ...personalParts()); mount(parts); dock(); return; }
  const step = el(`<div class="step"><button type="button" class="icon" aria-label="Previous day"${(pz ? pn : n) <= 1 ? ' disabled' : ''}>‹</button><span>${isToday ? 'Today' : dayLabel(d)}, ${pz ? `Daily Puzzles № ${pn}` : `Daily Trivia № ${n}`}</span><button type="button" class="icon" aria-label="Next day"${isToday ? ' disabled' : ''}>›</button></div>`);
  const [prev, next] = $$('button', step); prev.addEventListener('click', () => { BV.back++; render(); }); next.addEventListener('click', () => { BV.back = Math.max(0, BV.back - 1); render(); });
  parts.push(seg, step);
  // whose scores: everyone, or one of this player's friends boards
  BV.grp = S.groups.some(g => g.code === BV.grp) ? BV.grp : null; const G = S.groups.find(g => g.code === BV.grp) || null;
  if (boardOn()) {
    if (S.join && !S.name) parts.push(P('explain', 'You have been invited to a friends board. Pick a name below to join it.'));
    const who = el('<div class="who-row" role="group" aria-label="Whose scores"></div>');
    [[null, 'Everyone'], ...S.groups.map(g => [g.code, g.name])].forEach(([code, label]) => { const b = el(`<button type="button" class="chip" aria-pressed="${BV.grp === code}">${esc(label)}</button>`); b.addEventListener('click', () => { BV.grp = code; BV.making = false; render(); }); who.append(b); });
    const add = el('<button type="button" class="chip add">New friends board</button>'); add.addEventListener('click', () => { if (!S.name) { toast('Pick a name first'); return; } BV.making = !BV.making; render(); }); who.append(add); parts.push(who);
    if (BV.making) {
      const form = el('<div class="card namebox"><h3>New friends board</h3><div class="entry"><input id="group-name" type="text" maxlength="30" autocapitalize="words" spellcheck="false" aria-label="Name of the board" placeholder="Friday crew"></div></div>'), gi = $('input', form);
      const make = button('Create and invite', () => { const v = gi.value.replace(/\s+/g, ' ').trim().slice(0, 30); if (!v) { toast('Give the board a name'); gi.focus(); return; } if (!nameOK(v)) { toast('That name is not allowed. Pick another.'); return; }
        make.disabled = true; createGroup(v, S.dev).then(code => { S.groups.push({ code: String(code), name: v }); BV.grp = String(code); BV.making = false; save(); render(); toast('Board created. Send the invite to your friends.'); }, x => { make.disabled = false; toast(/too many/.test(x.reason || '') ? 'This device has made as many boards as it can.' : /not allowed/.test(x.reason || '') ? 'That name is not allowed. Pick another.' : 'Could not create the board. Check your connection.'); }); }, 'small');
      form.append(make, P('fine', 'Anyone with the invite link can join and see this board. It shows the same scores as the main board, for its members only.')); parts.push(form);
    }
  }

  // this device's own line for the day
  const D = onTime(day) ? S.daily[day] : null, mine = BV.mode === 'daily' ? (D ? D.total : null) : pz ? (QZ ? QZ.total : null) : (S.run && S.run.day && S.run.day.k === day ? S.run.day.best : null);
  const unit = BV.mode === 'endless' ? 'solid rounds in a row' : 'points';
  const list = el('<div class="board" aria-live="polite"></div>'); parts.push(list);
  const own = () => mine == null ? '' : `<p class="fine">Your ${BV.mode === 'endless' ? 'best streak' : 'score'} on this device: <b>${fmt(mine)}</b>.</p>`;
  const explain = (BV.mode === 'daily' ? 'Everyone plays the same five rounds and Final Clue. Your score posts once, when you finish.' : pz ? 'Everyone plays the same five puzzles, 100 points each. Your score posts once, when you finish all five.' : 'The longest streak of solid rounds (60 points or more) in the endless trivia run that day. The questions get harder as a streak grows.');
  const invite = () => { const b = button('Invite friends', () => { const t = inviteText(G); if (navigator.share) navigator.share({ text: t }).catch(() => {}); else copyText(t, 'Invite copied. Paste it to your friends.'); }, 'small'); b.style.alignSelf = 'flex-start'; return b; };
  const empty = msg => { list.innerHTML = `<div class="nobody"><p class="explain">${msg}</p><p class="sub">${esc(explain)}</p>${own()}</div>`; if (G) $('.nobody', list).append(invite()); if (isToday && mine == null) { const b = button(BV.mode === 'daily' ? 'Play today’s trivia' : pz ? 'Play today’s puzzles' : 'Start the endless trivia run', () => go(BV.mode === 'daily' ? 'daily' : pz ? 'puz' : 'run'), 'small'); b.style.alignSelf = 'flex-start'; $('.nobody', list).append(b); } };
  const fill = data => {
    list.innerHTML = '';
    const place = placeIn(data, mine), meTop = data.slice(0, 3).findIndex(e => S.name && e.name === S.name && e.score === mine);
    if (G) list.append(el(`<p class="sub">Scores from the members of <b>${esc(G.name)}</b>.</p>`));
    list.append(ridge(data.slice(0, 3), meTop, BV.mode));
    if (place) {
      if (!G) { S.place = { k: day + '|' + BV.mode, score: mine, ...place }; save(); }
      const card = el(`<div class="place"><div class="big">${ord(place.rank)}</div><div class="what"><b>of ${fmt(place.total)} ${isToday ? 'so far today' : 'that day'}</b>${place.ahead != null ? `<span>Ahead of ${place.ahead}% of players</span>` : ''}<span>${fmt(mine)} ${unit}${BV.mode === 'daily' && dayStreak() >= 2 && isToday ? `, ${dayStreak()}-day streak` : ''}</span>${BV.mode === 'daily' && D ? squares(pattern(D)) : QZ ? PZ.sq(PZ.pattern(QZ)) : ''}</div></div>`);
      const acts = el('<div class="acts"></div>');
      const mineBtn = button('Share my result', () => { if (BV.mode === 'daily' && D) shareResult(D, place); else if (QZ) { const t = PZ.shareText(QZ); if (navigator.share) navigator.share({ text: t }).catch(() => {}); else copyText(t, 'Result copied'); } else showCard({ tag: dayLabel(d), big: fmt(mine), bigLabel: 'solid rounds in a row', lines: [`${ord(place.rank)} of ${place.total} in the endless trivia run`], site: siteShort() }, [`Daily Vibe endless trivia run, ${dayLabel(d)}`, `${fmt(mine)} solid rounds in a row`, `${ord(place.rank)} of ${place.total}`, ...(SITE ? [SITE] : [])].join('\n'), 'Endless streak card'); }, 'small');
      if (BV.mode === 'daily' && D) shareGate(mineBtn, D, prepShare(D, place)); // the button waits for the card's link
      acts.append(mineBtn);
      card.append(acts); list.append(card);
    } else list.append(el(`<p class="sub">${esc(explain)}</p>`));
    if (G) list.append(invite());
    const ol = el(`<ol class="rows reg">${data.map((e, i) => { const me = S.name && e.name === S.name && e.score === mine, rank = data.filter(q => q.score > e.score).length + 1; return `<li${me ? ' class="me"' : ''}><span class="k${rank <= 3 ? ' top' : ''}">${rank}</span> <span class="who">${esc(e.name)}${me ? '<em>you</em>' : ''}${pz ? (/^[0-2]{5}$/.test(e.detail || '') ? PZ.sq(e.detail) : '') : squares(e.detail)}</span> <span class="v">${BV.mode === 'daily' ? starHTML(e.score) : ''}${fmt(e.score)}</span></li>`; }).join('')}</ol>`);
    list.append(ol);
    if (BV.mode === 'daily' && data.some(e => kudos(e.score))) list.append(P('fine starkey', '★ 500 points or more: a good score. ★★ 1,000 or more: a great score.'));
    const sb = button('Share this board', () => {
      const top = data.slice(0, 5).map((e, i) => ({ rank: data.filter(q => q.score > e.score).length + 1, name: e.name, score: e.score, me: S.name && e.name === S.name && e.score === mine }));
      if (place && place.rank > 5) top[4] = { rank: place.rank, name: S.name, score: mine, me: true };
      const title = G ? (G.name.length > 22 ? G.name.slice(0, 21) + '…' : G.name) : BV.mode === 'daily' ? `${isToday ? 'Today’s' : dayLabel(d)} leaderboard` : pz ? `Puzzles, ${isToday ? 'today' : dayLabel(d)}` : `Endless streaks, ${isToday ? 'today' : dayLabel(d)}`;
      showCard({ tag: `№ ${pz ? pn : n}`, title, list: top, foot: `${fmt(data.length)} player${data.length === 1 ? '' : 's'} so far`, site: siteShort() }, [pz ? `Daily Vibe Puzzles № ${pn}: leaderboard` : `Daily Vibe Trivia № ${n}: ${BV.mode === 'daily' ? 'leaderboard' : 'endless streaks'}`, ...top.map(e => `${e.rank}. ${e.name}  ${fmt(e.score)}`), ...(SITE ? [SITE + '#board'] : [])].join('\n'), 'Leaderboard card');
    }, 'ghost small'); sb.style.alignSelf = 'flex-start'; list.append(sb);
    if (!place && mine != null) list.insertAdjacentHTML('beforeend', own());
  };
  if (!boardOn()) list.innerHTML = `<p class="explain">The shared leaderboard is not connected in this copy of the game.${SITE ? ` It lives on the website: <a href="${esc(SITE)}" target="_blank" rel="noopener">${esc(siteShort())}</a>` : ''}</p>${own()}`;
  else {
    list.innerHTML = '<p class="sub">Fetching scores…</p>';
    const want = BV.mode + day + (BV.grp || '');
    flushScores().then(() => G ? fetchGroup(G.code, day, BV.mode) : fetchBoard(day, BV.mode)).then(data => {
      data = Array.isArray(data) ? data : [];
      if (S.view !== 'board' || want !== BV.mode + dayKey(d) + (BV.grp || '') || !list.isConnected) return;
      if (data.length) fill(data); else empty(G ? `No scores from ${esc(G.name)} for this day yet.` : `No scores for this day yet.${isToday ? (BV.mode === 'daily' ? ' Finish today’s trivia to plant the first flag.' : pz ? ' Finish today’s puzzles to plant the first flag.' : ' Put solid rounds together in the endless trivia run to plant the first flag.') : ''}`);
    }).catch(() => { if (S.view !== 'board' || !list.isConnected) return; list.innerHTML = '<p class="explain">Could not reach the leaderboard. Check your connection and try again.</p>' + own(); const again = button('Try again', () => render(), 'ghost small'); again.style.alignSelf = 'flex-start'; list.append(again); });
  }

  // who you are on the board
  const box = el(`<div class="card namebox"><h3>${S.name ? 'Playing as' : 'Join the leaderboard'}</h3><div class="entry"><input type="text" maxlength="20" autocomplete="nickname" autocapitalize="words" spellcheck="false" aria-label="Name shown on the leaderboard" placeholder="Your name" value="${esc(S.name)}"></div></div>`);
  const input = $('input', box), saveName = button(S.name ? 'Change name' : 'Join', () => {
    const v = input.value.replace(/\s+/g, ' ').trim().slice(0, 20); if (!v) { toast('Type a name first'); input.focus(); return; }
    if (!nameOK(v)) { toast('That name is not allowed. Pick another.'); input.focus(); return; }
    S.name = v; save(); queueToday(); toast(boardOn() ? 'You are on the board' : 'Name saved'); render();
  }, 'small');
  box.append(saveName, P('fine', 'Your name and scores are public to anyone who opens the leaderboard. No account, no email. Scores are sent from your device, so play fair.'));
  if (S.name) parts.push(box); else parts.splice(4, 0, box); // new players see the invitation first
  mount(parts); dock(); settleJoin();
}

/* ---------------------------------------------------------------- sessions */
const UI = { geo: geoUI, lang: langUI, est: estUI, exp: expUI, order: orderUI, sort: sortUI, match: matchUI, spot: spotUI };
// the newer categories reuse two of these screens: each of their rounds names its engine
// The drawn plates are most of the geography data and load after the game has started. A screen that draws one waits here.
// If the page's own request has not delivered them after a few seconds, they are asked for again, and a failure says so.
function withPlates(go) {
  if (plated()) return go();
  const msg = P('sub', 'The maps load just after the rest of the game. One moment.'), box = el('<div class="card platewait" role="status"><h3>Loading the map</h3></div>'); box.append(msg);
  const src = 'plates.js' + (((document.querySelector('script[src*="app.js"]') || {}).src || '').match(/\?.*$/) || [''])[0];
  const fetchIt = () => { const s = document.createElement('script'); s.src = src; s.onerror = () => { s.remove(); if (!box.isConnected || plated()) return; msg.textContent = 'The map did not load. Check your connection, then try again.'; box.append(again); }; document.head.append(s); };
  const again = button('Try again', () => { msg.textContent = 'Trying again.'; again.remove(); fetchIt(); }, 'small'), t = setTimeout(fetchIt, 6000);
  const done = () => { if (!plated()) return; window.removeEventListener('plates', done); clearTimeout(t); if (box.isConnected) go(); };
  window.addEventListener('plates', done); mount([tabs('home'), box]);
}
const play = (r, ctx) => { if (r.views && !plated()) return withPlates(() => play(r, ctx)); CUR = { r, ctx }; return (r.mode === 'pin' ? pinUI : UI[r.engine || r.mode])(r, ctx); };
const today = () => dayKey();
function daily() {
  const k = today();
  if (!S.daily[k]) { const n = dayNo(), plan = dailyPlan(n); S.daily[k] = { n, rounds: plan.rounds, fid: plan.final.id, themed: plan.themed, speed: n >= SPEED_FROM, idx: 0, cur: {}, results: [], done: false }; const keys = Object.keys(S.daily).sort(); while (keys.length > 60) delete S.daily[keys.shift()]; save(); }
  return S.daily[k];
}
const sum = D => D.results.reduce((a, r) => a + r.score + (r.bonus || 0), 0);
function header() {
  const lateD = S.view === 'late' && S.late ? S.daily[S.late] : null, D = lateD || S.daily[today()], inDaily = (S.view === 'daily' || !!lateD) && D;
  const trail = $('#trail'), pts = $('#pts');
  trail.hidden = !inDaily;
  $('.bar').classList.toggle('busy', !!inDaily);
  if (inDaily) {
    trail.innerHTML = [0, 1, 2, 3, 4].map(i => `<i class="pip${D.results[i] ? ' s' + band(D.results[i].score) : ''}${i === D.idx && !D.done ? ' now' : ''}"></i>`).join('') + `<i class="pip fin${D.fin ? (D.fin.ok ? ' s2' : ' s0') : ''}${D.idx === 5 && !D.done ? ' now' : ''}"></i>`;
    trail.setAttribute('aria-label', `Round ${Math.min(D.idx + 1, 6)} of 6`);
    pts.innerHTML = `${fmt(D.done ? D.total : sum(D))}<small>pts</small>`;
  } else if (S.view === 'run' && S.run) pts.innerHTML = `${S.run.streak}<small>streak</small>`;
  else if (S.view === 'puz' && S.puz && S.puz[today()] && S.puz[today()].go) { const Q = S.puz[today()];
    trail.hidden = false; $('.bar').classList.add('busy'); trail.innerHTML = [0, 1, 2, 3, 4].map(i => `<i class="pip${Q.res[i] ? ' s' + band(Q.res[i].score) : ''}${i === Q.idx && !Q.done ? ' now' : ''}"></i>`).join(''); trail.setAttribute('aria-label', `Game ${Math.min(Q.idx + 1, 5)} of 5`);
    pts.innerHTML = `${fmt(Q.done ? Q.total : PZ.total(Q))}<small>pts</small>`; }
  else pts.textContent = '';
  $('#menu').setAttribute('aria-label', S.view === 'home' ? 'Back to today’s trivia' : 'Games');
  const snd = $('#snd'); snd.setAttribute('aria-pressed', String(S.mute)); snd.setAttribute('aria-label', S.mute ? 'Sound is off. Turn sound on' : 'Sound is on. Turn sound off');
  snd.innerHTML = `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 9.5h3.5L12 5.5v13l-4.5-4H4z"/>${S.mute ? '<path d="M16 9.5l5 5M21 9.5l-5 5"/>' : '<path d="M15.5 9a4.2 4.2 0 0 1 0 6M18 6.5a7.8 7.8 0 0 1 0 11"/>'}</svg>`;
  document.documentElement.classList.toggle('calm', !!S.calm);
}
function go(v) { S.view = v; save(); render(); }
/* Name first. Nobody starts the daily trivia run, the endless trivia run or a single game without a leaderboard name, so no finished run goes unrecorded.
   The Games and Leaderboard tabs stay open for looking around. */
function nameUI(to) {
  let other = null; if (to && typeof to === 'object') { other = to.name; to = to.to; } // sent back from “Welcome back?”: the name belongs to someone else
  const going = to === 'run' ? 'the endless trivia run' : to.startsWith('free:') ? 'this game' : to === 'late' ? 'this run' : 'today’s trivia';
  const box = el(`<div class="card namebox"><h3>Your leaderboard name</h3><div class="entry"><input id="player-name" type="text" maxlength="20" autocomplete="nickname" autocapitalize="words" spellcheck="false" enterkeyhint="go" aria-label="Name shown on the leaderboard" placeholder="Your name or a nickname"></div><p class="err" role="alert" hidden>Type a name to start.</p></div>`);
  let busy = false;
  const input = $('input', box), err = $('.err', box), start = () => {
    const v = input.value.replace(/\s+/g, ' ').trim().slice(0, 20); if (!v || !nameOK(v)) { err.textContent = v ? 'That name is not allowed. Pick another.' : 'Type a name to start.'; err.hidden = false; input.focus(); return; }
    const fresh = () => { S.name = v; save(); queueToday(); render(); };
    if (!boardOn()) return fresh();
    if (busy) return; busy = true; const b = $('.btn', dockEl); if (b) b.disabled = true;
    // a name already on the leaderboard may be this very player, in a browser that has forgotten them
    Promise.race([findPlayer(v, S.dev), sleep(5000).then(() => null)]).catch(() => null).then(who => { busy = false; if (b) b.disabled = false; if (who && who.known) knownUI(v, who, to); else fresh(); });
  };
  if (other) { input.value = other; err.textContent = 'That name belongs to another player. Add an initial, or pick another name.'; err.hidden = false; }
  input.addEventListener('input', () => { err.hidden = true; }); input.addEventListener('keydown', e => { if (e.key === 'Enter') start(); });
  mount([tabs(to === 'daily' ? 'daily' : 'home'), installNudge('bar'), el('<h1 class="h1">Welcome to Daily Vibe</h1>'), P('explain', 'A five-round trivia run each day with a wagered Final Clue, the same for everyone. Then an endless trivia run and fifteen single games, from maps and languages to science, history, music and logic.'),
    box, P('fine', `Your scores in ${going} go on the leaderboard under this name, and anyone who opens the leaderboard can see it. No account and no email. You can change the name later.`)]);
  if (boardOn()) { const have = el('<button type="button" class="linkb">Played on another phone? Bring your progress here</button>'); have.addEventListener('click', () => { moveUI(true); header(); }); view.append(have); }
  dock(button(to === 'run' ? 'Start the endless trivia run' : to === 'puz' ? 'Start today’s puzzles' : to.startsWith('free:') ? 'Start playing' : 'Start today’s trivia', start));
}
// The name typed is a player already. If that is this person, the browser carries on as them; if not, they pick another name.
function knownUI(name, who, to) {
  const last = who.last ? (who.last === today() ? 'today' : who.last === dayKey(new Date(Date.now() - 864e5)) ? 'yesterday' : 'on ' + dateOf(who.last).toLocaleDateString('en-US', { month: 'long', day: 'numeric' })) : '';
  const runs = who.runs ? `${who.runs} daily trivia run${who.runs === 1 ? '' : 's'} on the leaderboard${last ? ', the latest ' + last : ''}` : 'a place on the leaderboard';
  const err = el('<p class="err" role="alert" hidden></p>');
  mount([tabs(to === 'daily' ? 'daily' : 'home'), el('<h1 class="h1">Welcome back?</h1>'),
    el(`<div class="card"><h3>${esc(name)} has played before</h3><p class="explain">That name has ${runs}.</p><p class="fine">If that is you, carry on: your place on the leaderboard, your streak and your badges come with you, and a run you have already played today stays played. If it is someone else, pick a different name.</p></div>`), err]);
  const yes = button(`That is me: carry on as ${esc(name)}`, () => { yes.disabled = no.disabled = true; err.hidden = true;
    takePlayer(name).then(p => { if (!p || !p.device) throw new Error('gone'); becomePlayer(p, to); }).catch(() => { yes.disabled = no.disabled = false; err.textContent = navigator.onLine === false ? 'You are offline. Try again when you are connected.' : 'That did not work just now. Try again in a minute.'; err.hidden = false; }); });
  const no = button('I am someone else', () => { nameUI({ to, name }); header(); }, 'ghost');
  dock(no, yes);
}
// Today's run is already on the leaderboard for this player, from a browser this one did not see. It is not offered again.
function playedUI(p) {
  const sq = squares(p.detail || '') ? `<p>${squares(p.detail)}</p>` : '';
  mount([tabs('daily'), metaRow(`Daily Trivia № ${dayNo()}`, dayLabel()), el('<h1 class="h1">Already played today</h1>'),
    el(`<div class="card"><h3>${fmt(p.score)} points</h3>${sq}<p class="explain">${esc(S.name)} finished today’s trivia in another browser on this phone, or on another phone. A daily trivia run counts once, and the leaderboard keeps that score.</p></div>`),
    P('fine', 'The endless trivia run and the single games are open, and a new daily trivia run arrives tomorrow.')]);
  dock(button('See today’s leaderboard', () => go('board')), button('Play a single game', () => go('home'), 'ghost'));
}
function render() {
  if (S.day !== today()) { S.day = today(); S.view = 'daily'; save(); }
  const v = S.view || 'daily';
  if (!S.name && v !== 'home' && v !== 'board' && v !== 'me') { nameUI(v); header(); return; }
  dress = null;
  if (v === 'run') { if (!S.runHow) { runHowUI(); header(); return; } } // the endless trivia run has its own first screen, which covers the scoring too
  else if (!S.how && v !== 'home' && v !== 'board' && v !== 'me' && v !== 'puz') { howUI(v); header(); return; } // the puzzle run explains itself on its own start screen
  const pl = S.played && S.played[today()], D0 = S.daily[today()];
  if (v !== 'puz') PZ.stop();
  if (v === 'home') homeUI(); else if (v === 'puz') PZ.ui(); else if (v === 'board' || v === 'me') boardUI(); else if (v === 'late' && S.late && S.late < today()) dailyUI(dailyFor(S.late)); else if (v === 'run') runUI(); else if (v.startsWith('free:')) freeUI(v.slice(5)); else if (pl && !(D0 && D0.done)) { S.view = 'daily'; playedUI(pl); } else { S.view = 'daily'; dailyUI(); }
  header();
}
/* Speed bonus (daily trivia run only). A solid answer, 60 points or more, earns extra for being quick. Each round opens with its reading
   time, shown counting down; the clock the player sees starts at 0:00 when that runs out. Both stop while the game is hidden. */
const speedRules = () => SPEED.map(t => `+${t[1]} within ${t[0]} seconds`).join(', ');
function startUI(D) {
  const parts = [tabs('daily'), metaRow(`Daily Trivia № ${D.n}`, dayLabel()), el('<h1 class="h1">Today’s trivia</h1>'),
    el(`<ul class="rules"><li><b>Not sure? Take a hint.</b> ${esc(HINT_PRICE)} A right answer after two hints can still earn the speed bonus.</li><li><b>The Final Clue is the hardest question of the day.</b> It has no hints, so wager what you can afford to lose.</li><li><b>500 points or more is a good score.</b> 1,000 or more is a great one.</li></ul>`),
    el(`<div class="card"><h3>Speed bonus</h3><ul class="speedtiers">${SPEED.map(t => `<li><b>+${t[1]}</b> <span>${esc(t[2])}</span> <span>within ${t[0]} seconds</span></li>`).join('')}<li><b>+0</b> <span>Slow Solve</span> <span>after 30 seconds</span></li></ul><p class="fine">Every question begins with reading time: a quarter of a second for every word on screen. It counts down beside the answer button, and the clock starts at 0:00 only when it runs out. The bonus needs 60 points or more on the round. The Final Clue has no clock.</p></div>`)];
  mount(parts); dock(button('Start the clock', () => { D.go = 1; save(); render(); }));
}
function speedNote(D) {
  const r = D.cur && D.cur.r, st = $('.stamp', view); if (!r || r.tier == null || !st || $('.speedline', view)) return;
  if (r.tier === 'Slowww Solve') r.tier = 'Slow Solve';
  const run = Math.max(0, r.ms - (r.read || 0)), secs = run < 10000 ? (run / 1000).toFixed(1) : String(Math.round(run / 1000)), read = Math.round((r.read || 0) / 1000);
  const took = !read ? `Locked in at ${secs} s.` : run ? `Locked in at ${secs} s on the clock, after ${read} s of reading time.` : `Locked in during the ${read} s of reading time, before the clock started.`;
  const t = r.bonus ? `<b>${esc(r.tier)}: +${r.bonus}</b> ${took}` : speedTier(run)[1] ? `<b>No speed bonus.</b> ${took} That was quick enough, but the bonus needs a solid answer: 60 points or more.` : `<b>${esc(r.tier)}: +0</b> ${took} The bonus runs out when the clock passes 30 seconds.`;
  st.insertAdjacentElement('afterend', el(`<p class="speedline${r.bonus ? ' won' : ''}">${t}</p>`));
}
const TKEY = 'dailyvibe.clock'; let tickAt = 0, tickShown = '';
function tick() {
  const now = performance.now(), dt = Math.min(1000, now - (tickAt || now)); tickAt = now;
  const D = S.daily[today()], chip = $('.clock', dockEl);
  const live = S.view === 'daily' && D && D.speed && D.go && !D.done && D.idx < 5 && !document.hidden;
  if (!live || D.cur.r) { if (chip) chip.remove(); if (live) speedNote(D); return; }
  D.cur.t = (D.cur.t || 0) + dt;
  // reading time first, counting down; then the clock, counting up from 0:00, with the bonus still on offer beneath it
  const cr = getRound(D.rounds[D.idx]), read = cr ? readSecs(cr) * 1000 : 0, left = Math.ceil((read - D.cur.t) / 1000), reading = left > 0;
  const run = Math.max(0, D.cur.t - read), sec = Math.floor(run / 1000), t = speedTier(run), text = reading ? `${left} s` : `${Math.floor(sec / 60)}:${String(sec % 60).padStart(2, '0')}`;
  if (chip && tickShown === text) return;
  tickShown = text; try { localStorage.setItem(TKEY, JSON.stringify({ k: today() + ':' + D.idx, t: D.cur.t })); } catch (e) { /* private mode */ }
  const c = chip || el('<div class="clock" aria-hidden="true"><b></b> <span></span></div>'); if (!chip) dockEl.prepend(c);
  if (c.dataset.t === 'read' && !reading) c.classList.add('go');
  c.firstChild.textContent = text; c.lastChild.textContent = reading ? 'to read' : `+${t[1]}`; c.dataset.t = reading ? 'read' : t[1];
}
// a past day's run, opened late for practice: same rounds and Final Clue, no clock, no leaderboard, no streak
const dateOf = k => { const [y, m, d] = k.split('-').map(Number); return new Date(y, m - 1, d); };
function dailyFor(k) {
  if (!S.daily[k]) { const n = dayNo(dateOf(k)), plan = dailyPlan(n); S.daily[k] = { n, rounds: plan.rounds, fid: plan.final.id, themed: plan.themed, speed: false, late: true, idx: 0, cur: {}, results: [], done: false }; save(); }
  return S.daily[k];
}
function dailyUI(D = daily()) {
  if (D.done) return summaryUI(D);
  if (D.idx >= 5) return finalUI(D);
  if (D.speed && !D.go) { if (D.idx === 0 && !D.cur.r && !D.cur.t) return startUI(D); D.go = 1; }
  const r = getRound(D.rounds[D.idx]);
  play(r, { sv: D.cur, left: `Daily Trivia № ${D.n}${D.late ? ', played late' : ''}, round ${D.idx + 1} of 5`, save, nextLabel: D.idx === 4 ? 'On to the Final Clue' : 'Next round',
    commit: res => {
      if (D.speed) { const ms = Math.round(D.cur.t || 0), read = readSecs(r) * 1000, t = speedTier(Math.max(0, ms - read)); res.ms = ms; res.read = read; res.tier = t[2]; res.bonus = res.score >= SOLID ? t[1] : 0; if (res.bonus) toast(`${t[2]}: +${t[1]}`); }
      res.said = saidOf(D.cur); D.results[D.idx] = res; lifeRound(res, D.late); checkBadges(); save(); header(); queueMicrotask(() => { tick(); speedNote(D); });
    },
    next: () => { D.idx++; D.cur = {}; save(); render(); } });
  if (D.speed) { tickAt = 0; tick(); speedNote(D); }
}
// The single games deal only written rounds that have already appeared in a daily, so nobody meets a daily round early. A round this
// player met in one of their own daily trivia runs is never dealt again here: it counts as seen, like one already met in a single game.
const openIds = mode => { const past = new Set(pastRounds(dayNo())); return BANK[mode].filter(r => past.has(r.id)).map(r => r.id); };
const metInDaily = () => new Set(Object.values(S.daily).flatMap(d => d && Array.isArray(d.rounds) ? d.rounds.slice(0, d.done ? 5 : Math.min(5, (d.idx || 0) + 1)) : []));
const unseen = (mode, held = []) => { const met = metInDaily(); return openIds(mode).filter(id => !S.seen[mode].includes(id) && !held.includes(id) && !met.has(id)); };
function freeUI(mode) {
  // A single game mixes the written rounds of its kind that this player has not met with its own computed questions, in no fixed order.
  const pool = openIds(mode), D = S.daily[today()], held = D && !D.done ? D.rounds : [];
  S.fn ??= {}; S.fn[mode] ??= 0;
  if (!S.free || S.free.mode !== mode || !getRound(S.free.id)) {
    const left = unseen(mode, held); let id = null;
    const computed = () => { const got = nextFor(mode, ASKED, S.fn[mode], S.fr || [], 1); if (got) { id = got.id; ASKED.add(got.sig); S.asked.push(got.sig); if (id.startsWith('q:math:')) S.fr = [...(S.fr || []), id.split(':')[2]].slice(-6); } }; // arithmetic kinds are spread out
    if (left.length && (gameCount(mode) === 0 || Math.random() < 0.6)) { id = left[Math.floor(Math.random() * left.length)]; S.seen[mode].push(id); }
    else { computed(); if (!id && left.length) { id = left[Math.floor(Math.random() * left.length)]; S.seen[mode].push(id); } }
    if (!id) { mount([tabs('home'), el(`<h1 class="h1">${esc(MODES[mode].name)}</h1>`), P('explain', gameCount(mode) === 0 && !pool.length ? `${MODES[mode].name} is new. Its questions arrive through the daily trivia run, and each one opens here once its day has passed.` : 'You have answered every question this game has. More arrive with each daily trivia run.')]); dock(button('Back to the games', () => go('home'))); return; }
    S.fn[mode]++; S.free = { mode, id, sv: {}, no: S.fn[mode] }; save();
  }
  const r = getRound(S.free.id);
  play(r, { sv: S.free.sv, left: `${MODES[mode].short}, question ${fmt(S.free.no || S.fn[mode] || 1)}`, save, nextLabel: 'Next question', commit: res => { lifeRound(res); checkBadges(); save(); }, next: () => { S.free = null; save(); render(); } });
}

/* ---------------------------------------------------------------- Final Clue with a wager */
function finalUI(D) {
  const F = getFinal(D.fid), bank = sum(D); D.fs ??= 'wager'; D.wager ??= Math.round(bank / 4 / 5) * 5; // the slider starts at a quarter: the Final Clue is the hardest question of the day
  const parts = [metaRow(`Daily Trivia № ${D.n}${D.late ? ', played late' : ''}, Final Clue`, 'Wager and answer')];
  if (D.fs === 'wager') {
    parts.push(P('sub', 'The category is'), el(`<h1 class="cat">${esc(F.category)}</h1>`), P('explain', `You have <b>${fmt(bank)}</b> points. You know the category but not the clue. Choose how many points to risk on it, then the clue appears.`));
    { const past = Object.values(S.daily).filter(d => d && d !== D && d.done && d.fin), won = past.filter(d => d.fin.ok).length;
      parts.push(el(`<p class="caution"><b>The Final Clue is the hardest question of the day, and it has no hints.</b>${past.length ? ` So far you have answered ${won} of ${past.length} Final Clue${past.length === 1 ? '' : 's'} right.` : ''}</p>`)); }
    const box = el(`<div style="display:flex;flex-direction:column;gap:10px"><div class="readout"><span>${D.wager}</span><small>points wagered</small></div><div class="slide"><button type="button" aria-label="Wager less">−</button><input type="range" id="wager" min="0" max="${bank}" step="5" value="${D.wager}" aria-label="Your wager"><button type="button" aria-label="Wager more">+</button></div><div class="wchips">${[['None', 0], ['Quarter', 0.25], ['Half', 0.5], ['All of it', 1]].map(([n, f]) => `<button type="button" class="btn ghost small" data-f="${f}">${n}</button>`).join('')}</div></div>`);
    const odds = el('<div class="odds" aria-live="polite"><div class="win"><small>If you are right</small><b></b><span></span></div><div class="lose"><small>If you are wrong</small><b></b><span></span></div></div>');
    const showOdds = () => { const [w, l] = $$('.odds > div', odds); $('b', w).textContent = fmt(bank + D.wager); $('span', w).textContent = `${fmt(bank)} + ${fmt(D.wager)}`; $('b', l).textContent = fmt(bank - D.wager); $('span', l).textContent = `${fmt(bank)} − ${fmt(D.wager)}`; };
    const range = $('input', box), out = $('.readout span', box), set = v => { D.wager = clamp(Math.round(v / 5) * 5, 0, bank); if (v >= bank) D.wager = bank; range.value = D.wager; out.textContent = D.wager; showOdds(); save(); };
    range.addEventListener('input', () => set(+range.value)); const [dn, up] = $$('.slide button', box); dn.addEventListener('click', () => set(D.wager - 5)); up.addEventListener('click', () => set(D.wager + 5));
    $$('.wchips button', box).forEach(b => b.addEventListener('click', () => set(bank * +b.dataset.f)));
    if (bank > 0) { showOdds(); parts.push(box, odds, P('fine', 'Your day’s score will be one of these two numbers. Strong on this category? Risk more. Not your subject? Risk less, or nothing.')); } else { D.wager = 0; parts.push(P('sub', 'You have no points to wager today. The Final Clue still counts toward your badges.')); }
    mount(parts); dock(button('Lock wager and see the clue', () => { D.fs = 'clue'; save(); sfx.pin(); render(); }));
  } else if (D.fs === 'clue') {
    parts.push(P('sub', `${esc(F.category)}. You wagered <b>${fmt(D.wager)}</b>${D.wager ? `: right makes your score <b>${fmt(bank + D.wager)}</b>, wrong makes it <b>${fmt(bank - D.wager)}</b>` : ''}.`), el(`<p class="clue">${esc(F.clue)}</p>`));
    const box = el(`<div class="entry"><input id="final-answer" type="text" autocomplete="off" autocapitalize="off" autocorrect="off" spellcheck="false" enterkeyhint="done" aria-label="Your answer" placeholder="Your answer" value="${esc(D.ft || '')}"></div>`), i = $('input', box);
    const submit = () => { const t = i.value.trim(); if (!t) return; const ok = matches(t, F.accept, decoysOf(F)); D.fin = { text: t, ok }; D.fs = 'done'; D.total = Math.max(0, bank + (ok ? D.wager : -D.wager)); save(); (ok ? sfx.good : sfx.miss)(); render(); };
    const lock = button('Submit answer', submit); lock.disabled = !i.value.trim();
    i.addEventListener('input', () => { D.ft = i.value; lock.disabled = !i.value.trim(); save(); }); i.addEventListener('keydown', e => { if (e.key === 'Enter') submit(); });
    parts.push(box, P('fine', 'Spelling is judged kindly, but a different name is not a typo. No need to phrase it as a question.'));
    mount(parts); dock(lock);
  } else {
    // an answer refused as a different name (Evergreen for Ever Given) is told why, and is not offered the spelling appeal
    const ok = D.fin.ok, dec = !ok && !!decoyIn(D.fin.text, decoysOf(F));
    parts.push(el(`<div class="stamp">${ok ? '+' : '−'}${fmt(D.wager)}<small>${ok ? 'wager won' : 'wager lost'}</small></div>`), el(`<h1 class="verdict">${ok ? 'Correct: ' : 'It was: '}${esc(F.answer)}</h1>`), P('sub', `You wrote: <b>${esc(D.fin.text)}</b>${D.fin.appeal ? ' (counted on appeal)' : ''}`), ...(dec ? [P('sub', esc(otherName(F, D.fin.text)))] : []), el(`<p class="clue">${esc(F.clue)}</p>`), P('explain', esc(F.explain)), ...deepBlock(F), sourcesBlock(F));
    if (!ok && !dec) { const a = button('My answer was right: count it', () => { D.fin.ok = true; D.fin.appeal = true; D.total = bank + D.wager; save(); render(); }, 'ghost small'); a.style.alignSelf = 'flex-start'; parts.push(a, P('fine', 'For a spelling the checker missed. An appeal is marked in your shared result.')); }
    mount(parts); dock(button(D.late ? 'See the result' : 'See today’s result', () => { D.done = true; delete D.cur; if (!D.late) { lifeDaily(D, Object.keys(S.daily).find(q => S.daily[q] === D) || today()); checkBadges(); } save(); if (!D.late) queueScore('daily', today(), D.total, pattern(D)); syncNow(true); render(); }));
  }
}

/* ---------------------------------------------------------------- result and share text (no answers in it) */
const SQ = ['□', '◧', '■'];
// four lines at most: the day and score, a square per round with a diamond for the Final Clue, standing and streak, and the address
/* What a Daily Trivia total earns. The owner's benchmark (December 11, 2026): 500 points or more is a good score, 1,000 or more a great
   one. One star and two. The marks sit beside the score wherever a daily total is shown: the result, the leaderboard, past days, share text. */
const KUDOS = [null, { name: 'Good Score', at: 500, say: '500 points or more.' }, { name: 'Great Score', at: 1000, say: '1,000 points or more: the top mark.' }];
const kudos = total => total >= KUDOS[2].at ? 2 : total >= KUDOS[1].at ? 1 : 0;
const starHTML = total => { const k = kudos(total); return k ? `<span class="kstar k${k}" role="img" aria-label="${KUDOS[k].name}">${'★'.repeat(k)}</span>` : ''; };
const kudosBanner = total => { const k = kudos(total); return k ? el(`<div class="kudos k${k}"><span class="kstar" aria-hidden="true">${'★'.repeat(k)}</span><p><b>${KUDOS[k].name}</b> ${KUDOS[k].say}</p></div>`) : null; };
// what a player is told when a typed answer was refused as a different name: the note on file, or a plain statement
const otherName = (F, text) => decoySay(F, text) || `“${text}” is a different answer, not a misspelling of ${F.answer}.`;
function shareText(D, place) {
  const streak = dayStreak(), speed = D.results.reduce((a, r) => a + (r.bonus || 0), 0);
  const bits = [...(D.late ? ['played late, for practice'] : []), ...(place ? [`${ord(place.rank)} of ${fmt(place.total)}`] : []), ...(streak >= 2 && !D.late ? [`${streak}-day streak`] : []), ...(speed ? [`speed bonus +${speed}`] : []), ...(D.fin.appeal ? ['final counted on appeal'] : [])];
  return [`Daily Vibe Trivia № ${D.n}: ${fmt(D.total)} pts${kudos(D.total) ? ' ' + '★'.repeat(kudos(D.total)) : ''}`, `${D.results.map(r => SQ[band(r.score)]).join(' ')} ${D.fin.ok ? '◆' : '◇'}`, ...(bits.length ? [bits.join(', ')] : []), ...(SITE ? [SITE] : [])].join('\n');
}
const rankText = p => `${ord(p.rank)} of ${fmt(p.total)} on today’s board${p.ahead != null ? `, ahead of ${p.ahead}% of players` : ''}.`;
const depth = m => { const c = gameCount(m); return c === 0 ? `${BANK[m].length} questions, arriving through the daily` : c === Infinity ? 'Fresh numbers every time' : c >= 1e6 ? `${(Math.floor(c / 1e5) / 10).toFixed(1)} million questions` : `${fmt(c)} questions`; };
const ICON = { geo: '<path d="M17 4c-5 0-9 4-9 9 0 7 9 17 9 17s9-10 9-17c0-5-4-9-9-9z"/><circle cx="17" cy="13" r="3"/>', lang: '<path d="M5 7h24v16H17l-6 6v-6H5z"/><path d="M11 13h12M11 18h7"/>', est: '<path d="M5 13c4-5 8 4 12 0s8-5 12 0M5 22c4-5 8 4 12 0s8-5 12 0"/>', exp: '<path d="M13 4h8M14.5 4v9L6 27c-1 2 0 3 2 3h18c2 0 3-1 2-3l-8.5-14V4"/><path d="M10 21h14"/>' };
Object.assign(ICON, { ideas: '<path d="M17 4a9 9 0 0 0-5 16.5V24h10v-3.5A9 9 0 0 0 17 4z"/><path d="M13 28h8M14 31h6"/>', matter: '<circle cx="17" cy="17" r="2.6"/><ellipse cx="17" cy="17" rx="13" ry="5.5"/><ellipse cx="17" cy="17" rx="13" ry="5.5" transform="rotate(60 17 17)"/><ellipse cx="17" cy="17" rx="13" ry="5.5" transform="rotate(120 17 17)"/>', world: '<path d="M8 30V5"/><path d="M8 6c5-3 8 3 13 0s6-1 6-1v13s-1-2-6 1-8-3-13 0"/>', field: '<path d="M6 28C6 14 14 6 29 5c0 15-8 23-23 23z"/><path d="M6 28c5-8 11-13 18-17"/>', built: '<path d="M3 26h28M9 26V9M25 26V9"/><path d="M3 20c4-1 6-5 6-11 2 8 6 11 8 11s6-3 8-11c0 6 2 10 6 11"/>', earth: '<path d="M3 28l9-13 4 5 4-8 11 16z"/><path d="M18 8c-2-1-1-3 1-3s2-3 5-2"/>', hist: '<circle cx="17" cy="17" r="11"/><path d="M17 10v7l5 3"/>', sky: '<circle cx="15" cy="18" r="8"/><path d="M4 24c8 2 20-6 26-14"/><circle cx="27" cy="8" r="2"/>', life: '<path d="M17 29s-11-7-11-15a6 6 0 0 1 11-3 6 6 0 0 1 11 3c0 8-11 15-11 15z"/><path d="M8 17h5l2-4 3 8 2-4h6"/>', arts: '<path d="M12 25V8l14-3v17"/><circle cx="9" cy="25" r="3.5"/><circle cx="23" cy="22" r="3.5"/>' });
ICON.logic = '<circle cx="15" cy="15" r="9"/><path d="M22 22l8 8M11 15l3 3 5-6"/>';
function modeList() {
  const D = S.daily[today()], held = D && !D.done ? D.rounds : [];
  const box = el('<div class="modes"></div>');
  Object.keys(MODES).forEach(m => {
    const open = openIds(m), n = open.length, left = unseen(m, held).length;
    const b = el(`<button type="button" class="mode g-${m}"><svg viewBox="0 0 34 34" aria-hidden="true">${ICON[m]}</svg><div><b>${MODES[m].name}</b> <span>${MODES[m].blurb}</span></div><em>${depth(m)}</em></button>`);
    b.addEventListener('click', () => { if (S.free && S.free.mode !== m) S.free = null; go('free:' + m); }); box.append(b);
  });
  return box;
}
function summaryUI(D) {
  const key = Object.keys(S.daily).find(q => S.daily[q] === D) || today();
  let place = !D.late && S.place && S.place.k === today() + '|daily' && S.place.score === D.total ? S.place : null;
  const parts = [tabs(D.late ? 'home' : 'daily'), metaRow(`Daily Trivia № ${D.n}`, dayLabel(dateOf(key))), el(`<div class="total${kudos(D.total) === 2 ? ' great' : ''}">${fmt(D.total)} <small>of a possible ${D.speed ? '1,500' : '1,000'}</small></div>`)];
  { const kb = kudosBanner(D.total); if (kb) parts.push(kb); }
  const rank = el(`<p class="rankline" aria-live="polite">${place ? esc(rankText(place)) : ''}</p>`); parts.push(rank, el(`<div class="bigsq">${squares(pattern(D))}</div>`));
  if (Object.keys(D.rate || {}).length < D.results.length + 1) { const b = button('Rate today’s questions: it takes 30 seconds', () => { const r = $('.rate', view); if (r) { r.open = true; r.scrollIntoView({ block: 'start', behavior: S.calm ? 'auto' : 'smooth' }); } }, 'ghost small ratenudge'); parts.push(b); }
  if (D.late) parts.push(P('sub', 'Played late, for practice. This run is not on the leaderboard and does not count toward your streak.'));
  else { const fresh = reachedOn(key); if (fresh.length) parts.push(el(`<div class="earned"><div class="mrow">${reachedOn(key, true).join('')}</div><b>${fresh.length === 1 ? 'Badge Earned' : 'Badges Earned'}</b> ${esc(fresh.join('. '))}.</div>`)); }
  if (D.themed) parts.push(P('sub', 'These five rounds shared a thread, named in the Final Clue.'));
  const rows = el(`<ol class="rows tap">${D.results.map((r, i) => `<li><button type="button" data-i="${i}" aria-label="Round ${i + 1}: see the question and the answer"><span class="k">${i + 1}</span> <span>${MODES[r.mode].name}<br><span class="d">${esc((getRound(r.id) || {}).title || '')}: ${esc(r.detail)}${r.hints ? `, ${r.hints} hint${r.hints > 1 ? 's' : ''}` : ''}${r.bonus ? `, ${esc(r.tier.toLowerCase())} +${r.bonus}` : ''}</span></span> <span class="v">${r.score + (r.bonus || 0)}</span></button></li>`).join('')}<li><button type="button" data-i="${D.results.length}" aria-label="Final Clue: see the clue and the answer"><span class="k">F</span> <span>Final Clue<br><span class="d">wagered ${fmt(D.wager)}, ${D.fin.ok ? 'right' : 'wrong'}</span></span> <span class="v">${D.fin.ok ? '+' : '−'}${fmt(D.wager)}</span></button></li></ol>`);
  $$('button', rows).forEach(b => b.addEventListener('click', () => reviewUI(D, +b.dataset.i)));
  parts.push(P('sub', 'Tap a round to see its question, the answer and the source.'), rows);
  { const cold = D.results.filter(r => r.score < 40 && !r.hints && ((getRound(r.id) || {}).hints || []).length).length; // rounds missed with hints left untouched
    if (!D.late && key === today() && cold >= 2) parts.push(P('fine coldtip', `${cold} rounds today scored under 40 with no hint taken. ${HINT_PRICE}`)); }
  const ta = el(`<textarea class="share" id="share-text" readonly aria-label="Result as text">${esc(shareText(D, place))}</textarea>`);
  const more = el('<details class="more"><summary>Other ways to share</summary><div></div></details>');
  $('div', more).append(P('fine', 'The button at the bottom of the screen sends your result as one link. These are for when a link will not do.'), button('Picture of the result', () => shareCard(D, place), 'ghost'), ta, button('Copy as text', () => copyText(ta.value, 'Copied. No answers in it.'), 'ghost'));
  parts.push(rateBlock(D, key), D.late ? button('Back', () => go('me'), 'ghost') : button(S.name ? 'See today’s leaderboard' : 'Post your score to the leaderboard', () => go('board'), 'ghost'), P('fine', D.late ? 'A past day can be played once, for practice.' : 'The next daily trivia run unlocks at midnight, your time. Missing a day costs nothing.'), more, installNudge(), button('More to play: today’s puzzles, the endless trivia run and single games', () => go('home'), 'ghost'));
  const shareBtn = button('Share result', () => shareResult(D, place)); mount(parts); dock(shareBtn);
  // where the score stands today, once it has reached the board
  const placed = boardOn() && S.name && !D.late ? flushScores().then(() => fetchBoard(today(), 'daily')).then(data => {
    const p = placeIn(data, D.total); if (!p) return; place = p; S.place = { k: today() + '|daily', score: D.total, ...p }; save();
    if (rank.isConnected) { rank.textContent = rankText(p); ta.value = shareText(D, p); }
  }).catch(() => { /* the result still shares without a rank */ }) : null;
  // the card is registered once the rank is known, or after two seconds without it, and the share button waits for the card
  shareGate(shareBtn, D, (placed ? Promise.race([placed, sleep(2000)]) : Promise.resolve()).then(() => prepShare(D, place)));
}

/* ---------------------------------------------------------------- map room */
/* Your record: everything here is worked out from the runs saved on this device (the last 60 days). */
function recordBlock() {
  const keys = Object.keys(S.daily).filter(onTime).sort(); if (!keys.length && !(S.run && S.run.n)) return [];
  const totals = keys.map(k => S.daily[k].total), avg = totals.length ? totals.reduce((a, b) => a + b, 0) / totals.length : 0;
  let longest = 0, run = 0, prev = null; for (const k of keys) { const d = dateOf(k); run = prev && Math.round((d - prev) / 864e5) === 1 ? run + 1 : 1; longest = Math.max(longest, run); prev = d; }
  const tile = (v, label) => `<div><b>${v}</b> <span>${label}</span></div>`;
  const out = [el('<h2 class="h1" style="font-size:22px">Your record</h2>'), el(`<div class="tiles">${tile(fmt(keys.length), keys.length === 1 ? 'daily trivia run' : 'daily trivia runs')}${tile(fmt(dayStreak()), 'day streak')}${tile(fmt(Math.max(longest, S.life.sm || 0)), 'longest streak')}${tile(totals.length ? fmt(Math.round(avg)) : '–', 'average score')}${tile(totals.length ? fmt(Math.max(...totals)) : '–', 'best score')}${tile(fmt(S.best.streak || 0), 'best endless streak')}</div>`)];
  // the last four weeks, oldest first: a filled square for a run played on its day, a ring for one played late, a dot for a miss
  const cells = []; for (let i = 27; i >= 0; i--) { const d = new Date(); d.setDate(d.getDate() - i); const k = dayKey(d), n = dayNo(d), D = S.daily[k], st = n < 1 ? 'pre' : onTime(k) ? 'on' : D && D.done ? 'late' : i === 0 ? 'now' : 'miss'; cells.push(`<i class="${st}" title="${esc(dayLabel(d))}"></i>`); }
  const played = cells.filter(c => c.includes('"on"')).length;
  out.push(el(`<div class="card"><h3>The last four weeks</h3><div class="cal" role="img" aria-label="${played} daily trivia run${played === 1 ? '' : 's'} played on the day in the last four weeks">${cells.join('')}</div><p class="fine">Filled: played that day. Ring: played late. Today is outlined.</p></div>`));
  const by = {}; for (const k of keys) for (const r of S.daily[k].results) { (by[r.mode] = by[r.mode] || []).push(r.score); }
  const rows = Object.keys(MODES).filter(m => by[m]).map(m => { const a = by[m].reduce((x, y) => x + y, 0) / by[m].length; return `<li><span class="k"></span> <span>${esc(MODES[m].name)}<br><span class="d">${by[m].length} round${by[m].length === 1 ? '' : 's'}</span></span> <span class="v">${Math.round(a)}<small> avg</small></span></li>`; });
  if (rows.length) out.push(el(`<ol class="rows byg">${rows.join('')}</ol>`));
  return out;
}
/* Past dailies: the last two weeks. A day you played shows its result; a day you missed can be played once, for practice. */
function pastBlock() {
  const rows = []; for (let i = 1; i <= 14; i++) { const d = new Date(); d.setDate(d.getDate() - i); const n = dayNo(d); if (n < 1) break; const k = dayKey(d), D = S.daily[k];
    rows.push(`<li><span class="k">№${n}</span> <span>${esc(dayLabel(d))}<br><span class="d">${D && D.done ? `${D.results.map(r => SQ[band(r.score)]).join(' ')} ${D.fin.ok ? '◆' : '◇'}${D.late ? ' played late' : ''}<br><button type="button" class="linkb" data-r="${k}">See the questions</button>` : D ? 'started late, not finished' : 'not played'}</span></span> <span class="v">${D && D.done ? starHTML(D.total) + fmt(D.total) : `<button type="button" class="btn ghost small" data-k="${k}">${D ? 'Go on' : 'Play'}</button>`}</span></li>`); }
  if (!rows.length) return [];
  const list = el(`<ol class="rows past">${rows.join('')}</ol>`); $$('button[data-k]', list).forEach(b => b.addEventListener('click', () => { S.late = b.dataset.k; go('late'); }));
  $$('button[data-r]', list).forEach(b => b.addEventListener('click', () => reviewUI(S.daily[b.dataset.r], 0, true)));
  return [el('<h2 class="h1" style="font-size:22px">Past dailies</h2>'), list, P('fine', 'A missed day can be played for practice. It does not go on the leaderboard or count toward your streak.')];
}
/* Daily Puzzles: the second daily run, five games played by moving pieces (puzui.js holds the screens, puz.js the rules). It shares this
   file's furniture: the tabs, the dock, the header, saving, the score queue and the leaderboard. */
const PZ = makePuzzles({ S, save, mount, dock, button, el, P, tabs, metaRow, toast, esc, fmt, go, render: () => render(), today, dayLabel, queueScore, stamp, sfx, copyText, SQ, BUILD, SITE: () => SITE, header: () => header(), board: mode => { BV.mode = mode; BV.back = 0; go('board'); } });
function homeUI() {
  checkBadges();
  const D = S.daily[today()], n = dayNo();
  const parts = [tabs('home'), installNudge(true), el('<h1 class="h1">Games</h1>')];
  const PL = !(D && D.done) && S.played && S.played[today()];
  const card = el(`<div class="today"><p class="n">Daily Trivia № ${n}</p><p>${D && D.done ? `Finished with ${fmt(D.total)} points${kudos(D.total) ? `: a ${kudos(D.total) === 2 ? 'great' : 'good'} score` : ''}.` : PL ? `Already played: ${fmt(PL.score)} points.` : D && (D.idx > 0 || (D.cur && (D.cur.r || D.cur.h || D.cur.g != null))) ? `In progress: round ${Math.min(D.idx + 1, 5)} of 5, ${fmt(sum(D))} points so far.` : `Five rounds and a Final Clue with a wager. The same run for everyone today.${n >= SPEED_FROM ? ' Quick, solid answers earn a speed bonus.' : ` A speed bonus for quick, solid answers starts with Daily Trivia № ${SPEED_FROM}.`}`}</p></div>`);
  card.append(button(D && D.done ? 'See today’s result' : PL ? 'See today’s score' : D && D.idx > 0 ? 'Pick up where you left off' : 'Start today’s trivia', () => go('daily')));
  parts.push(card, PZ.card(), runCard(), el('<h2 class="h1" style="font-size:22px">Single games</h2>'), modeList());
  mount(parts); dock();
}

/* ---------------------------------------------------------------- a finished daily trivia run, question by question.
   Each page shows what was asked, the answer, what the player said where that was kept, the explanation and the source.
   Runs finished before December 8, 2026 kept only the score and a short note, so those pages show the result without the player's own answer. */
const saidOf = sv => { const o = {}; for (const k of ['g', 'g1', 'g2', 'a1', 'a2', 'o', 's', 'm']) if (sv[k] != null) o[k] = sv[k]; return o; };
const estWords = r => { // the estimate screen's own wording for a value, for use outside it
  const f = (v, d) => r.year ? String(Math.round(v)) : FMT(v, d), minus = t => String(t).replace('-', '−'), unit = t => r.unit === '%' || r.unit === '°' ? t + r.unit : r.unit ? `${t} ${r.unit}` : t, inp = r.input, ans = r.answer();
  return { ans, exact: inp.type === 'range' ? `${f(ans, 0)}%` : unit(minus(f(ans, r.digits ?? 0))), show: v => inp.type === 'range' ? inp.buckets[v].label : unit(minus(f(v, Number.isInteger(v) ? 0 : 1))) };
};
function reviewUI(D, i, fromGames) {
  const n = D.results.length, isF = i >= n, where = `Daily Trivia № ${D.n}, ${isF ? 'Final Clue' : `round ${i + 1} of ${n}`}`;
  const back = fromGames ? () => go('me') : () => render(), backLabel = fromGames ? 'Back' : 'Back to the result';
  const exit = button(backLabel, back, 'ghost small'); exit.style.alignSelf = 'flex-start';
  const parts = [tabs(fromGames || D.late ? 'home' : 'daily')], asked = t => el(`<h1 class="prompt">${esc(t)}</h1>`);
  let after = null;
  if (isF) {
    const F = getFinal(D.fid), ok = D.fin.ok;
    CUR = { r: { id: F.id, mode: 'final', prompt: F.clue }, ctx: { left: where + ', review', sv: {} } };
    parts.push(metaRow(where, 'Review'), exit, P('sub', `The category was <b>${esc(F.category)}</b>.`), el(`<p class="clue">${esc(F.clue)}</p>`),
      el(`<div class="stamp">${ok ? '+' : '−'}${fmt(D.wager)}<small>${ok ? 'wager won' : 'wager lost'}</small></div>`), el(`<h1 class="verdict">Answer: ${esc(F.answer)}</h1>`),
      P('sub', `You wrote: <b>${esc(D.fin.text)}</b>${D.fin.appeal ? ' (counted on appeal)' : ''}`), ...(!ok && decoyIn(D.fin.text, decoysOf(F)) ? [P('sub', esc(otherName(F, D.fin.text)))] : []), P('explain', esc(F.explain)), ...deepBlock(F), sourcesBlock(F));
  } else {
    const res = D.results[i], r = getRound(res.id), said = res.said || {}, e = r.engine || r.mode;
    if (r.views && !plated()) return withPlates(() => reviewUI(D, i, fromGames));
    CUR = { r, ctx: { left: where + ', review', sv: { ...said, r: res } } };
    const note = [res.detail, res.hints ? `${res.hints} hint${res.hints > 1 ? 's' : ''}` : '', res.bonus ? `${res.tier.toLowerCase()} +${res.bonus}` : ''].filter(Boolean).join(', ');
    const mark = () => stamp(res.score, res.max || 100, note), you = t => P('sub', `You said: <b>${t}</b>`);
    const label = c => typeof c === 'string' ? c : c.n ? c.n + (c.tr ? ` (${c.tr})` : '') : c.t;
    const picked = (choices, g, right) => g != null && g !== right && choices[g] != null ? [you(`<span style="font-family:var(--scripts)">${esc(label(choices[g]))}</span>`)] : [];
    parts.push(metaRow(where, MODES[gameOf(res.mode)].name + (r.subject ? ': ' + r.subject : ''), gameOf(res.mode)), exit);
    if (e === 'lang') {
      const B = roundBits(r), c = r.choices[r.correct];
      parts.push(asked(r.prompt), B.showsHTML(), B.signHTML(true), B.figHTML(), B.evHTML(), B.givenHTML(), B.cluesHTML(), choiceList(r.choices, {}, null, { done: said.g ?? null, correct: r.correct }), mark(),
        el(`<h1 class="verdict">Answer: <span style="font-family:var(--scripts)">${esc(label(c))}</span></h1>`), ...picked(r.choices, said.g, r.correct));
      if (r.parts) parts.push(el(`<div class="card"><h3>${esc(r.partsTitle || 'In detail')}</h3><div class="parts">${r.parts.map(p => `<span class="n">${esc(p.n)}</span> <span class="tr">${esc(p.tr || '')}</span> <span class="en">${esc(p.en || '')}</span>`).join('')}</div></div>`));
      parts.push(P('explain', esc(r.explain)));
    } else if (e === 'sort') {
      parts.push(asked(r.prompt), roundBits(r).showsHTML(), mark(), el('<h1 class="verdict">The two groups</h1>'), sortKey(r, said.s), P('explain', esc(r.explain)));
    } else if (e === 'match') {
      parts.push(asked(r.prompt), roundBits(r).showsHTML(), mark(), el('<h1 class="verdict">The pairs</h1>'), matchKey(r, said.m), P('explain', esc(r.explain)));
    } else if (e === 'spot') {
      const name = k => (r.zones.find(z => z.k === k) || {}).t || '';
      parts.push(asked(r.prompt), mark(), el(`<h1 class="verdict">Answer: ${esc(name(r.correct))}</h1>`), ...(said.g != null && said.g !== r.correct ? [you(esc(name(said.g)))] : []), spotFigure(r, said.g, true), P('explain', esc(r.explain)));
    } else if (e === 'order') {
      const B = roundBits(r);
      parts.push(asked(r.prompt), B.showsHTML(), B.figHTML(), B.evHTML(), B.givenHTML(), mark(), el('<h1 class="verdict">The right order</h1>'), orderKey(r, said.o), P('explain', esc(r.explain)));
    } else if (e === 'est') {
      const W = estWords(r), inp = r.input, used = said.g2 != null && said.g2 !== said.g1;
      parts.push(asked(r.prompt), el(`<dl class="given">${r.given.map(([k, v]) => `<dt>${esc(k)}</dt><dd>${esc(v)}</dd>`).join('')}</dl>`));
      if (r.bench) parts.push(P('hint', `<b>Second look.</b> ${esc(r.bench())}`));
      parts.push(mark(), el(`<h1 class="verdict">The answer: ${esc(W.exact)}</h1>`));
      if (said.g1 != null) parts.push(you(used ? `${esc(W.show(said.g1))}, then revised to ${esc(W.show(said.g2))}` : esc(W.show(said.g1))));
      if (inp.type === 'range') parts.push(choiceList(inp.buckets.map(b => b.label), {}, null, { two: false, done: (used ? said.g2 : said.g1) ?? null, correct: inp.buckets.findIndex(b => W.ans >= b.lo && W.ans < b.hi) }));
      else if (said.g1 != null) parts.push(numberLine(r, W.ans, said));
      parts.push(el(`<div class="card"><h3>The quick route</h3><p class="explain">${esc(r.mental)}</p></div>`));
    } else if (e === 'geo') {
      const A = r.answer, kind = r.kind, geo0 = r.views[0].geo, plate = el(`<div class="plate">${plateSVG(r, 'reveal')}</div>`), svg = $('svg', plate), ov = $('.ov', svg);
      zoomable(plate, svg, false);
      if (said.g != null && ov) {
        if (kind === 'imgpin') { const a = G.xy(geo0, A.lon, A.lat), g = G.xy(geo0, said.g[0], said.g[1]); ov.innerHTML = `<path class="link" d="M${g[0].toFixed(1)},${g[1].toFixed(1)}L${a[0].toFixed(1)},${a[1].toFixed(1)}"/>${A.region ? '' : tgtMark(a)}${pinMark(g)}`; }
        else if (kind === 'parallel') { const y = G.xy(geo0, geo0.lw, said.g)[1].toFixed(1); ov.innerHTML = `<path class="gline halo" d="M0,${y}H${geo0.w}"/><path class="gline" d="M0,${y}H${geo0.w}"/>`; }
      }
      const c = (r.sources || []).find(s => /^Image:/.test(s.t)), isImg = r.views[0].svg && r.views[0].svg.includes('<image');
      parts.push(asked(r.prompt), plate, isImg && c ? P('credit', esc(c.t)) : null);
      if (kind === 'choice') parts.push(choiceList(A.choices, {}, null, { done: said.g ?? null, correct: A.correct }));
      parts.push(mark(), el(`<h1 class="verdict">${esc(geoVerdict(r, res))}</h1>`));
      if (said.g != null && kind === 'parallel') parts.push(P('fine', 'Dashed line: your guess. Solid line: the answer.'));
      if (said.g != null && kind === 'imgpin' && !A.region) parts.push(P('fine', 'Pin: your guess. Green target: the answer.'));
      parts.push(ringNote(r), notesList(r.reveal.notes), P('explain', esc(r.explain)));
    } else if (e === 'exp') {
      const X = EXP[r.id], fig = (v, t) => `<figure><div class="stage">${X.panel(v)}</div><figcaption><b>${esc(t)}</b> ${esc(X.caption(v) || '')}</figcaption></figure>`;
      parts.push(el(`<div class="stage">${X.panel('setup')}</div>`), P('explain', esc(r.setup)), asked(r.q1.prompt), choiceList(r.q1.choices, {}, null, { two: false, done: said.a1 ?? null, correct: r.q1.correct }), P('explain', esc(r.r1)),
        el(`<p class="vary">${esc(r.vary)}</p>`), asked(r.q2.prompt), choiceList(r.q2.choices, {}, null, { two: false, done: said.a2 ?? null, correct: r.q2.correct }), stamp(res.score, 100, res.detail + ' called' + (res.bonus ? `, ${res.tier.toLowerCase()} +${res.bonus}` : '')),
        el(`<div class="pair${X.stack ? ' stack' : ''}">${fig('A', 'Before.')}${fig('B', 'After the change.')}</div>`), P('explain', esc(r.r2)), el(`<ol class="notes"><li><span>→</span><div>${esc(r.friend)}</div></li></ol>`));
      after = () => { if (X.animate) $$('svg[data-race]', view).forEach(s => X.animate(s, calm())); if (X.wire) X.wire(view); };
    } else parts.push(asked(r.prompt || r.title || ''), mark(), P('explain', esc(r.explain || '')));
    if (r.assumptions) parts.push(P('fine', '<b>Assumes:</b> ' + esc(r.assumptions)));
    parts.push(...deepBlock(r), sourcesBlock(r));
  }
  mount(parts); view.classList.add('review');
  dock(i > 0 ? button('Previous', () => reviewUI(D, i - 1, fromGames), 'ghost nb') : null, isF ? button(backLabel, back) : button(i === n - 1 ? 'The Final Clue' : 'Next question', () => reviewUI(D, i + 1, fromGames)));
  if (after) queueMicrotask(after);
}

/* ---------------------------------------------------------------- moving to another phone.
   Everything the game knows about a player is saved in this browser. A transfer code carries a copy to another phone: this phone sends the
   copy to the leaderboard database and shows a ten-character code; the other phone types the code and takes the copy over, including
   the device id, so the player keeps the same place on the leaderboard. A code works for 14 days. */
const KEY = 'dailyvibe.v1';
const showCode = c => c.slice(0, 5) + ' ' + c.slice(5);
function moveUI(arriving) {
  const parts = [tabs('home'), el('<h1 class="h1">Move to another phone</h1>'), P('explain', 'Your streak, badges, record and leaderboard name are saved in this browser only. A transfer code carries them to another phone or browser.')];
  // ---- this phone gives a code
  const give = el('<section class="card move"><h3>From this phone</h3><p class="fine">Get a code here, then type it on the other phone. It works for 14 days, and this phone keeps everything too.</p><p class="code" aria-live="polite" hidden></p><p class="err" role="alert" hidden></p></section>');
  const codeP = $('.code', give), gErr = $('.err', give), get = button('Get a transfer code', () => {
    get.disabled = true; gErr.hidden = true; let copy = JSON.parse(JSON.stringify(S)); if (JSON.stringify(copy).length > 350000) delete copy.asked; // the list of endless questions already asked is the bulky part
    saveBackup(S.dev, copy).then(c => { if (typeof c !== 'string' || c.length !== 10) throw new Error('no code'); codeP.textContent = showCode(c); codeP.hidden = false; get.textContent = 'Get a new code'; })
      .catch(() => { gErr.textContent = navigator.onLine === false ? 'You are offline. Try again when you are connected.' : 'The code could not be made just now. Try again in a minute.'; gErr.hidden = false; }).finally(() => { get.disabled = false; });
  }, 'ghost');
  give.append(get);
  // ---- this phone takes a code
  const takeBox = el('<section class="card move"><h3>To this phone</h3><p class="fine">Type the code shown on the other phone.</p><div class="entry"><input id="move-code" type="text" inputmode="text" autocapitalize="characters" autocomplete="off" spellcheck="false" maxlength="14" aria-label="Transfer code" placeholder="XXXXX XXXXX"></div><p class="err" role="alert" hidden></p><div class="found" hidden></div></section>');
  const input = $('input', takeBox), tErr = $('.err', takeBox), found = $('.found', takeBox);
  const look = button('Find my progress', () => {
    const code = input.value.toUpperCase().replace(/[^0-9A-F]/g, ''); tErr.hidden = true; found.hidden = true;
    if (code.length !== 10) { tErr.textContent = 'A transfer code has ten characters: the digits 0 to 9 and the letters A to F.'; tErr.hidden = false; return; }
    look.disabled = true;
    loadBackup(code).then(p => {
      if (!p || typeof p !== 'object' || !p.dev || typeof p.daily !== 'object') { tErr.textContent = 'No progress was found under that code. Check it, or get a new one: a code works for 14 days.'; tErr.hidden = false; return; }
      const runs = d => Object.values(d || {}).filter(x => x && x.done).length, mine = runs(S.daily), theirs = runs(p.daily);
      found.replaceChildren(P('explain', `Found: <b>${esc(p.name || 'a player with no name yet')}</b>, with ${theirs} finished daily trivia run${theirs === 1 ? '' : 's'}.`), P('fine', mine || S.name ? `Bringing it here replaces what this phone has now (${S.name ? esc(S.name) + ', ' : ''}${mine} finished daily trivia run${mine === 1 ? '' : 's'}). That cannot be undone.` : 'This phone has nothing saved yet, so nothing is lost.'),
        button('Bring it to this phone', () => { try { localStorage.setItem(KEY, JSON.stringify({ ...p, view: 'home' })); } catch (e) { tErr.textContent = 'This browser would not save it. Free some space and try again.'; tErr.hidden = false; return; } location.reload(); }));
      found.hidden = false;
    }).catch(() => { tErr.textContent = navigator.onLine === false ? 'You are offline. Try again when you are connected.' : 'The code could not be checked just now. Try again in a minute.'; tErr.hidden = false; }).finally(() => { look.disabled = false; });
  }, 'ghost');
  input.addEventListener('keydown', e => { if (e.key === 'Enter') look.click(); });
  takeBox.append(look);
  parts.push(...(arriving ? [takeBox] : [give, takeBox]));
  mount(parts); dock(button('Back', () => (arriving ? render() : go('me'))));
}

/* ---------------------------------------------------------------- how to play: shown once, after the name and before the first game */
function howUI(to) {
  const label = to === 'run' ? 'Start the endless trivia run' : to && to.startsWith('free:') ? 'Start playing' : to ? 'Start today’s trivia' : 'Back';
  const steps = [`Five rounds from five games, 100 points each. Unsure? Take a hint: it costs ${HINT_COST}, and a miss can cost the round.`,
    `A solid answer inside ${SPEED[SPEED.length - 1][0]} seconds earns a speed bonus of up to ${SPEED[0][1]}.`,
    'Then one Final Clue, the hardest question of the day. You see its category, wager any part of your score, and answer. Right adds the wager. Wrong takes it away.',
    'Your result shares as a row of squares. It never gives away an answer.'];
  const sq = c => `<span class="sq"><i class="${c}"></i></span>`;
  mount([tabs(to === 'daily' ? 'daily' : 'home'), el('<h1 class="h1">How to play</h1>'), notesList(steps),
    el(`<div class="card legend"><h3>Reading the squares</h3><ul><li>${sq('b2')} <span>85 points or more</span></li><li>${sq('b1')} <span>40 to 84 points</span></li><li>${sq('b0')} <span>Under 40</span></li><li>${sq('fin b2')} <span>The Final Clue, filled when you get it right</span></li></ul></div>`),
    P('fine', 'Everyone gets the same run each day, and a new one unlocks at midnight, your time. Miss a day and nothing is lost. The endless trivia run and the single games are open any time.')]);
  dock(button(label, () => { S.how = 1; save(); if (to) render(); else go('me'); }));
}

/* ---------------------------------------------------------------- the hall of badges: ladders to climb, a ladder for every game,
   and a few one-off feats. A badge is kept once earned. The counts behind them are kept for good, because the device only stores
   the last 60 daily trivia runs. Every badge is a struck medal (medal, below); the metal says how far up its ladder it is. */
const BICON = {
  days: '<path d="M4 25h26"/><path d="M9 25a8 8 0 0 1 16 0"/><path d="M17 9v4M7 14.500l2.800 2.800M27 14.500l-2.800 2.800"/>',
  runs: '<rect x="6" y="8" width="22" height="20" rx="2"/><path d="M6 14h22M12 5v6M22 5v6"/><path d="M12 21l3.500 3.500 6.500-7"/>',
  top: '<path d="M3 29l10-16 5 8 3-5 10 13z"/><path d="M13 13V4l7 3-7 3"/>',
  fin: '<path d="M9 7h16l5 7-13 15L4 14z"/><path d="M4 14h26M13 7l-3 7 7 15 7-15-3-7"/>',
  hard: '<path d="M17 4l3.800 8 8.700 1.100-6.400 6 1.700 8.700L17 23.500l-7.800 4.300 1.700-8.700-6.400-6 8.700-1.100z"/>',
  light: '<path d="M19 3L7 19h8l-2 12 13-17h-8z"/>',
  chain: '<path d="M17 17c-3-5-6-7-9-7a7 7 0 0 0 0 14c3 0 6-2 9-7zm0 0c3 5 6 7 9 7a7 7 0 0 0 0-14c-3 0-6 2-9 7z"/>',
  qs: '<path d="M11 12.500a6 6 0 1 1 9 5.200c-2 1.200-3 2.300-3 4.800"/><circle cx="17" cy="28.500" r="1.200"/>',
  sweep: '<rect x="4" y="7" width="7" height="7"/><rect x="13.500" y="7" width="7" height="7"/><rect x="23" y="7" width="7" height="7"/><rect x="8.750" y="19" width="7" height="7"/><rect x="18.250" y="19" width="7" height="7"/>',
  allin: '<ellipse cx="17" cy="11" rx="10" ry="4"/><path d="M7 11v6c0 2.200 4.500 4 10 4s10-1.800 10-4v-6"/><path d="M7 17v6c0 2.200 4.500 4 10 4s10-1.800 10-4v-6"/>',
  eight: '<circle cx="17" cy="17" r="12"/><path d="M17 5v3M17 26v3M5 17h3M26 17h3"/><path d="M22 12l-3 7-7 3 3-7z"/>',
  board: '<circle cx="12" cy="12" r="4"/><circle cx="23.500" cy="13" r="3.500"/><path d="M4 28c0-5 3.500-8 8-8s8 3 8 8"/><path d="M22 20.200c4.500-.500 8 2.300 8 7.800"/>',
  nohint: '<path d="M17 5a8 8 0 0 0-4.500 14.600V23h9v-3.400A8 8 0 0 0 17 5z"/><path d="M13.500 27h7"/><path d="M6 5l22 24"/>',
  bolt5: '<circle cx="17" cy="17" r="13"/><path d="M18.500 7l-7 10h5l-1.500 9 8-11h-5z"/>',
};
const TRACKS = [
  { id: 'days', name: 'Days In A Row', steps: [3, 7, 14, 30, 60, 100], val: L => L.sm, now: L => `Best ${fmt(L.sm)}`, goal: s => `${s} days in a row` },
  { id: 'runs', name: 'Daily Trivia Runs', steps: [1, 10, 25, 50, 100], val: L => L.runs, now: L => fmt(L.runs), goal: s => s === 1 ? 'your first daily trivia run' : `${s} daily trivia runs` },
  { id: 'top', name: 'Best Daily Score', steps: [600, 800, 1000, 1200, 1400], val: L => L.top, now: L => fmt(L.top), goal: s => `${fmt(s)} points in a daily trivia run` },
  { id: 'fin', name: 'Final Clues Right', steps: [1, 5, 25, 50], val: L => L.fin, now: L => fmt(L.fin), goal: s => s === 1 ? 'a Final Clue answered right' : `${s} Final Clues right` },
  { id: 'hard', name: 'Hard Final Clues', steps: [1, 5, 15, 40], val: L => L.hard || 0, now: L => fmt(L.hard || 0), goal: s => s === 1 ? `a Final Clue rated ${FINAL_MIN} or harder answered right` : `${s} Final Clues rated ${FINAL_MIN} or harder answered right` },
  { id: 'light', name: 'Lightning Solves', steps: [1, 10, 50, 100], val: L => L.light, now: L => fmt(L.light), goal: s => s === 1 ? 'a Lightning Solve' : `${s} Lightning Solves` },
  { id: 'chain', name: 'Endless Streak', steps: [5, 10, 25, 50, 100], val: () => S.best.streak || 0, now: () => `Best ${fmt(S.best.streak || 0)}`, goal: s => `${s} solid rounds in a row in the endless trivia run` },
  { id: 'qs', name: 'Questions Answered', steps: [50, 250, 1000, 5000], val: L => L.qs, now: L => fmt(L.qs), goal: s => `${fmt(s)} questions answered` },
].map(t => ({ ...t, icon: BICON[t.id] }));
// a ladder for every game, counted in questions answered there
const GAME_TRACKS = Object.keys(MODES).map(m => ({ id: 'g-' + m, game: m, name: MODES[m].name, label: MODES[m].short || MODES[m].name, icon: ICON[m], steps: [5, 25, 100, 250], val: L => L.games[m] || 0, now: L => fmt(L.games[m] || 0), goal: s => `${s} questions answered in ${MODES[m].name}` }));
const LADDERS = [...TRACKS, ...GAME_TRACKS];
const FEATS = [
  { id: 'sweep', name: 'Five Full Squares', how: 'Score a full square on all five rounds of one daily trivia run', val: L => L.sweep },
  { id: 'allin', name: 'Full Wager Won', how: 'Wager every point on the Final Clue and answer it right', val: L => L.allin },
  { id: 'nohint', name: 'No Hints Used', how: 'Finish a daily trivia run without taking a hint', val: L => L.nohint },
  { id: 'bolt5', name: 'Five Lightning Solves', how: 'Five Lightning Solves in one daily trivia run', val: L => L.bolt5 },
  { id: 'eight', name: 'Every Game Played', how: 'Answer a question in every one of the games', val: L => Object.keys(MODES).every(m => L.games[m] > 0) },
  { id: 'board', name: 'Friends Board Joined', how: 'Join or start a friends board', val: () => S.groups.length > 0 },
].map(f => ({ ...f, icon: BICON[f.id] }));
const BADGE_TOTAL = LADDERS.reduce((a, t) => a + t.steps.length, 0) + FEATS.length;
const METALS = ['bronze', 'silver', 'gold', 'jade', 'onyx'], METAL_NAME = { bronze: 'bronze', silver: 'silver', gold: 'gold', jade: 'jade', onyx: 'onyx', aurora: 'neon' };
const metalOf = (i, n) => n > 1 && i === n - 1 ? 'aurora' : METALS[Math.min(i, METALS.length - 1)]; // the top step of every ladder is the neon one
const RAYS = 'M50 1l8.600 28.200 26-13.800-13.800 26L99 50l-28.200 8.600 13.800 26-26-13.800L50 99l-8.600-28.200-26 13.800 13.800-26L1 50l28.200-8.600-13.800-26 26 13.800z';
// One medal: a milled rim, a face with a few engraved contour lines, the icon, and the step's number if it has one.
// A feat sits on an eight-pointed compass star. A badge not yet earned is an empty socket.
function medal({ icon, metal, num, star, locked }) {
  const big = num == null, ico = `<g class="ico" transform="${big ? 'translate(27 27) scale(1.353)' : 'translate(31.300 20.500) scale(1.1)'}">${icon}</g>`;
  const body = (locked ? '<circle class="rim" cx="50" cy="50" r="45"/><circle class="face" cx="50" cy="50" r="38.500"/>'
    : '<circle class="rim" cx="50" cy="50" r="46"/><circle class="mill" cx="50" cy="50" r="46"/><circle class="face" cx="50" cy="50" r="38.500"/><path class="topo" d="M17 60c9-9 19-3 28-9s16-15 37-9M21 71c11-7 20-1 29-6s13-8 28-6M27 31c7-6 14-2 20-7s12-6 22-2"/><path class="glint" d="M19 38A33 33 0 0 1 50 16"/>')
    + ico + (big ? '' : `<text class="num" x="50" y="79">${esc(String(num))}</text>`);
  return `<svg class="medal ${locked ? 'locked' : 'm-' + metal}" viewBox="0 0 100 100" aria-hidden="true">${star ? `<path class="ray" d="${RAYS}"/><g transform="translate(9 9) scale(.82)">${body}</g>` : body}</svg>`;
}
const haveB = id => !!S.badges[id], rankOf = t => t.steps.filter(s => haveB(`${t.id}:${s}`)).length;
// the medal a ladder shows: its highest step earned, or the socket for its first
const ladderMedal = (t, i = rankOf(t) - 1, num = true) => i < 0 ? medal({ icon: t.icon, locked: true, num: num ? fmt(t.steps[0]) : null }) : medal({ icon: t.icon, metal: metalOf(i, t.steps.length), num: num ? fmt(t.steps[i]) : null });
const featMedal = f => medal({ icon: f.icon, metal: 'gold', star: true, locked: !haveB(f.id) });
const whenText = d => d === 'before' ? 'earlier' : d ? dateOf(d).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' }) : '';
const gameOf = m => MODES[m] ? m : 'geo'; // a city pinned in the endless trivia run is a geography question
// one question answered, in any part of the game
function lifeRound(res, late) { const L = S.life, g = gameOf(res.mode); L.qs++; L.games[g] = (L.games[g] || 0) + 1; if (!late && res.bonus && res.tier === SPEED[0][2]) L.light++; }
// a daily trivia run finished on its own day
function lifeDaily(D, k) {
  const L = S.life; if (L.sl === k) return;
  L.runs++; L.top = Math.max(L.top, D.total || 0); if (D.fin && D.fin.ok) L.fin++;
  if (D.results.length === 5 && D.results.every(r => band(r.score) === 2)) L.sweep = 1;
  const bank = sum(D); if (D.fin && D.fin.ok && bank > 0 && D.wager >= bank) L.allin = 1;
  lifeExtras(L, D);
  const y = dateOf(k); y.setDate(y.getDate() - 1);
  L.sn = L.sl === dayKey(y) ? L.sn + 1 : 1; L.sl = k; L.sm = Math.max(L.sm, L.sn);
}
// counts added with the hall of badges: hard Final Clues right, a run with no hints, a run of five Lightning Solves
function lifeExtras(L, D) {
  if (D.fin && D.fin.ok && diffOf(D.fid) >= FINAL_MIN) L.hard = (L.hard || 0) + 1;
  const all = f => D.results.length === 5 && D.results.every(r => r && f(r));
  if (all(r => !r.hints)) L.nohint = 1;
  if (all(r => r.bonus && r.tier === SPEED[0][2])) L.bolt5 = 1;
}
// The first time this runs on a device, the counts are rebuilt from whatever is saved there, and anything already reached is marked quietly.
// A device that had its counts before the hall of badges gets the newer ones the same way: rebuilt from its saved runs, marked quietly.
function lifeInit() {
  if (S.life) {
    S.life.games ??= {};
    if (S.life.hard == null) { const L = S.life; L.hard = 0; L.nohint = 0; L.bolt5 = 0; for (const k of Object.keys(S.daily)) if (onTime(k)) lifeExtras(L, S.daily[k]); checkBadges(true); save(); }
    return;
  }
  const L = S.life = { runs: 0, top: 0, fin: 0, light: 0, qs: 0, sm: 0, sn: 0, sl: '', sweep: 0, allin: 0, hard: 0, nohint: 0, bolt5: 0, games: {} };
  const bump = (m, n = 1) => { const g = gameOf(m); L.games[g] = (L.games[g] || 0) + n; };
  for (const k of Object.keys(S.daily).sort()) {
    const D = S.daily[k];
    for (const r of D.results || []) { if (!r) continue; L.qs++; bump(r.mode); if (!D.late && r.bonus && r.tier === SPEED[0][2]) L.light++; }
    if (onTime(k)) lifeDaily(D, k);
  }
  if (S.run) { L.qs += S.run.n || 0; for (const [m, n] of Object.entries(S.run.mc || {})) if (n) bump(m, n); }
  for (const [m, n] of Object.entries(S.fn || {})) if (n) { L.qs += n; bump(m, n); }
  checkBadges(true); save();
}
// marks anything newly earned; says so, with the medal, unless asked to be quiet
function checkBadges(quiet) {
  const L = S.life, when = quiet ? 'before' : today(), got = [];
  for (const t of LADDERS) { const v = t.val(L); let top = -1; t.steps.forEach((s, i) => { if (v >= s && !S.badges[`${t.id}:${s}`]) { S.badges[`${t.id}:${s}`] = when; top = i; } }); if (top >= 0) got.push({ title: tc(t.goal(t.steps[top])), svg: ladderMedal(t, top) }); }
  for (const f of FEATS) if (f.val(L) && !S.badges[f.id]) { S.badges[f.id] = when; got.push({ title: f.name, svg: featMedal(f) }); }
  if (!got.length) return; save(); if (quiet) return;
  const show = () => { // never talk over another note: wait until the screen is clear
    if ($('.toast', document)) return setTimeout(show, 500);
    const t = el(`<div class="toast wide won" role="status">${got[0].svg}<div><b>${got.length === 1 ? 'Badge Earned' : got.length + ' Badges Earned'}</b><span>${esc(got.slice(0, 2).map(g => g.title).join(', '))}${got.length > 2 ? ' and more' : ''}</span></div></div>`);
    document.body.append(t); setTimeout(() => t.remove(), 3600);
  }; show();
}
// what was earned on one day, the highest step of each ladder only: its words and its medals
function reachedOn(day, medals) {
  const out = [];
  for (const t of LADDERS) { const i = t.steps.reduce((a, s, j) => S.badges[`${t.id}:${s}`] === day ? j : a, -1); if (i >= 0) out.push(medals ? ladderMedal(t, i) : tc(t.goal(t.steps[i]))); }
  for (const f of FEATS) if (S.badges[f.id] === day) out.push(medals ? featMedal(f) : f.name);
  return out;
}
// one badge, opened: what it is, how far along, and every step of its ladder with the day it was earned
function badgeSheet(b, from) {
  $$('.sheetwrap').forEach(x => x.remove());
  const L = S.life, lad = !!b.steps, v = lad ? b.val(L) : 0, next = lad ? b.steps.find(s => !haveB(`${b.id}:${s}`)) : null;
  const top = lad ? `<h3>${esc(b.name)}</h3><p>${esc(b.now(L))}${rankOf(b) ? `, ${METAL_NAME[metalOf(rankOf(b) - 1, b.steps.length)]} badge` : ''}</p>` : `<h3>${esc(b.name)}</h3><p>${esc(b.how)}.</p>`;
  const prog = lad ? (next ? `<div class="prog" role="img" aria-label="${fmt(Math.min(v, next))} of ${fmt(next)}"><i style="width:${(100 * clamp(v / next, 0, 1)).toFixed(1)}%"></i></div><p class="nx">Next: ${esc(b.goal(next))}. You are at ${fmt(v)}.</p>` : '<p class="nx" style="margin-top:14px">Every step earned.</p>')
    : `<p class="nx" style="margin-top:14px">${haveB(b.id) ? 'Earned' + (S.badges[b.id] === 'before' ? ' earlier.' : ' ' + whenText(S.badges[b.id]) + '.') : 'Not earned yet.'}</p>`;
  const steps = lad ? `<ol>${b.steps.map((s, i) => { const d = S.badges[`${b.id}:${s}`]; return `<li class="${d ? '' : 'off'}">${d ? medal({ icon: b.icon, metal: metalOf(i, b.steps.length) }) : medal({ icon: b.icon, locked: true })}<span>${esc(tc(b.goal(s)))}</span><em>${d ? whenText(d) : ''}</em></li>`; }).join('')}</ol>` : '';
  const wrap = el(`<div class="sheetwrap" role="dialog" aria-modal="true" aria-label="${esc(b.name)}"><div class="sheet"><div class="top">${lad ? ladderMedal(b) : featMedal(b)}<div>${top}</div></div>${prog}${steps}</div></div>`);
  const close = () => { wrap.remove(); document.removeEventListener('keydown', key); if (from && from.isConnected) from.focus(); }, key = e => { if (e.key === 'Escape') close(); };
  const done = button('Close', close, 'ghost'); wrap.firstChild.append(done); if (!lad) done.style.marginTop = '16px';
  wrap.addEventListener('click', e => { if (e.target === wrap) close(); }); document.addEventListener('keydown', key);
  document.body.append(wrap); done.focus();
}
function badgeBlock() {
  const L = S.life, got = Object.keys(S.badges).filter(k => S.badges[k]).length, by = {};
  const cell = (b, label, line) => { const on = b.steps ? rankOf(b) > 0 : haveB(b.id); by[b.id] = b;
    return `<button type="button" class="mdl${on ? ' on' : ''}" data-b="${b.id}" aria-label="${esc(b.name)}: ${on ? 'earned' : 'not earned yet'}${line ? ', ' + esc(line) : ''}">${b.steps ? ladderMedal(b) : featMedal(b)}<b>${esc(label)}</b>${line ? `<span>${esc(line)}</span>` : ''}</button>`; };
  const far = t => { const next = t.steps.find(s => !haveB(`${t.id}:${s}`)); return next ? `${fmt(Math.min(t.val(L), next))} / ${fmt(next)}` : 'Complete'; };
  const hall = el(`<div class="hall"><h3>Ladders</h3><div class="cells">${TRACKS.map(t => cell(t, t.name, far(t))).join('')}</div><h3>One-Time Badges</h3><div class="cells">${FEATS.map(f => cell(f, f.name, '')).join('')}</div><h3>Games</h3><div class="cells">${GAME_TRACKS.map(t => cell(t, t.label, far(t))).join('')}</div></div>`);
  hall.addEventListener('click', e => { const c = e.target.closest('.mdl'); if (c) badgeSheet(by[c.dataset.b], c); });
  return [el('<h2 class="h1" style="font-size:22px">Hall Of Badges</h2>'), P('sub', `${got} of ${BADGE_TOTAL} earned. Tap a badge to see its ladder.`), hall, P('fine', 'A badge is kept once earned. Missing a day never takes one away.')];
}

/* ---------------------------------------------------------------- boot */
new MutationObserver(ms => { for (const m of ms) for (const n of m.addedNodes) if (n.nodeType === 1) titleCase(n); }).observe(document.body, { childList: true, subtree: true }); titleCase(document.body); // every heading, as it arrives
$('#home').addEventListener('click', () => go(S.view === 'home' ? 'daily' : 'home'));
$('#menu').addEventListener('click', () => go(S.view === 'home' ? 'daily' : 'home'));
$('#snd').addEventListener('click', () => { S.mute = !S.mute; save(); header(); if (!S.mute) sfx.pin(); });
document.addEventListener('visibilitychange', () => { if (document.hidden) { if (syncDirty) syncNow(); return; } if (S.day !== today()) render(); pullNow(); checkBuild(); });
addEventListener('pageshow', () => checkBuild());
// The page and this script must come from the same build. A cached page running a newer script shows unstyled screens, so on a
// mismatch the offline cache is dropped and the page is loaded again from the network, once per build.
let healing = false;
// drop every stored copy of the site and load the page again from the network
function freshLoad(b) {
  let gone = false; const again = () => { if (gone) return; gone = true; const u = new URL(location.href); u.searchParams.set('v', b); location.replace(u.href); };
  const jobs = [];
  try { if (window.caches) jobs.push(caches.keys().then(ks => Promise.all(ks.filter(k => k.startsWith('dv-')).map(k => caches.delete(k))))); } catch (e) { /* carry on */ }
  try { if (navigator.serviceWorker) jobs.push(navigator.serviceWorker.getRegistrations().then(rs => Promise.all(rs.map(r => r.unregister())))); } catch (e) { /* carry on */ }
  Promise.all(jobs).catch(() => {}).then(again); setTimeout(again, 2500);
}
{
  const pageBuild = (document.querySelector('meta[name="dv-build"]') || {}).content || '';
  if (BUILD !== 'dev' && pageBuild !== BUILD) {
    let tried = true; try { tried = sessionStorage.getItem('dv-heal') === BUILD; if (!tried) sessionStorage.setItem('dv-heal', BUILD); } catch (e) { /* no session storage: never loop */ }
    if (!tried) { healing = true; freshLoad(BUILD); }
  }
}
// Tabs stay open for days. Each time the game comes back to the front it asks the site which build is current. On a screen with
// nothing in progress it moves to the new build at once; in the middle of a round it offers the reload instead.
let newBuild = null, lastCheck = 0;
const idle = () => ['home', 'board'].includes(S.view) || !$('.stamp, .opt, .globe, .plate, .entry, .slide, .cardview', document);
function checkBuild() {
  if (BUILD === 'dev' || !OFFLINE || healing || newBuild || Date.now() - lastCheck < 60000) return; lastCheck = Date.now();
  fetch('version.json?t=' + Date.now(), { cache: 'no-store' }).then(r => r.ok ? r.json() : null).then(v => {
    if (!v || !v.build || v.build === BUILD || newBuild) return; newBuild = v.build;
    let first = false; try { first = sessionStorage.getItem('dv-move') !== v.build; if (first) sessionStorage.setItem('dv-move', v.build); } catch (e) { /* offer the reload instead */ }
    if (first && idle()) { healing = true; return freshLoad(v.build); }
    updateReady = true; if (idle()) render();
  }).catch(() => { /* offline: nothing to do */ });
}
// a link ending in #board opens the leaderboard, whether the game is loading or already open
const toBoard = () => { const inv = /^#g=([a-f0-9]{8})$/i.exec(location.hash); if (inv) S.join = inv[1].toLowerCase(); if (location.hash !== '#board' && !inv) return false; S.day = today(); S.view = 'board'; try { history.replaceState(null, '', location.pathname + location.search); } catch (e) { /* file: pages */ } return true; };
toBoard(); addEventListener('hashchange', () => { if (toBoard()) { save(); render(); } });
{ const D = S.daily[today()]; try { const o = JSON.parse(localStorage.getItem(TKEY) || 'null'); if (D && D.cur && !D.cur.r && o && o.k === today() + ':' + D.idx && o.t > (D.cur.t || 0)) D.cur.t = o.t; } catch (e) { /* no saved clock */ } }
setInterval(tick, 200);
let updateReady = false;
if (OFFLINE && !healing && 'serviceWorker' in navigator) {
  const had = !!navigator.serviceWorker.controller;
  navigator.serviceWorker.register('sw.js').catch(() => { /* the game works without it */ });
  navigator.serviceWorker.addEventListener('controllerchange', () => { if (had && !updateReady) { updateReady = true; if (['home', 'board'].includes(S.view) || !$('.stamp, .opt, .globe, .plate, .entry', view)) render(); } });
}
lifeInit();
render();
pullNow();
checkBuild();
