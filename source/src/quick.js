// Quick rounds for the endless run. Nothing in this file states a fact from memory:
// city positions come from Natural Earth's populated-places table (built into cities.js by build/site.js),
// and every other number is calculated from the inputs shown on screen.
import { fmt, rng } from './core.js';

const CITIES = window.OXBOW_CITIES || []; // [name, country, lon, lat, 1 if the name needs its country to be unambiguous]
const pick = (r, a) => a[Math.floor(r() * a.length)];
const whole = v => { const r = Math.round(v * 100) / 100; return fmt(r, Number.isInteger(r) ? 0 : Number.isInteger(Math.round(r * 1000) / 100) ? 1 : 2); };
const clock = s => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
const NE = { t: 'City positions: Natural Earth populated places, public domain', u: 'https://www.naturalearthdata.com/' };
const LANDS = window.OXBOW_LANDS || []; // [country, area in km²]: only countries whose listed area matches the area of their mapped outline (build/site.js)
const LANDSRC = [{ t: 'Country areas: mledoze/countries dataset', u: 'https://github.com/mledoze/countries' }, { t: 'Checked against outlines from Natural Earth, public domain', u: 'https://www.naturalearthdata.com/' }];
const WP = (t, slug) => ({ t: 'Wikipedia: ' + t, u: 'https://en.wikipedia.org/wiki/' + slug });
const SRC = { sound: WP('Speed of sound', 'Speed_of_sound'), gravity: WP('Standard gravity', 'Standard_gravity'), light: WP('Speed of light', 'Speed_of_light'), semitone: WP('Semitone', 'Semitone'), half: WP('Half-life', 'Half-life') };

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
  mult(r) {
    const a = 11 + Math.floor(r() * 89), b = 11 + Math.floor(r() * 89), ans = a * b, ra = Math.round(a / 10) * 10, rb = Math.round(b / 10) * 10;
    return { title: `${a} × ${b}, roughly`, given: [['Multiply', `${a} × ${b}`]], prompt: `About how much is ${a} × ${b}? An estimate is enough.`, unit: '', answer: () => ans,
      input: { type: 'number', unit: '', units: [] }, tol: { rel: [0.04, 0.35] }, digits: 0,
      mental: `Round both: ${ra} × ${rb} = ${fmt(ra * rb)}. The exact product is ${fmt(ans)}.` };
  },
  pct(r) {
    const p = pick(r, [5, 15, 20, 25, 30, 35, 40, 45, 60, 65, 70, 75, 80, 85, 90, 95]), n = 20 * (2 + Math.floor(r() * 99)), ans = n * p / 100;
    return { title: `${p}% of ${fmt(n)}`, given: [['Whole', fmt(n)], ['Share', `${p}%`]], prompt: `What is ${p}% of ${fmt(n)}?`, unit: '', answer: () => ans,
      input: { type: 'number', unit: '', units: [] }, tol: { rel: [0.02, 0.3] }, digits: Number.isInteger(ans) ? 0 : 1,
      mental: `Ten per cent of ${fmt(n)} is ${whole(n / 10)}. ${p}% is ${whole(p / 10)} of those: ${whole(ans)}.` };
  },
  temp(r) {
    const toF = r() < 0.5, v = toF ? -40 + 5 * Math.floor(r() * 18) : 5 * Math.floor(r() * 23), ans = toF ? v * 9 / 5 + 32 : (v - 32) * 5 / 9, deg = n => `${String(n).replace('-', '−')}°`;
    return { title: toF ? `${deg(v)}C in Fahrenheit` : `${deg(v)}F in Celsius`, given: [['Temperature', `${deg(v)}${toF ? 'C' : 'F'}`]], prompt: `What is that in ${toF ? 'Fahrenheit' : 'Celsius'}?`, unit: toF ? '°F' : '°C', answer: () => ans,
      input: { type: 'slider', min: toF ? -60 : -30, max: toF ? 130 : 60, step: 1 }, tol: { abs: [1.5, 20] }, digits: 0,
      mental: toF ? `Multiply by 9, divide by 5, add 32: ${deg(v)} × 9 ÷ 5 is ${whole(v * 9 / 5).replace('-', '−')}, plus 32 gives ${whole(ans).replace('-', '−')}.` : `Take off 32, then multiply by 5 and divide by 9: ${v} − 32 is ${String(v - 32).replace('-', '−')}, and five-ninths of that is ${whole(ans).replace('-', '−')}.`,
      assumptions: 'The exact rule: °F = °C × 9/5 + 32.' };
  },
  frac(r) {
    let a, b; do { b = pick(r, [3, 6, 7, 8, 9, 11, 12, 13, 15, 16]); a = 1 + Math.floor(r() * (b - 1)); } while (a * 2 === b || a * 4 === b || a * 4 === b * 3);
    const ans = a / b * 100;
    return { title: `${a}/${b} as a percentage`, given: [['Fraction', `${a} out of ${b}`]], prompt: `What is ${a}/${b} as a percentage?`, unit: '%', answer: () => ans,
      input: { type: 'slider', min: 0, max: 100, step: 1 }, tol: { abs: [1.5, 20] }, digits: 1,
      mental: `One part in ${b} is about ${fmt(100 / b, 1)}%. Take ${a} of those: about ${fmt(ans, 0)}%.` };
  },
  thunder(r) {
    const t = 2 + Math.floor(r() * 29), ans = 343 * t / 1000;
    return { mode: 'sky', title: `Thunder after ${t} seconds`, given: [['Flash to thunder', `${t} seconds`], ['Speed of sound in air', '343 m/s']], prompt: 'How far away was the lightning strike?', unit: 'km', answer: () => ans,
      input: { type: 'slider', min: 0, max: 12, step: 0.1 }, tol: { rel: [0.06, 0.5] }, digits: 1,
      mental: `Sound covers about a kilometre every three seconds, so ${t} ÷ 3 is about ${fmt(t / 3, 1)} km. Exactly: 343 × ${t} = ${fmt(343 * t)} m.`,
      assumptions: 'The flash arrives at once. Sound travels at 343 m/s, its speed in air at 20 °C.', sources: [SRC.sound] };
  },
  fall(r) {
    const t = (10 + Math.floor(r() * 51)) / 10, ans = 4.9 * t * t;
    return { mode: 'sky', title: `A ${fmt(t, 1)}-second drop`, given: [['Time to fall', `${fmt(t, 1)} seconds, starting from rest`], ['Gravity', '9.8 m/s²']], prompt: 'How far did the stone fall?', unit: 'm', answer: () => ans,
      input: { type: 'number', unit: 'm', units: ['m'], alt: { metres: 1, meters: 1 } }, tol: { rel: [0.06, 0.5] }, digits: 1,
      mental: `Distance is half of gravity times the time squared: 4.9 × ${fmt(t, 1)} × ${fmt(t, 1)} = ${fmt(ans, 1)} m. For a quick figure, use 5 × ${fmt(t * t, 1)}.`,
      assumptions: 'No air resistance. Gravity rounded to 9.8 m/s²; the standard value is 9.80665.', sources: [SRC.gravity] };
  },
  signal(r) {
    const d = 10 * (2 + Math.floor(r() * 599)), ans = d * 1e6 / 3e5 / 60;
    return { mode: 'sky', title: `A signal across ${fmt(d)} million km`, given: [['Distance to the spacecraft', `${fmt(d)} million km`], ['Speed of a radio signal', '300,000 km/s, the speed of light']], prompt: 'How many minutes does a message take to arrive?', unit: 'minutes', answer: () => ans,
      input: { type: 'number', unit: 'min', units: ['min', 'h'], alt: { h: 60, hr: 60, hrs: 60, hour: 60, hours: 60 } }, tol: { rel: [0.05, 0.5] }, digits: 1,
      mental: `Light covers 300,000 × 60 = 18 million km a minute. ${fmt(d)} ÷ 18 = ${fmt(ans, 1)} minutes.`,
      assumptions: 'The speed of light rounded to 300,000 km/s; the exact value is 299,792.458 km/s.', sources: [SRC.light] };
  },
  semitone(r) {
    const base = pick(r, [110, 220, 262, 294, 330, 349, 392, 440, 494, 523]), n = 1 + Math.floor(r() * 24), ans = base * Math.pow(2, n / 12);
    return { mode: 'arts', title: `${n} semitone${n > 1 ? 's' : ''} above ${base} Hz`, given: [['Starting note', `${base} Hz`], ['Each semitone up', 'multiplies the frequency by 1.0595'], ['Semitones up', String(n)]], prompt: 'What is the frequency of the higher note?', unit: 'Hz', answer: () => ans,
      input: { type: 'number', unit: 'hz', units: [] }, tol: { rel: [0.03, 0.35] }, digits: 0,
      mental: `Twelve semitones make an octave, which doubles the frequency. ${n} semitones multiply it by 2 to the power ${n}/12, which is ${fmt(Math.pow(2, n / 12), 3)}. ${base} × ${fmt(Math.pow(2, n / 12), 3)} = ${fmt(ans, 0)} Hz.`,
      assumptions: 'Twelve-tone equal temperament, the tuning of a modern piano.', sources: [SRC.semitone] };
  },
  heart(r) {
    const b = 45 + Math.floor(r() * 76), [nm, span, mins] = pick(r, [['an hour', '1 hour', 60], ['a day', '24 hours', 1440], ['a week', '7 days', 10080]]), ans = b * mins;
    return { mode: 'life', title: `${b} beats a minute`, given: [['Heart rate', `${b} beats a minute`], ['Period', span]], prompt: `How many times does that heart beat in ${nm}?`, unit: 'beats', answer: () => ans,
      input: { type: 'number', unit: '', units: [] }, tol: { rel: [0.04, 0.5] }, digits: 0,
      mental: mins === 60 ? `${b} × 60 = ${fmt(ans)}.` : mins === 1440 ? `A day has 24 × 60 = 1,440 minutes. ${b} × 1,440 = ${fmt(ans)}. For a quick figure, ${b} × 1,500 = ${fmt(b * 1500)}.` : `A week has 7 × 1,440 = 10,080 minutes, just over ten thousand. ${b} × 10,080 = ${fmt(ans)}.`,
      assumptions: 'A steady rate for the whole period.' };
  },
  halflife(r) {
    const h = pick(r, [2, 3, 4, 5, 6, 8, 10, 12, 15, 20, 30]), k = pick(r, [0.5, 1.5, 2, 2.5, 3, 4, 5]), unit = pick(r, ['hours', 'days', 'years']), t = h * k, ans = 100 * Math.pow(0.5, k), n = Math.floor(k);
    return { mode: 'sky', title: `Half gone every ${h} ${unit}`, given: [['Half-life', `${h} ${unit}`], ['Time passed', `${whole(t)} ${unit}`]], prompt: 'What percentage of the original amount is left?', unit: '%', answer: () => ans,
      input: { type: 'slider', min: 0, max: 100, step: 0.5 }, tol: { abs: [1.5, 20] }, digits: 1,
      mental: Number.isInteger(k) ? `${whole(t)} ${unit} is ${k} half-lives. Halve 100% ${k} times: ${Array.from({ length: k }, (_, i) => whole(100 / 2 ** (i + 1)) + '%').join(', ')}.`
        : `${whole(t)} ${unit} is ${k} half-lives. ${n ? `${n} whole halving${n > 1 ? 's leave' : ' leaves'} ${whole(100 / 2 ** n)}%. ` : ''}Half of a half-life multiplies by the square root of a half, about 0.71: ${fmt(ans, 1)}%.`,
      assumptions: 'Steady exponential decay: the same fraction is lost in every equal stretch of time.', sources: [SRC.half] };
  },
  scale(r) {
    const N = pick(r, [25000, 50000, 100000, 250000, 500000, 1000000]), cm = (3 + Math.floor(r() * 56)) / 2, ans = cm * N / 100000;
    return { mode: 'geo', title: `${whole(cm)} cm on a 1:${fmt(N)} map`, given: [['Map scale', `1:${fmt(N)}`], ['Distance on the map', `${whole(cm)} cm`]], prompt: 'How far is that on the ground?', unit: 'km', answer: () => ans,
      input: { type: 'number', unit: 'km', units: ['km', 'm'], alt: { m: 0.001 } }, tol: { rel: [0.03, 0.4] }, digits: ans < 10 ? 2 : 1,
      mental: `At 1:${fmt(N)}, one centimetre on the map is ${fmt(N)} cm on the ground, which is ${whole(N / 100000)} km. ${whole(cm)} × ${whole(N / 100000)} = ${whole(ans)} km.` };
  },
  compound(r) {
    const g = 1 + Math.floor(r() * 12), n = pick(r, [3, 5, 7, 10, 15, 20, 25, 30, 40]), ans = (Math.pow(1 + g / 100, n) - 1) * 100;
    return { title: `${g}% a year for ${n} years`, given: [['Growth', `${g}% a year, compounding`], ['Years', String(n)]], prompt: 'What is the total growth over the whole period, in percent?', unit: '%', answer: () => ans,
      input: { type: 'number', unit: '%', units: [] }, tol: { rel: [0.08, 0.6] }, digits: 0,
      mental: `Without compounding it would be ${g} × ${n} = ${g * n}%. Compounding adds growth on the growth: ${fmt(1 + g / 100, 2)} multiplied by itself ${n} times is ${fmt(1 + ans / 100, 2)}, a total of ${fmt(ans, 0)}%.`, assumptions: 'Compounded once a year.' };
  },
};


/* ---- questions computed from the city table: which is farther north, how far apart, which is closer */
const RAD = Math.PI / 180;
export const greatCircleKm = (a, b) => { const dl = (b[2] - a[2]) * RAD, p1 = a[3] * RAD, p2 = b[3] * RAD, h = Math.sin((p2 - p1) / 2) ** 2 + Math.cos(p1) * Math.cos(p2) * Math.sin(dl / 2) ** 2; return 2 * 6371 * Math.asin(Math.min(1, Math.sqrt(h))); };
const plain = c => c[1].replace(/^the /, ''), latText = c => `${Math.abs(c[3]).toFixed(1)}°${c[3] >= 0 ? 'N' : 'S'}`;
const kmText = v => `${fmt(Math.round(v / 10) * 10)} km`;
// Fairness rules. Each needs a margin far wider than any error in the data, and stops short of a giveaway.
export const nsOK = (a, b) => { const g = Math.abs(a[3] - b[3]); return g >= 3 && g <= 20; };
export const kmOK = (a, b) => greatCircleKm(a, b) >= 500;
export const areaOK = (a, b) => { const q = Math.max(a[1], b[1]) / Math.min(a[1], b[1]); return q >= 1.25 && q <= 5; };
const sig3 = v => { const m = Math.pow(10, Math.max(0, Math.floor(Math.log10(v)) - 2)); return Math.round(v / m) * m; };
const areaText = v => v >= 1e6 ? `${fmt(sig3(v) / 1e6, 2)} million km²` : `${fmt(sig3(v))} km²`;
export const nearOK = (x, a, b) => { const da = greatCircleKm(x, a), db = greatCircleKm(x, b); const q = Math.max(da, db) / Math.min(da, db); return Math.min(da, db) >= 300 && q >= 1.3 && q <= 2.5; };
function nsRound(id, i, j) {
  const A = CITIES[i], B = CITIES[j], north = (i + j) % 2 === 0, top = A[3] > B[3] ? 0 : 1, correct = north ? top : 1 - top, W = [A, B][correct], L = [A, B][1 - correct];
  return { id, mode: 'geo', engine: 'lang', quick: true, title: `${A[0]} or ${B[0]}`, tag: 'Latitude',
    prompt: `Which city is farther ${north ? 'north' : 'south'}?`, choices: [{ t: `${A[0]}, ${plain(A)}` }, { t: `${B[0]}, ${plain(B)}` }], correct,
    hints: [`${L[0]} is at about ${Math.abs(Math.round(L[3]))}°${L[3] >= 0 ? 'N' : 'S'}.`],
    partsTitle: 'The latitudes', parts: [{ n: latText(A), en: A[0] }, { n: latText(B), en: B[0] }],
    explain: `${W[0]}. It lies at ${latText(W)} and ${L[0]} at ${latText(L)}: about ${kmText(Math.abs(A[3] - B[3]) * 111.2)} apart measured north to south.`, sources: [NE] };
}
function kmRound(id, i, j) {
  const A = CITIES[i], B = CITIES[j], km = greatCircleKm(A, B), deg = km / 6371 / RAD;
  return { id, mode: 'geo', engine: 'est', quick: true, title: `${A[0]} to ${B[0]}`, given: [['From', `${A[0]}, ${plain(A)}`], ['To', `${B[0]}, ${plain(B)}`]],
    prompt: 'How far apart are they, in a straight line over the globe?', unit: 'km', answer: () => km, input: { type: 'slider', min: 0, max: 20100, step: 100 }, tol: { rel: [0.1, 0.8] }, digits: 0,
    mental: `They are about ${fmt(deg, 0)}° of arc apart, and one degree of arc is about 111 km: roughly ${kmText(deg * 111.2)}, or ${fmt(Math.round(km / 1.609344 / 10) * 10)} miles.`,
    assumptions: 'The shortest path over a spherical Earth, between the two city centres.', sources: [NE] };
}
function nearRound(id, x, i, j) {
  const X = CITIES[x], A = CITIES[i], B = CITIES[j], da = greatCircleKm(X, A), db = greatCircleKm(X, B), correct = da < db ? 0 : 1, W = [A, B][correct], L = [A, B][1 - correct];
  return { id, mode: 'geo', engine: 'lang', quick: true, title: `Closer to ${X[0]}`, tag: 'Distance',
    ev: [{ n: X[0], en: plain(X) }], prompt: `Which is closer to ${X[0]}: ${A[0]} or ${B[0]}?`, choices: [{ t: `${A[0]}, ${plain(A)}` }, { t: `${B[0]}, ${plain(B)}` }], correct,
    hints: [`${L[0]} is about ${kmText(Math.max(da, db))} from ${X[0]}.`],
    partsTitle: 'The distances', parts: [{ n: kmText(da), en: `${X[0]} to ${A[0]}` }, { n: kmText(db), en: `${X[0]} to ${B[0]}` }],
    explain: `${W[0]}, at about ${kmText(Math.min(da, db))} against ${kmText(Math.max(da, db))} for ${L[0]}. Distances are the shortest paths over the globe.`, sources: [NE] };
}
const withThe = n => /^(United|Central African|Dominican|Democratic|Republic|Gambia|Bahamas|Netherlands|Philippines)/.test(n) ? 'the ' + n : n, cap1 = t => t.charAt(0).toUpperCase() + t.slice(1);
function areaRound(id, i, j) {
  const A = LANDS[i], B = LANDS[j], correct = A[1] > B[1] ? 0 : 1, W = [A, B][correct], L = [A, B][1 - correct];
  return { id, mode: 'geo', engine: 'lang', quick: true, title: `${A[0]} or ${B[0]}`, tag: 'Area',
    prompt: `Which country is larger in area: ${A[0]} or ${B[0]}?`, choices: [{ t: A[0] }, { t: B[0] }], correct,
    hints: [`${cap1(withThe(L[0]))} covers about ${areaText(L[1])}.`],
    partsTitle: 'The areas', parts: [{ n: areaText(A[1]), en: A[0] }, { n: areaText(B[1]), en: B[0] }],
    explain: `${W[0]}, at about ${areaText(W[1])} against ${areaText(L[1])} for ${withThe(L[0])}: about ${fmt(W[1] / L[1], 1)} times the size.`, sources: LANDSRC };
}

const hash = t => { let h = 2166136261; for (let i = 0; i < t.length; i++) { h ^= t.charCodeAt(i); h = Math.imul(h, 16777619); } return (h >>> 0).toString(36); };
export const QUICK = { cities: CITIES.length, lands: LANDS.length, templates: Object.keys(MATH), families: ['pin', 'ns', 'km', 'near', 'area', 'math'], count: window.OXBOW_QCOUNT || null };
// ids are self-describing, so a saved run can rebuild its round after a refresh
export function quickRound(id) {
  const [q, kind, a, b, c] = String(id).split(':'), n = CITIES.length, ok = v => Number.isInteger(+v) && +v >= 0 && +v < n;
  if (q !== 'q') return null;
  if (kind === 'pin') return ok(a) ? pinRound(id, CITIES[+a]) : null;
  if (kind === 'ns') return ok(a) && ok(b) && +a < +b && nsOK(CITIES[+a], CITIES[+b]) ? nsRound(id, +a, +b) : null;
  if (kind === 'km') return ok(a) && ok(b) && +a < +b && kmOK(CITIES[+a], CITIES[+b]) ? kmRound(id, +a, +b) : null;
  if (kind === 'near') return ok(a) && ok(b) && ok(c) && +b < +c && +a !== +b && +a !== +c && nearOK(CITIES[+a], CITIES[+b], CITIES[+c]) ? nearRound(id, +a, +b, +c) : null;
  if (kind === 'area') { const m = LANDS.length, in2 = v => Number.isInteger(+v) && +v >= 0 && +v < m; return in2(a) && in2(b) && +a < +b && areaOK(LANDS[+a], LANDS[+b]) ? areaRound(id, +a, +b) : null; }
  if (kind === 'math' && MATH[a]) return { id, mode: 'est', engine: 'est', quick: true, sources: [], ...MATH[a](rng(+b)) };
  return null;
}
// what makes two questions "the same": the id for map questions, the wording and numbers for arithmetic
export function quickSig(id) { if (!id.startsWith('q:math:')) return id; const r = quickRound(id); return 'm' + hash(r.prompt + JSON.stringify(r.given)); }
// a question of one family that this device has not been asked; null when the family has nothing new to offer
export function nextQuick(family, asked, recentMath = []) {
  const n = CITIES.length, rnd = k => Math.floor(Math.random() * k);
  for (let t = 0; t < 60; t++) {
    let id = null;
    if (family === 'pin') { if (!n) return null; id = 'q:pin:' + rnd(n); }
    else if (family === 'ns' || family === 'km') { if (n < 2) return null; const i = rnd(n), j = rnd(n); if (i === j) continue; id = `q:${family}:${Math.min(i, j)}:${Math.max(i, j)}`; }
    else if (family === 'area') { const m = LANDS.length; if (m < 2) return null; const i = rnd(m), j = rnd(m); if (i === j) continue; id = `q:area:${Math.min(i, j)}:${Math.max(i, j)}`; }
    else if (family === 'near') { if (n < 3) return null; const x = rnd(n), i = rnd(n), j = rnd(n); if (x === i || x === j || i === j) continue; id = `q:near:${x}:${Math.min(i, j)}:${Math.max(i, j)}`; }
    else { const pool = QUICK.templates.filter(k => !recentMath.includes(k)); id = `q:math:${pool[rnd(pool.length)]}:${1 + rnd(1e9)}`; }
    if (!quickRound(id)) continue;
    const sig = quickSig(id); if (!asked.has(sig)) return { id, sig };
  }
  if (family === 'pin') { for (let i = 0; i < n; i++) if (!asked.has('q:pin:' + i)) return { id: 'q:pin:' + i, sig: 'q:pin:' + i }; } // the small family: look through all of it
  return null;
}
