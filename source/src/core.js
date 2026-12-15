// Shared pieces: storage, the daily schedule, scoring, answer matching.
import SHELF from './shelf.json';
import DIFF from './difficulty.json';
import DECOYS from './decoys.json';
import LEDGER from './served.json';
export const $ = (s, r = document) => r.querySelector(s);
export const $$ = (s, r = document) => [...r.querySelectorAll(s)];
export const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
export const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
export const KM = 6371;
export const fmt = (n, d = 0) => Number(n).toLocaleString('en-US', { minimumFractionDigits: d, maximumFractionDigits: d });
export function el(html) { const t = document.createElement('template'); t.innerHTML = html.trim(); return t.content.firstElementChild; }

/* ---------------------------------------------------------------- storage (one viewer, one browser) */
const KEY = 'dailyvibe.v1', OLD_KEY = 'oxbow.v1'; // the game was called Oxbow until 7 December 2026; saves carry over
const blank = () => ({ v: 1, mute: false, calm: false, seen: { geo: [], lang: [], est: [], exp: [], hist: [], sky: [], life: [], arts: [] }, daily: {}, free: null, view: null, day: null, run: null, best: { streak: 0 }, name: '', dev: '', out: [], sent: {}, asked: [] });
let mem = null;
export const store = {
  get data() {
    if (mem) return mem;
    try { const d = JSON.parse(localStorage.getItem(KEY) || localStorage.getItem(OLD_KEY)); if (d && d.v === 1) { mem = Object.assign(blank(), d); return mem; } } catch (e) { /* storage unavailable: play from memory */ }
    mem = blank(); return mem;
  },
  save() { try { localStorage.setItem(KEY, JSON.stringify(mem)); } catch (e) { /* ignore */ } },
};

export const SIDE = ['lang', 'est', 'exp', 'hist', 'sky', 'earth', 'life', 'matter', 'field', 'arts', 'built', 'ideas', 'world', 'logic']; // every category except geography
/* ---------------------------------------------------------------- bank access */
// Rounds on the shelf stay in the bank files but are not dealt: the ones tied closely to one player's home ground.
// Delete an id from shelf.json to bring its round back.
const OFF = new Set(SHELF), on = a => (a || []).filter(r => !OFF.has(r.id));
const GEO = on(window.OXBOW_GEO), B0 = window.OXBOW_BANK || {}, B = { finals: on(B0.finals), themes: on(B0.themes) };
SIDE.forEach(m => { B[m] = on(B0[m]); B[m].forEach(r => { r.mode = m; }); });
export const BANK = { geo: GEO, ...B };
// The drawn plates, most of the geography data, travel in their own file (plates.js) so that the game can start before they arrive.
// plated() puts them into the rounds once they are in, and says whether they are. Nothing may draw a plate while it says no.
let PLATED = false;
export function plated() {
  const P = window.OXBOW_PLATES; if (PLATED || !P) return PLATED;
  for (const r of window.OXBOW_GEO || []) { const p = P[r.id]; if (!p) continue; r.views.forEach((v, i) => { if (p.v[i] != null) v.svg = p.v[i]; }); if (r.reveal) Object.assign(r.reveal, p.r); }
  return PLATED = true;
}
plated();
export const ROUND = Object.fromEntries([GEO, ...SIDE.map(m => B[m])].flat().map(r => [r.id, r]));
// Where the right answer sits. The written choice rounds were mostly authored with the answer second or third and almost never last,
// so position alone was a clue. Each round's options are put in a fixed order worked out from its id instead. Rounds already dealt in
// a daily keep the order players saw, and options that are numbers stay in their order.
// "Already dealt" means the first six days, the ledger as it stood when these two adjustments were made: a day frozen later keeps them.
const EARLY = new Set(LEDGER.slice(0, 6).flatMap(d => d.rounds));
{ const dealt = EARLY, text = c => typeof c === 'string' ? c : (c.t || '') + (c.n || '');
  for (const r of SIDE.flatMap(m => B[m])) {
    if (!Array.isArray(r.choices) || r.choices.length < 3 || r.keep || dealt.has(r.id) || r.choices.every(c => /\d/.test(text(c))) || (r.ev || []).some(e => /^[A-D]$/.test(e.n))) continue; // lettered evidence cards go with options in the same order
    let h = 2166136261; for (const ch of r.id) h = Math.imul(h ^ ch.charCodeAt(0), 16777619); const rnd = rng(h >>> 0), idx = r.choices.map((_, i) => i);
    for (let i = idx.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [idx[i], idx[j]] = [idx[j], idx[i]]; }
    r.choices = idx.map(i => r.choices[i]); r.correct = idx.indexOf(r.correct);
  } }
// Close Enough was rated too easy (December 8, 2026), so the estimates not yet played give less away: full marks need a closer answer
// and credit runs out sooner. Where the answer is set on a slider, full marks keep their width so that a slider stop can still earn them.
for (const r of Object.values(ROUND)) { if (EARLY.has(r.id) || r.tight || typeof r.answer !== 'function' || !r.tol || !r.input || r.input.type === 'range') continue;
  const k = r.tol.rel ? 'rel' : 'abs', [full, zero] = r.tol[k], f2 = r.input.type === 'slider' ? full : full * 0.75; r.tol = { [k]: [f2, Math.max(f2 * 3, zero * 0.6)] }; r.tight = 1; }
// expected difficulty, 1 to 10: the estimate on file for a written round, a middling figure for a computed one
const FILLD = { geo: 5, logic: 6 };
export const diffOf = (id, game) => DIFF[id] ?? FILLD[game] ?? 6;
// the longer story for each reveal: beside the round in the bank, or in deep.js for the older rounds
{ const DEEP = window.OXBOW_DEEP || {}; [...Object.values(ROUND), ...B.finals, ...B.themes.map(t => t.final)].forEach(r => { if (!r.deep && DEEP[r.id]) r.deep = DEEP[r.id]; }); }
export const MODES = {
  geo: { name: 'Geography Detective', short: 'Geography', blurb: 'Satellite views, river traces and map fragments. Pin it, pick it or drag the line.' },
  lang: { name: 'Language Detective', short: 'Language', blurb: 'Decode a phrase from a few examples, or find the detail that names a script.' },
  est: { name: 'Close Enough', short: 'Close Enough', blurb: 'Estimate first, then see the quickest route to the neighborhood.' },
  exp: { name: 'Call The Experiment', short: 'Experiment', blurb: 'Predict the result of an experiment. Some then change one thing and ask again.' },
  hist: { name: 'Time Detective', short: 'History', blurb: 'History and timelines. Place the moment, or work out which came first.' },
  sky: { name: 'Night Sky', short: 'Space', blurb: 'Stars, planets, the Moon and the spacecraft sent out to meet them.' },
  earth: { name: 'Restless Earth', short: 'Earth', blurb: 'Oceans, seasons, weather, rocks and earthquakes.' },
  field: { name: 'Field Guide', short: 'Nature', blurb: 'Animals, plants and deep time: who does what, and how we know.' },
  built: { name: 'Built World', short: 'Built', blurb: 'Bridges, canals, towers and the inventions that changed things.' },
  life: { name: 'Body Of Evidence', short: 'Life', blurb: 'Life science, the human body and the mind: blood, genes, cells and breath.' },
  matter: { name: 'Matter Of Fact', short: 'Matter', blurb: 'Chemistry and everyday physics: elements, atoms, heat and what things are made of.' },
  arts: { name: 'Art Of The Matter', short: 'Arts', blurb: 'Music, poetry, painting, stories and the screen.' },
  ideas: { name: 'Big Ideas', short: 'Ideas', blurb: 'Myths, beliefs, money and how countries are run.' },
  world: { name: 'Wide World', short: 'World', blurb: 'Flags, food, sport, words and records.' },
  logic: { name: 'Process Of Elimination', short: 'Logic', blurb: 'A few clues and one answer that can be proved. No outside facts needed.' },
};

/* ---------------------------------------------------------------- dates and the daily plan */
const pad = n => String(n).padStart(2, '0');
const EPOCH = new Date(2026, 11, 5); // local 5 December 2026 is Daily number 1
export const dayKey = (d = new Date()) => d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate());
export const dayNo = (d = new Date()) => Math.round((new Date(d.getFullYear(), d.getMonth(), d.getDate()) - EPOCH) / 864e5) + 1;
export const dayLabel = (d = new Date()) => d.toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' });

export function rng(seed) { let a = seed >>> 0; return () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
function shuffled(arr, seed) { const a = arr.slice(), r = rng(seed); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; }
const ids = a => a.map(r => r.id);
const mod = (n, m) => ((n % m) + m) % m;
// Themed runs, five rounds around one hidden connection, were dropped on December 10, 2026: the one that ran was nearly all
// geography, and every daily is meant to be a blend of games. The themed day already played stays in the ledger, and the rounds
// written for the other themes are dealt like any others.
const RESERVE = ['f-fermi', 'f-meander']; // stand-ins when the scheduled final would be given away by a round that day
// Fixed shuffles: everyone gets the same order, and each pool is used up before any of it repeats.
// The seeds were chosen with test/seeds.js.
/* Every regular day: a geography opener, three rounds from three different side categories, a second geography
   round, then a final clue. Each category deals from its own shuffled deck, so nothing repeats until its deck is
   used up. The first three days stay exactly as they were served before the bank grew. */
/* The ledger of days already served (src/served.json). A day in the ledger never changes, whatever is later added to the bank.
   Run build/freeze.js before changing the bank on a day after the last one listed: it adds every day up to tomorrow. */
function findFinal(id) { return B.finals.find(f => f.id === id) || (B.themes.find(t => t.final.id === id) || {}).final; }
export { findFinal };
const SERVED = LEDGER;
const deckOf = r => r.mode === 'geo' ? (r.opener ? 'opener' : 'geo') : r.mode;
/* A day is one written geography round, three written rounds from three other games, and one computed geography round
   (an id beginning "fill:", built by src/quick.js from the day number, the same for everyone). No written round is ever dealt twice:
   when a game's deck runs out its slot goes to another game's deck, and when every deck is empty, to a computed round.
   Final clues work the same way, falling back to a computed capital-city clue ("fillfinal:"). */
// From Daily № 4 a run takes five different games. The games sit on a ring that is read five at a time, so any full cycle of runs in a
// row give every game exactly five rounds: no game, geography included, gets more than its share. One slot a day, moving along the
// run, holds a computed question of that slot's game; the other four are written rounds, and a game with none left is computed too.
// Logic joined on December 8, 2026, and on the same day Sky and Stone became two games: Night Sky (still "sky") and Restless Earth.
// Days already in the ledger keep the games they had. The ring is read five at a time, moving on by a step that shares no factor
// with the number of games, so the mix of five changes from day to day and any full cycle gives every game five rounds.
// Field Guide and Built World joined on December 8, 2026, and Big Ideas, Matter of Fact and Wide World later the same day.
// The games with written rounds only are kept apart in this list, so that no day's five holds more than two of them.
export const GAMES = ['geo', 'hist', 'lang', 'ideas', 'sky', 'est', 'life', 'matter', 'exp', 'arts', 'logic', 'world', 'earth', 'field', 'built'];
export const NOFILL = ['field']; // games with written rounds only: they never take the day's computed slot
export const ROUND_BAND = [4, 8], FINAL_MIN = 8;
const gcd = (a, b) => b ? gcd(b, a % b) : a, STEP = [5, 3, 7, 11].find(s => gcd(s, GAMES.length) === 1);
export const ringGames = k => [0, 1, 2, 3, 4].map(j => GAMES[(STEP * k + j) % GAMES.length]);
export function makeSchedule(seed, ledger = SERVED) {
  const served = ledger.flatMap(d => d.rounds).filter(id => ROUND[id]);
  const deck = (list, sd, head) => [...head.filter(id => list.some(r => r.id === id)), ...shuffled(ids(list.filter(r => !head.includes(r.id))), sd)];
  const POOL = {};
  // Difficulty targets, set on December 8, 2026: a daily round is rated 4 to 8 out of 10, and the Final Clue is the hardest question of
  // the day, about 8.5 on average. Rounds outside that band are not dealt in the daily (days already played keep theirs). Final Clues
  // rated 8 or more are dealt first; the gentler ones wait until those run out.
  const inBand = r => { const d = diffOf(r.id, r.mode); return d >= ROUND_BAND[0] && d <= ROUND_BAND[1]; };
  ['opener', 'geo', ...SIDE].forEach((k, i) => { POOL[k] = deck(Object.values(ROUND).filter(r => deckOf(r) === k && (served.includes(r.id) || inBand(r))), seed + i * 7919, served); });
  const pick = B.finals.filter(f => !RESERVE.includes(f.id)), hardF = f => (DIFF[f.id] ?? 0) >= FINAL_MIN;
  const FINALS = [...deck(pick.filter(hardF), seed + 99991, ledger.map(d => d.final)), ...deck(pick.filter(f => !hardF(f)), seed + 99992, ledger.map(d => d.final))].map(id => B.finals.find(f => f.id === id));
  const ptr = Object.fromEntries(Object.keys(POOL).map(k => [k, 0])), plans = [], used = new Set(), usedFinal = new Set(); let turn = 0, themeNo = 0; // turn counts the variety days so far
  const take = keys => { for (const k of keys) while (ptr[k] < POOL[k].length) { const id = POOL[k][ptr[k]++]; if (!used.has(id)) { used.add(id); return id; } } return null; };
  const build = n => {
    const i = n - 1, d = ledger[i];
    if (d) { d.rounds.forEach(id => used.add(id)); usedFinal.add(d.final); if (d.themed) themeNo++; else if (d.modes) turn++; return { rounds: d.rounds.slice(), final: findFinal(d.final) || { id: d.final, fill: true }, themed: !!d.themed, ...(d.modes ? { modes: d.modes.slice() } : {}) }; }
    // Five games from the ring. One slot holds a computed question: the logic game's when it is in the day (all its questions are
    // computed), otherwise a slot that moves along the run. Then the five are put in order, gentlest first.
    const ring = ringGames(turn), li = ring.indexOf('logic'), computed = li >= 0 ? li : [0, 1, 2, 3, 4].map(j => (turn + j) % 5).find(j => !NOFILL.includes(ring[j])); turn++;
    // a game with written rounds only, once they are all dealt, hands its slot to the next game on the ring that is not playing today
    const spare = GAMES.filter(g => !ring.includes(g) && !NOFILL.includes(g));
    const slots = ring.map((m, j) => { const id = j === computed ? null : take(m === 'geo' ? ['opener', 'geo'] : [m]); return !id && j !== computed && NOFILL.includes(m) && spare.length ? { m: spare[(turn + j) % spare.length], j, id: null } : { m, j, id }; }).map(s => ({ ...s, d: s.id ? diffOf(s.id, s.m) : diffOf('', s.m) })).sort((a, b) => a.d - b.d || a.j - b.j);
    const modes = slots.map(s => s.m), rounds = slots.map((s, j) => s.id || `fill:${n}:${j}`);
    let final = FINALS.find(f => !usedFinal.has(f.id) && !(f.avoid || []).some(a => rounds.includes(a)));
    if (!final) final = RESERVE.map(id => B.finals.find(f => f.id === id)).find(f => f && !usedFinal.has(f.id) && !(f.avoid || []).some(a => rounds.includes(a)));
    if (!final) final = { id: `fillfinal:${n}`, fill: true };
    usedFinal.add(final.id);
    return { rounds, final, themed: false, modes };
  };
  const plan = n => { n = Math.max(1, n); while (plans.length < n) plans.push(build(plans.length + 1)); return plans[n - 1]; };
  return { POOL, plan };
}
const SCHED = makeSchedule(20261207);
export const _POOL = SCHED.POOL;
export const dailyPlan = SCHED.plan;
// written rounds that have already appeared in a daily before day n: the only ones the single games may deal
export const pastRounds = n => { const out = []; for (let d = 1; d < n; d++) for (const id of dailyPlan(d).rounds) if (ROUND[id]) out.push(id); return out; };

/* ---------------------------------------------------------------- scoring */
// Speed bonus for the daily run: [seconds, points, name], fastest first. It starts with a set daily number so no day's board mixes two rules.
export const SPEED = [[3, 50, 'Lightning Solve'], [10, 30, 'Sprint Solve'], [30, 10, 'Normal Solve']];
export const SPEED_FROM = 3;
const wordsIn = v => v == null ? 0 : typeof v === 'string' ? (v.trim() ? v.trim().split(/\s+/).length : 0) : Array.isArray(v) ? v.reduce((a, x) => a + wordsIn(x), 0) : typeof v === 'object' ? ['prompt', 'choices', 't', 'n', 'en', 'tr', 'lines', 'cap'].reduce((a, k) => a + wordsIn(v[k]), 0) : 0;
// seconds allowed for reading before the speed clock counts: a quarter of a second a word, between 2 and 15
export const readSecs = r => Math.max(2, Math.min(15, Math.ceil((wordsIn(r.prompt) + wordsIn(r.setup) + wordsIn(r.given) + wordsIn(r.ev) + wordsIn(r.sign) + wordsIn(r.choices) + wordsIn(r.items) + wordsIn(r.pairs) + wordsIn(r.bins) + wordsIn(r.q1) + wordsIn(r.q2) + wordsIn(r.vary) + wordsIn(r.answer && r.answer.choices)) / 4)));
// Put-in-order rounds: the share of pairs placed the right way round, rescaled so that a random order averages nothing.
// With four items: all right 1, one neighboring pair swapped 2/3, two swaps 1/3, anything worse 0.
export const orderPct = o => { let good = 0, all = 0; for (let i = 0; i < o.length; i++) for (let j = i + 1; j < o.length; j++) { all++; if (o[i] < o[j]) good++; } return all ? Math.max(0, 2 * good / all - 1) : 0; };
// Sort into two groups: the share put right, rescaled so guessing averages nothing. Match pairs: one right is what chance gives, so credit starts from the second.
export const sortPct = (s, items) => items.length ? Math.max(0, 2 * s.filter((b, i) => b === items[i].b).length / items.length - 1) : 0;
export const matchPct = m => m.length > 1 ? Math.max(0, (m.filter((v, i) => v === i).length - 1) / (m.length - 1)) : 0;
export const speedTier = ms => SPEED.find(t => ms <= t[0] * 1000) || [Infinity, 0, 'Slow Solve'];
export const HINT_COST = 20;
export const cap = hints => 100 - HINT_COST * hints;
// distance in km to a fraction of full credit: full inside `full`, then an exponential fall-off
export const pinPct = (km, a) => km <= a.full ? 1 : Math.exp(-(km - a.full) / a.scale);
// shortest distance in km from a point to a drawn line (a river), measured on a flat sheet centered on the point: good to about 1% within a few hundred km
export function kmToLine(p, geom) {
  const lines = geom.type === 'LineString' ? [geom.coordinates] : geom.type === 'MultiLineString' ? geom.coordinates : [], c = Math.cos(p[1] * Math.PI / 180), wrap = d => ((d + 540) % 360) - 180;
  const xy = q => [wrap(q[0] - p[0]) * c, q[1] - p[1]]; let best = Infinity;
  for (const line of lines) for (let i = 0; i < line.length; i++) {
    const a = xy(line[i]), b = i + 1 < line.length ? xy(line[i + 1]) : a, dx = b[0] - a[0], dy = b[1] - a[1], L = dx * dx + dy * dy;
    const t = L ? Math.max(0, Math.min(1, -(a[0] * dx + a[1] * dy) / L)) : 0, d = Math.hypot(a[0] + t * dx, a[1] + t * dy);
    if (d < best) best = d;
  }
  return best * Math.PI / 180 * KM;
}
export const linePct = (err, a) => err <= a.full ? 1 : Math.pow(Math.max(0, 1 - (err - a.full) / (a.zero - a.full)), 1.5);
export function estPct(r, guess) {
  const ans = r.answer();
  if (r.input.type === 'range') { const bi = r.input.buckets.findIndex(b => ans >= b.lo && ans < b.hi), d = Math.abs(guess - bi); return d === 0 ? 1 : d === 1 ? 0.4 : 0; }
  const [full, zero] = r.tol.rel ? r.tol.rel : r.tol.abs, e = r.tol.rel ? Math.abs(guess - ans) / Math.abs(ans) : Math.abs(guess - ans);
  return e <= full ? 1 : Math.pow(Math.max(0, 1 - (e - full) / (zero - full)), 1.3);
}
export const score = (pct, max = 100) => { const s = Math.round(max * pct); return pct < 0.02 ? 0 : s; };
export const band = (s, max = 100) => s >= 0.85 * max ? 2 : s >= 0.4 * max ? 1 : 0;

/* typed numbers: "13", "13.1", "13:06", "3.1 km", "3100 m", "28.8k", "28,800" */
export function parseNumber(text, input) {
  let t = us(String(text).trim().toLowerCase()).replace(/,(?=\d{3}\b)/g, '').replace(',', '.');
  if (!t) return null;
  const clock = t.match(/^(\d+):(\d{1,2})$/);
  if (clock) return +clock[1] + +clock[2] / 60;
  const m = t.match(/^(-?\d*\.?\d+)\s*([a-z%°]*)\.?$/);
  if (!m) return null;
  const v = parseFloat(m[1]), u = m[2];
  if (!u || u === input.unit || u === input.unit + 's' || u + 's' === input.unit || u.startsWith(input.unit)) return v;
  if (input.alt && input.alt[u] !== undefined) return v * input.alt[u];
  return null;
}

/* typed answers: forgiving about case, accents, articles, question framing and small typos */
// British and American spellings are the same answer: colour/color, metre/meter, haemoglobin/hemoglobin, travelled/traveled
const OUR = 'col|neighb|harb|hon|fav|flav|lab|hum|vap|behavi|rum|arm|sav|tum|vig|rig|od|val|splend|endeav|parl|cand|clam';
export const us = s => String(s)
  .replace(new RegExp(`\\b(${OUR})our`, 'g'), '$1or').replace(/\b(\w*(?:met|lit|cent|fib|theat|calib))re(s|d)?\b/g, '$1er$2')
  .replace(/haem/g, 'hem').replace(/\bgrey/g, 'gray').replace(/\bmould/g, 'mold').replace(/aluminium/g, 'aluminum').replace(/sulph/g, 'sulf').replace(/\bmaths\b/g, 'math')
  .replace(/\b(\w{3,})is(e|ed|es|ing|ation|ations)\b/g, (m, a, b) => /(?:civil|organ|recogn|real|angl[ic]*|normal|colon|urban|special|general|memor|crystall|fertil|oxid|ion|polar|magnet)$/.test(a) ? a + 'iz' + b : m)
  .replace(/\b(trave|mode|labe|cance|fue|signa|leve|channe)ll(ed|ing|er|ers)\b/g, '$1l$2');
export const norm = s => us(String(s).toLowerCase()).normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[’'`]/g, '').replace(/[^\p{L}\p{N}]+/gu, ' ').trim()
  .replace(/^(what|who|where)\s+(is|are|was|were)\s+/, '').replace(/^(the|a|an)\s+/, '').trim();
function lev(a, b) { const m = a.length, n = b.length, d = Array.from({ length: m + 1 }, (_, i) => [i]); for (let j = 1; j <= n; j++) d[0][j] = j; for (let i = 1; i <= m; i++) for (let j = 1; j <= n; j++) d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1)); return d[m][n]; }
/* A different real name is not a typo. A typed question can carry a list of wrong answers that sit inside the typo allowance of the right
   one, or contain it: EVERGREEN (the company) for EVER GIVEN (the ship), GREAT WESTERN for GREAT EASTERN, PIERRE CURIE where MARIE CURIE is
   wanted. The lists are in decoys.json, made and checked by build/decoys.js against a full word list and every name this game knows.
   Such an answer is refused, alone or inside a longer answer, and a slip counts as a typo of the right answer only when it is closer to
   that answer than to any of the wrong ones (EVERGREN is a slip of EVERGREEN, not of EVER GIVEN). */
export const decoysOf = F => (F && (DECOYS.not[F.id] || (F.fill && DECOYS.not['cap:' + F.answer]))) || [];
// the listed wrong answer a guess gives, alone or inside a longer answer; null if it gives none
export function decoyIn(guess, reject) { const g = norm(guess); if (!g || !reject || !reject.length) return null; const padded = ' ' + g + ' ';
  for (const r of reject) { const t = norm(r); if (t && (g === t || (t.length >= 5 && padded.includes(' ' + t + ' ')))) return r; } return null; }
// what the reveal says about a refused answer of that kind: the note on file for the question, or nothing
export const decoySay = (F, guess) => (F && decoyIn(guess, decoysOf(F)) && DECOYS.say[F.id]) || '';
export function matches(guess, accept, reject = []) {
  const g = norm(guess); if (!g) return false;
  const A = accept.map(norm); if (A.includes(g)) return true;
  if (decoyIn(guess, reject)) return false;
  const R = reject.map(norm);
  return A.some(t => {
    if (/^\d+$/.test(t)) { const nums = g.match(/\d+/g) || []; return nums.length === 1 && nums[0] === t; } // a number is never matched loosely: 2061 is not 2062, but “in 2061” is fine
    const slack = t.length <= 4 ? 0 : t.length <= 8 ? 1 : 2, d = lev(g, t); if (d <= slack) return !R.some(r => lev(g, r) <= d); // a slip of the right answer, unless it is as near to a wrong one
    return t.length >= 5 && (' ' + g + ' ').includes(' ' + t + ' '); });
}
export const miles = km => km * 0.621371;
export const offText = km => km < 1 ? 'on the spot' : `${fmt(km < 20 ? km : Math.round(km / (km < 200 ? 1 : km < 2000 ? 10 : 50)) * (km < 200 ? 1 : km < 2000 ? 10 : 50), km < 20 ? 1 : 0)} km (${fmt(miles(km), km < 20 ? 1 : 0)} mi) off`;
