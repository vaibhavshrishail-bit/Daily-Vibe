// Quick rounds for the endless run. Nothing in this file states a fact from memory:
// city positions come from Natural Earth's populated-places table (built into cities.js by build/site.js),
// and every other number is calculated from the inputs shown on screen.
import { fmt, rng } from './core.js';

const CITIES = window.OXBOW_CITIES || []; // [name, country, lon, lat, 1 if the name needs its country to be unambiguous]
const pick = (r, a) => a[Math.floor(r() * a.length)];
const whole = v => { const r = Math.round(v * 100) / 100; return fmt(r, Number.isInteger(r) ? 0 : Number.isInteger(Math.round(r * 1000) / 100) ? 1 : 2); };
const clock = s => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
const NE = { t: 'City positions: Natural Earth populated places, public domain', u: 'https://www.naturalearthdata.com/' };

function pinRound(id, c) {
  const [name, country, lon, lat, amb] = c, ns = `${Math.abs(Math.round(lat))}°${lat >= 0 ? 'N' : 'S'}`, ew = `${Math.abs(lon).toFixed(1)}°${lon >= 0 ? 'E' : 'W'}`;
  return { id, mode: 'pin', quick: true, title: name, name, country, amb: !!amb,
    prompt: amb ? `Pin ${name}, ${country.replace(/^the /, '')}.` : `Pin ${name}.`,
    hints: amb ? [`It lies at about ${ns}.`] : [`It is in ${country}.`, `It lies at about ${ns}.`],
    answer: { lon, lat, full: 80, scale: 550, kmax: 10, name },
    note: `${name} is in ${country}, at ${Math.abs(lat).toFixed(1)}°${lat >= 0 ? 'N' : 'S'}, ${ew}.`, sources: [NE] };
}

/* Each template returns a Close Enough round built from a seeded random draw. */
const INDEP = 'Each attempt is independent, with the same chance.';
const MATH = {
  pace(r) {
    let nm, mi, cut; do { [nm, mi] = pick(r, [['5K', 3.1], ['10K', 6.2], ['Half marathon', 13.1], ['Marathon', 26.2]]); cut = pick(r, [10, 15, 20, 30, 45]); } while (mi * cut < 60 || (mi === 26.2 && cut === 30)); // at least a minute saved, and not the written round
    const base = pick(r, [420, 450, 480, 510, 540, 570, 600]), ans = mi * cut / 60, near = Math.round(mi);
    return { title: `${cut} seconds a mile`, given: [[nm, `${mi} miles`], ['Old pace', `${clock(base)} per mile`], ['New pace', `${clock(base - cut)} per mile`]],
      prompt: 'How many minutes does the faster pace save over the whole race?', unit: 'minutes', answer: () => ans,
      input: { type: 'number', unit: 'min', units: ['min', 's'], alt: { s: 1 / 60, sec: 1 / 60 } }, tol: { rel: [0.05, 0.5] }, digits: 1,
      mental: `${cut} seconds on each of about ${near} miles is ${fmt(near * cut)} seconds, or ${fmt(near * cut / 60, 1)} minutes.` };
  },
  streak(r) {
    const p = pick(r, [60, 70, 80, 85, 90]), n = pick(r, [2, 3, 5, 6]), ans = Math.pow(p / 100, n) * 100;
    return { title: `${n} in a row`, given: [['Chance of making each shot', `${p}%`], ['Shots', String(n)]],
      prompt: `What is the chance of making ${n === 2 ? 'both' : 'all ' + n}?`, unit: '%', answer: () => ans, input: { type: 'slider', min: 0, max: 100, step: 1 }, tol: { abs: [2.5, 25] }, digits: 1,
      mental: `Multiply by ${p / 100} once per shot: ${Array.from({ length: n }, (_, i) => fmt(Math.pow(p / 100, i + 1) * 100, 0) + '%').join(', then ')}.`, assumptions: INDEP };
  },
  double(r) {
    const g = pick(r, [2, 3, 4, 5, 6, 8, 9, 12]), ans = Math.log(2) / Math.log(1 + g / 100);
    return { title: `Doubling at ${g}%`, given: [['Growth', `${g}% a year, compounding`]], prompt: 'How many years until it doubles?', unit: 'years', answer: () => ans,
      input: { type: 'slider', min: 0, max: 60, step: 0.5 }, tol: { rel: [0.06, 0.6] }, digits: 1,
      mental: `The rule of 72: 72 ÷ ${g} = ${whole(72 / g)} years. The exact figure is ${fmt(ans, 1)}.`, assumptions: 'Steady growth, compounded once a year.' };
  },
  speed(r) {
    const mi = pick(r, [18, 24, 36, 40, 56, 62, 100, 112]), mins = Math.round(mi / pick(r, [12, 14, 15, 16, 18, 20, 22]) * 60 / 5) * 5, ans = mi / (mins / 60), h = Math.floor(mins / 60), m = mins % 60;
    return { title: `${mi} miles on the bike`, given: [['Ride', `${mi} miles`], ['Time', `${h} h ${String(m).padStart(2, '0')} min`]], prompt: 'What was the average speed?', unit: 'mph', answer: () => ans,
      input: { type: 'slider', min: 0, max: 40, step: 0.1 }, tol: { rel: [0.03, 0.4] }, digits: 1,
      mental: `That is ${fmt(mins)} minutes. ${mi} miles × 60 ÷ ${fmt(mins)} = ${fmt(ans, 1)} mph.` };
  },
  updown(r) {
    let a, b, ans; do { a = pick(r, [10, 20, 25, 30, 40, 50]); b = pick(r, [10, 20, 25, 30, 40, 50]); ans = ((1 + a / 100) * (1 - b / 100) - 1) * 100; } while (Math.abs(ans) < 0.5);
    return { title: `Up ${a}, down ${b}`, given: [['First', `up ${a}%`], ['Then', `down ${b}%`]], prompt: 'What is the overall change, in percent?', unit: '%', answer: () => ans,
      input: { type: 'slider', min: -60, max: 60, step: 1 }, tol: { abs: [1.5, 20] }, digits: 1,
      mental: `Start at 100. Up ${a}% makes ${100 + a}. Down ${b}% of that takes off ${whole((100 + a) * b / 100)}, leaving ${whole(100 + ans)}: a change of ${ans > 0 ? '+' : '−'}${whole(Math.abs(ans))}%.` };
  },
  convert(r) {
    const km = pick(r, [5, 8, 10, 21.1, 42.2, 50, 80, 100, 160]), ans = km / 1.609344;
    return { title: `${km} km in miles`, given: [['Distance', `${km} km`]], prompt: 'How far is that in miles?', unit: 'miles', answer: () => ans,
      input: { type: 'number', unit: 'mi', units: ['mi'], alt: { miles: 1, mile: 1 } }, tol: { rel: [0.03, 0.4] }, digits: 1,
      mental: `A kilometre is about five-eighths of a mile: ${km} ÷ 8 × 5 = ${fmt(km / 8 * 5, 1)}.`, assumptions: 'One mile is exactly 1.609344 km.' };
  },
  product(r) {
    const m = pick(r, [20, 30, 40, 50, 60, 70, 80, 90]), d = pick(r, [1, 2, 3, 4, 5]), a = m - d, b = m + d, ans = a * b;
    return { title: `${a} × ${b}`, given: [['Multiply', `${a} × ${b}`]], prompt: `What is ${a} × ${b}? No calculator.`, unit: '', answer: () => ans,
      input: { type: 'number', unit: '', units: [] }, tol: { rel: [0.004, 0.12] }, digits: 0,
      mental: `Both numbers sit ${d} away from ${m}, so the product is ${m}² − ${d}²: ${fmt(m * m)} − ${d * d} = ${fmt(ans)}.` };
  },
  bayes(r) {
    let prev, sens, fp; do { prev = pick(r, [1, 2, 5, 10]); sens = pick(r, [80, 90, 95]); fp = pick(r, [2, 5, 10]); } while (prev === 2 && sens === 90 && fp === 5);
    const have = prev * 10, pos = have * sens / 100, not = 1000 - have, fpos = not * fp / 100, ans = pos / (pos + fpos) * 100;
    return { title: 'Another positive test', given: [['People who have the condition', `${prev} in every 100`], ['Test is positive when it is present', `${sens}% of the time`], ['Test is positive when it is absent', `${fp}% of the time`]],
      prompt: 'Someone picked at random tests positive. What is the chance they really have the condition?', unit: '%', answer: () => ans,
      input: { type: 'slider', min: 0, max: 100, step: 1 }, tol: { abs: [3, 30] }, digits: 1,
      mental: `Picture 1,000 people. ${have} have it, and ${whole(pos)} of them test positive. Of the ${not} who do not, ${fp}% test positive anyway: ${whole(fpos)}. So ${whole(pos)} of the ${whole(pos + fpos)} positives are real.`,
      assumptions: 'A person chosen at random from this population, with no symptoms or other reason to suspect the condition.' };
  },
  atleast(r) {
    const p = pick(r, [90, 95, 97, 98, 99]), n = pick(r, [5, 10, 20, 30, 50]), all = Math.pow(p / 100, n) * 100, ans = 100 - all;
    return { title: 'At least one failure', given: [['Chance each attempt succeeds', `${p}%`], ['Attempts', String(n)]], prompt: 'What is the chance of at least one failure?', unit: '%', answer: () => ans,
      input: { type: 'slider', min: 0, max: 100, step: 1 }, tol: { abs: [3, 30] }, digits: 0,
      mental: `Adding ${100 - p}% up ${n} times gives ${(100 - p) * n}%, which overshoots because failures can overlap. From the other side: all ${n} succeed ${fmt(all, 0)}% of the time (${p / 100} multiplied by itself ${n} times), and the rest is the answer.`, assumptions: INDEP };
  },
};

export const QUICK = { cities: CITIES.length, templates: Object.keys(MATH) };
// ids are self-describing, so a saved run can rebuild its round after a refresh
export function quickRound(id) {
  const [q, kind, a, b] = String(id).split(':');
  if (q !== 'q') return null;
  if (kind === 'pin') return CITIES[+a] ? pinRound(id, CITIES[+a]) : null;
  if (kind === 'math' && MATH[a]) return { id, mode: 'est', quick: true, sources: [], ...MATH[a](rng(+b)) };
  return null;
}
// a shuffled order for the city pins, so no city returns until all of them have been asked
export function pinOrder() { const a = CITIES.map((_, i) => i); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; }
export function newQuick(recent = []) {
  const last = recent.filter(x => x.startsWith('q:math:')).slice(-3).map(x => x.split(':')[2]), pool = QUICK.templates.filter(t => !last.includes(t));
  return `q:math:${pool[Math.floor(Math.random() * pool.length)]}:${1 + Math.floor(Math.random() * 1e9)}`;
}
