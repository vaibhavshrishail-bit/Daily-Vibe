// Quick rounds for the endless run. Nothing in this file states a fact from memory:
// city positions come from Natural Earth's populated-places table (built into cities.js by build/site.js),
// and every other number is calculated from the inputs shown on screen.
import { fmt, rng, dailyPlan } from './core.js';
import { moreRound, moreNext, moreCount, moreList, FAMILY as MOREFAM, MODEFAM } from './quick2.js';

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
      prompt: `What is the chance of making ${n === 2 ? 'both shots' : 'all ' + n + ' shots'}?`, unit: '%', answer: () => ans, input: { type: 'slider', min: 0, max: 100, step: 1 }, tol: { abs: [2.5, 25] }, digits: 1,
      mental: `Multiply by ${p / 100} once per shot: ${Array.from({ length: n }, (_, i) => fmt(Math.pow(p / 100, i + 1) * 100, 0) + '%').join(', then ')}.`, assumptions: INDEP };
  },
  double(r) {
    const g = pick(r, [2, 3, 4, 5, 6, 8, 9, 12]), ans = Math.log(2) / Math.log(1 + g / 100);
    return { title: `Doubling at ${g}%`, given: [['Growth', `${g}% a year, compounding`]], prompt: 'How many years does an amount growing at this rate take to double?', unit: 'years', answer: () => ans,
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
    return { title: `Up ${a}, down ${b}`, given: [['First', `up ${a}%`], ['Then', `down ${b}%`]], prompt: 'What is the overall change after these two steps, in percent?', unit: '%', answer: () => ans,
      input: { type: 'slider', min: -60, max: 60, step: 1 }, tol: { abs: [1.5, 20] }, digits: 1,
      mental: `Start at 100. Up ${a}% makes ${100 + a}. Down ${b}% of that takes off ${whole((100 + a) * b / 100)}, leaving ${whole(100 + ans)}: a change of ${ans > 0 ? '+' : '−'}${whole(Math.abs(ans))}%.` };
  },
  convert(r) {
    const km = pick(r, [5, 8, 10, 21.1, 42.2, 50, 80, 100, 160]), ans = km / 1.609344;
    return { title: `${km} km in miles`, given: [['Distance', `${km} km`]], prompt: 'How far is this in miles?', unit: 'miles', answer: () => ans,
      input: { type: 'number', unit: 'mi', units: ['mi'], alt: { miles: 1, mile: 1 } }, tol: { rel: [0.03, 0.4] }, digits: 1,
      mental: `A kilometer is about five-eighths of a mile: ${km} ÷ 8 × 5 = ${fmt(km / 8 * 5, 1)}.`, assumptions: 'One mile is exactly 1.609344 km.' };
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
      mental: `Ten percent of ${fmt(n)} is ${whole(n / 10)}. ${p}% is ${whole(p / 10)} of those: ${whole(ans)}.` };
  },
  temp(r) {
    const toF = r() < 0.5, v = toF ? -40 + 5 * Math.floor(r() * 18) : 5 * Math.floor(r() * 23), ans = toF ? v * 9 / 5 + 32 : (v - 32) * 5 / 9, deg = n => `${String(n).replace('-', '−')}°`;
    return { title: toF ? `${deg(v)}C in Fahrenheit` : `${deg(v)}F in Celsius`, given: [['Temperature', `${deg(v)}${toF ? 'C' : 'F'}`]], prompt: `What is this temperature in ${toF ? 'Fahrenheit' : 'Celsius'}?`, unit: toF ? '°F' : '°C', answer: () => ans,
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
    return { mode: 'earth', title: `Thunder after ${t} seconds`, given: [['Flash to thunder', `${t} seconds`], ['Speed of sound in air', '343 m/s']], prompt: 'How far away was the lightning strike?', unit: 'km', answer: () => ans,
      input: { type: 'slider', min: 0, max: 12, step: 0.1 }, tol: { rel: [0.06, 0.5] }, digits: 1,
      mental: `Sound covers about a kilometer every three seconds, so ${t} ÷ 3 is about ${fmt(t / 3, 1)} km. Exactly: 343 × ${t} = ${fmt(343 * t)} m.`,
      assumptions: 'The flash arrives at once. Sound travels at 343 m/s, its speed in air at 20 °C.', sources: [SRC.sound] };
  },
  fall(r) {
    const t = (10 + Math.floor(r() * 51)) / 10, ans = 4.9 * t * t;
    return { mode: 'earth', title: `A ${fmt(t, 1)}-second drop`, given: [['Time to fall', `${fmt(t, 1)} seconds, starting from rest`], ['Gravity', '9.8 m/s²']], prompt: 'How far did the stone fall?', unit: 'm', answer: () => ans,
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
    return { mode: 'life', title: `${b} beats a minute`, given: [['Heart rate', `${b} beats a minute`], ['Period', span]], prompt: `How many times does a heart beat in ${nm} at this rate?`, unit: 'beats', answer: () => ans,
      input: { type: 'number', unit: '', units: [] }, tol: { rel: [0.04, 0.5] }, digits: 0,
      mental: mins === 60 ? `${b} × 60 = ${fmt(ans)}.` : mins === 1440 ? `A day has 24 × 60 = 1,440 minutes. ${b} × 1,440 = ${fmt(ans)}. For a quick figure, ${b} × 1,500 = ${fmt(b * 1500)}.` : `A week has 7 × 1,440 = 10,080 minutes, just over ten thousand. ${b} × 10,080 = ${fmt(ans)}.`,
      assumptions: 'A steady rate for the whole period.' };
  },
  halflife(r) {
    const h = pick(r, [2, 3, 4, 5, 6, 8, 10, 12, 15, 20, 30]), k = pick(r, [0.5, 1.5, 2, 2.5, 3, 4, 5]), unit = pick(r, ['hours', 'days', 'years']), t = h * k, ans = 100 * Math.pow(0.5, k), n = Math.floor(k);
    return { mode: 'earth', title: `Half gone every ${h} ${unit}`, given: [['Half-life', `${h} ${unit}`], ['Time passed', `${whole(t)} ${unit}`]], prompt: 'What percentage of the original amount is left?', unit: '%', answer: () => ans,
      input: { type: 'slider', min: 0, max: 100, step: 0.5 }, tol: { abs: [1.5, 20] }, digits: 1,
      mental: Number.isInteger(k) ? `${whole(t)} ${unit} is ${k} half-lives. Halve 100% ${k} times: ${Array.from({ length: k }, (_, i) => whole(100 / 2 ** (i + 1)) + '%').join(', ')}.`
        : `${whole(t)} ${unit} is ${k} half-lives. ${n ? `${n} whole halving${n > 1 ? 's leave' : ' leaves'} ${whole(100 / 2 ** n)}%. ` : ''}Half of a half-life multiplies by the square root of a half, about 0.71: ${fmt(ans, 1)}%.`,
      assumptions: 'Steady exponential decay: the same fraction is lost in every equal stretch of time.', sources: [SRC.half] };
  },
  scale(r) {
    const N = pick(r, [25000, 50000, 100000, 250000, 500000, 1000000]), cm = (3 + Math.floor(r() * 56)) / 2, ans = cm * N / 100000;
    return { mode: 'geo', title: `${whole(cm)} cm on a 1:${fmt(N)} map`, given: [['Map scale', `1:${fmt(N)}`], ['Distance on the map', `${whole(cm)} cm`]], prompt: 'How far is this map distance on the ground?', unit: 'km', answer: () => ans,
      input: { type: 'number', unit: 'km', units: ['km', 'm'], alt: { m: 0.001 } }, tol: { rel: [0.03, 0.4] }, digits: ans < 10 ? 2 : 1,
      mental: `At 1:${fmt(N)}, one centimeter on the map is ${fmt(N)} cm on the ground, which is ${whole(N / 100000)} km. ${whole(cm)} × ${whole(N / 100000)} = ${whole(ans)} km.` };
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
    assumptions: 'The shortest path over a spherical Earth, between the two city centers.', sources: [NE] };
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

/* ---- four-option questions and knowledge questions (outlines, capitals, borders)
   Options are fixed by the question's id, so a question reads the same for everyone and after a refresh. */
const CAPS = window.OXBOW_CAPS || [];                                              // [country, capital, continent, other accepted spelling?]
const BORD = window.OXBOW_BORD || { n: [], adj: [], hold: [], skip: [] };           // countries, agreed land borders, pairs the two sources disagree on, countries left out
const NATSRC = [{ t: 'Countries dataset: mledoze/countries', u: 'https://github.com/mledoze/countries' }, { t: 'Checked against Natural Earth, public domain', u: 'https://www.naturalearthdata.com/' }];
const seeded = id => rng((parseInt(hash(id), 36) % 2147483000) + 1);
const shuffle = (a, r) => { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
const fourWay = (id, right, wrong) => { const r = seeded(id), opts = shuffle([right, ...shuffle(wrong, r).slice(0, 3)], r); return { choices: opts.map(t => ({ t })), correct: opts.indexOf(right) }; };
const sortedInts = (list, max) => list.every(v => /^\d+$/.test(v) && +v < max) && list.every((v, k) => k === 0 || +list[k - 1] < +v);
const label = c => `${c[0]}, ${plain(c)}`;
const ADJ = BORD.n.map(() => new Set()), HOLD = BORD.n.map(() => new Set());
BORD.adj.forEach(([a, b]) => { ADJ[a].add(b); ADJ[b].add(a); }); BORD.hold.forEach(([a, b]) => { HOLD[a].add(b); HOLD[b].add(a); });
const SKIP = new Set(BORD.skip);

function n4Round(id, idx) {
  const C4 = idx.map(i => CITIES[i]), north = idx.reduce((a, b) => a + b, 0) % 2 === 0, order = C4.slice().sort((a, b) => north ? b[3] - a[3] : a[3] - b[3]);
  if (Math.abs(order[0][3] - order[1][3]) < 3) return null;
  return { id, mode: 'geo', engine: 'lang', quick: true, title: `Farthest ${north ? 'north' : 'south'}`, tag: 'Latitude',
    prompt: `Which of these four cities is farthest ${north ? 'north' : 'south'}?`, choices: C4.map(c => ({ t: label(c) })), correct: C4.indexOf(order[0]),
    hints: [`${order[1][0]} is at about ${Math.abs(Math.round(order[1][3]))}°${order[1][3] >= 0 ? 'N' : 'S'}.`],
    partsTitle: 'The latitudes', parts: order.map(c => ({ n: latText(c), en: c[0] })),
    explain: `${order[0][0]}, at ${latText(order[0])}. Next is ${order[1][0]} at ${latText(order[1])}.`, sources: [NE] };
}
function c4Round(id, x, idx) {
  const X = CITIES[x], order = idx.map(i => ({ c: CITIES[i], d: greatCircleKm(X, CITIES[i]) })).sort((a, b) => a.d - b.d);
  if (order[0].d < 300 || order[1].d / order[0].d < 1.3) return null;
  return { id, mode: 'geo', engine: 'lang', quick: true, title: `Closest to ${X[0]}`, tag: 'Distance', ev: [{ n: X[0], en: plain(X) }],
    prompt: `Which of these four cities is closest to ${X[0]}?`, choices: idx.map(i => ({ t: label(CITIES[i]) })), correct: idx.indexOf(CITIES.indexOf(order[0].c)),
    hints: [`${order[1].c[0]} is about ${kmText(order[1].d)} from ${X[0]}.`],
    partsTitle: 'The distances', parts: order.map(o => ({ n: kmText(o.d), en: `${X[0]} to ${o.c[0]}` })),
    explain: `${order[0].c[0]}, at about ${kmText(order[0].d)}. Next is ${order[1].c[0]} at ${kmText(order[1].d)}. Distances are the shortest paths over the globe.`, sources: [NE] };
}
function a4Round(id, idx) {
  const order = idx.map(i => LANDS[i]).sort((a, b) => b[1] - a[1]);
  if (order[0][1] / order[1][1] < 1.25) return null;
  return { id, mode: 'geo', engine: 'lang', quick: true, title: 'The largest of four', tag: 'Area',
    prompt: 'Which of these four countries is the largest in area?', choices: idx.map(i => ({ t: LANDS[i][0] })), correct: idx.indexOf(LANDS.indexOf(order[0])),
    hints: [`${cap1(withThe(order[1][0]))} covers about ${areaText(order[1][1])}.`],
    partsTitle: 'The areas', parts: order.map(l => ({ n: areaText(l[1]), en: l[0] })),
    explain: `${order[0][0]}, at about ${areaText(order[0][1])}. Next is ${withThe(order[1][0])} at ${areaText(order[1][1])}.`, sources: LANDSRC };
}
function shapeRound(id, i) {
  const L = LANDS[i]; if (!L || !L[3]) return null;
  const peers = LANDS.filter(o => o !== L && o[3] && o[2] === L[2]), near = peers.filter(o => Math.max(o[1], L[1]) / Math.min(o[1], L[1]) <= 5), pool = near.length >= 3 ? near : peers.length >= 3 ? peers : LANDS.filter(o => o !== L && o[3]);
  return { id, mode: 'geo', engine: 'lang', quick: true, title: 'Whose outline?', tag: 'Outline', ...fourWay(id, L[0], pool.map(o => o[0])),
    figure: `<svg viewBox="0 0 480 360" class="shape" role="img" aria-label="The outline of a country, drawn north-up"><path d="${L[3]}"/></svg>`,
    prompt: 'Which country has this outline?', hints: [`It covers about ${areaText(L[1])}.`],
    explain: `${L[0]}. It covers about ${areaText(L[1])}. The outline is drawn north-up from Natural Earth data, with the smallest islands left out.`, sources: NATSRC };
}
function capRound(id, i, reverse) {
  const C = CAPS[i]; if (!C) return null; const peers = CAPS.filter(o => o !== C && o[2] === C[2]), pool = peers.length >= 3 ? peers : CAPS.filter(o => o !== C);
  return reverse
    ? { id, mode: 'geo', engine: 'lang', quick: true, title: `${C[1]} is the capital of…`, tag: 'Capitals', ...fourWay(id, C[0], pool.map(o => o[0])), prompt: `${C[1]} is the capital of which country?`,
        hints: [`The country is in ${C[2] === 'Americas' ? 'the Americas' : C[2]}.`], explain: `${C[1]} is the capital of ${withThe(C[0])}.`, sources: NATSRC }
    : { id, mode: 'geo', engine: 'lang', quick: true, title: `The capital of ${withThe(C[0])}`, tag: 'Capitals', ...fourWay(id, C[1], pool.map(o => o[1])), prompt: `What is the capital of ${withThe(C[0])}?`,
        hints: [`It begins with the letter ${C[1][0]}.`], explain: `${C[1]} is the capital of ${withThe(C[0])}.`, sources: NATSRC };
}
function bdRound(id, x, y) {
  if (!BORD.n[x] || !BORD.n[y] || SKIP.has(x) || SKIP.has(y) || !ADJ[x].has(y)) return null;
  const free = z => z !== x && !SKIP.has(z) && !ADJ[x].has(z) && !HOLD[x].has(z), hop2 = new Set(); ADJ[x].forEach(n => ADJ[n].forEach(z => { if (free(z)) hop2.add(z); }));
  const same = BORD.n.map((_, z) => z).filter(z => free(z) && BORD.n[z][1] === BORD.n[x][1] && !hop2.has(z)), r = seeded(id), wrong = [...shuffle([...hop2], r), ...shuffle(same, r)].slice(0, 3);
  if (wrong.length < 3) return null;
  const X = BORD.n[x][0], opts = shuffle([y, ...wrong], r), nb = [...ADJ[x]].map(z => BORD.n[z][0]).sort(); // the full agreed list, including neighbors this game never asks about
  return { id, mode: 'geo', engine: 'lang', quick: true, title: `Next door to ${withThe(X)}`, tag: 'Borders', prompt: `Which of these countries shares a land border with ${withThe(X)}?`,
    choices: opts.map(z => ({ t: BORD.n[z][0] })), correct: opts.indexOf(y), hints: [`${cap1(withThe(X))} has ${nb.length} land neighbour${nb.length === 1 ? '' : 's'} in this game’s data.`],
    explain: `${BORD.n[y][0]}. Land neighbors of ${withThe(X)} that both sources agree on: ${nb.join(', ')}.`, sources: NATSRC };
}

export const QUICK = { cities: CITIES.length, lands: LANDS.length, templates: Object.keys(MATH), families: ['pin', 'ns', 'km', 'near', 'area', 'shape', 'cap', 'bd', 'math'], count: window.OXBOW_QCOUNT || null };
// ids are self-describing, so a saved run can rebuild its round after a refresh
export function quickRound(id) {
  const [q, kind, ...v] = String(id).split(':'), [a, b, c] = v, n = CITIES.length, ok = t => /^\d+$/.test(t) && +t < n;
  if (q !== 'q') return null;
  if (kind === 'pin') return v.length === 1 && ok(a) ? pinRound(id, CITIES[+a]) : null;
  if (kind === 'ns') return v.length === 2 && ok(a) && ok(b) && +a < +b && nsOK(CITIES[+a], CITIES[+b]) ? nsRound(id, +a, +b) : null;
  if (kind === 'km') return v.length === 2 && ok(a) && ok(b) && +a < +b && kmOK(CITIES[+a], CITIES[+b]) ? kmRound(id, +a, +b) : null;
  if (kind === 'near') return v.length === 3 && ok(a) && ok(b) && ok(c) && +b < +c && +a !== +b && +a !== +c && nearOK(CITIES[+a], CITIES[+b], CITIES[+c]) ? nearRound(id, +a, +b, +c) : null;
  if (kind === 'n4') return v.length === 4 && sortedInts(v, n) ? n4Round(id, v.map(Number)) : null;
  if (kind === 'c4') return v.length === 5 && ok(a) && sortedInts(v.slice(1), n) && !v.slice(1).includes(a) ? c4Round(id, +a, v.slice(1).map(Number)) : null;
  if (kind === 'a4') return v.length === 4 && sortedInts(v, LANDS.length) ? a4Round(id, v.map(Number)) : null;
  if (kind === 'area') { const m = LANDS.length, in2 = t => /^\d+$/.test(t) && +t < m; return v.length === 2 && in2(a) && in2(b) && +a < +b && areaOK(LANDS[+a], LANDS[+b]) ? areaRound(id, +a, +b) : null; }
  if (kind === 'shape') return v.length === 1 && /^\d+$/.test(a) ? shapeRound(id, +a) : null;
  if (kind === 'cap' || kind === 'capof') return v.length === 1 && /^\d+$/.test(a) ? capRound(id, +a, kind === 'capof') : null;
  if (kind === 'bd') return v.length === 2 && /^\d+$/.test(a) && /^\d+$/.test(b) ? bdRound(id, +a, +b) : null;
  if (kind === 'math' && v.length === 2 && MATH[a] && /^\d+$/.test(b)) return { id, mode: 'est', engine: 'est', quick: true, sources: [], ...MATH[a](rng(+b)) };
  return moreRound(id); // the families for the other six games live in quick2.js
}
// what makes two questions "the same": the id for map and knowledge questions, the wording and numbers for arithmetic
export function quickSig(id) { if (!id.startsWith('q:math:')) return id; const r = quickRound(id); return 'm' + hash(r.prompt + JSON.stringify(r.given)); }

/* Difficulty. A run starts on widely known cities, wide margins and two options, and tightens as the streak grows.
   Every level is a subset of the fair questions above: a harder level only allows smaller (still safe) margins. */
export const LEVELS = [{ tier: 1, ns: 8, near: 1.8, area: 2, four: false, land: 3e5 }, { tier: 2, ns: 5, near: 1.5, area: 1.5, four: true, land: 8e4 }, { tier: 3, ns: 3, near: 1.3, area: 1.25, four: true, land: 0 }];
export const levelFor = streak => streak < 5 ? 0 : streak < 15 ? 1 : 2;
const TIERED = [1, 2, 3].map(t => CITIES.map((c, i) => i).filter(i => (CITIES[i][5] || 3) <= t));
const KNOWN = new Map(CITIES.map(c => [c[0], c[5] || 3]));
const pickN = (pool, k, rnd) => { const out = new Set(); let guard = 0; while (out.size < k && guard++ < 200) out.add(pool[rnd(pool.length)]); return out.size === k ? [...out].sort((x, y) => x - y) : null; };
// one candidate id for a family at a level, or null when the draw does not meet the level's margins; rnd(k) gives a whole number below k
function candidate(family, lv, rnd, recentMath = []) {
  const L = LEVELS[lv], pool = TIERED[L.tier - 1], n = CITIES.length;
  if (!n && family !== 'math' && family !== 'area' && family !== 'shape' && family !== 'cap' && family !== 'bd') return null;
  if (family === 'pin') return 'q:pin:' + pool[rnd(pool.length)];
  if (family === 'km') { const p = pickN(pool, 2, rnd); return p && `q:km:${p[0]}:${p[1]}`; }
  if (family === 'ns') {
    if (L.four) { const p = pickN(pool, 4, rnd), r = p && quickRound('q:n4:' + p.join(':')); if (!r) return null; const lat = p.map(i => CITIES[i][3]).sort((x, y) => /north/.test(r.prompt) ? y - x : x - y); return Math.abs(lat[0] - lat[1]) >= L.ns ? r.id : null; }
    const p = pickN(pool, 2, rnd); return p && Math.abs(CITIES[p[0]][3] - CITIES[p[1]][3]) >= L.ns ? `q:ns:${p[0]}:${p[1]}` : null;
  }
  if (family === 'near') {
    const x = pool[rnd(pool.length)], p = pickN(pool.filter(i => i !== x), L.four ? 4 : 2, rnd); if (!p) return null;
    const d = p.map(i => greatCircleKm(CITIES[x], CITIES[i])).sort((u, w) => u - w); if (d[1] / d[0] < L.near) return null;
    return L.four ? `q:c4:${x}:${p.join(':')}` : `q:near:${x}:${p[0]}:${p[1]}`;
  }
  if (family === 'area') {
    const all = LANDS.map((l, i) => i).filter(i => LANDS[i][1] >= L.land), p = all.length >= 4 ? pickN(all, L.four ? 4 : 2, rnd) : null; if (!p) return null;
    const a = p.map(i => LANDS[i][1]).sort((u, w) => w - u); if (a[0] / a[1] < L.area) return null;
    return L.four ? 'q:a4:' + p.join(':') : `q:area:${p[0]}:${p[1]}`;
  }
  if (family === 'shape') { const all = LANDS.map((l, i) => i).filter(i => LANDS[i][3] && LANDS[i][1] >= L.land); return all.length ? 'q:shape:' + all[rnd(all.length)] : null; }
  if (family === 'cap') { const all = CAPS.map((c, i) => i).filter(i => (KNOWN.get(CAPS[i][1]) || 4) <= (lv === 0 ? 2 : lv === 1 ? 3 : 4)); return all.length ? `q:${rnd(2) ? 'cap' : 'capof'}:${all[rnd(all.length)]}` : null; }
  if (family === 'bd') { if (!BORD.adj.length) return null; const [a, b] = BORD.adj[rnd(BORD.adj.length)]; return rnd(2) ? `q:bd:${a}:${b}` : `q:bd:${b}:${a}`; }
  const tpl = QUICK.templates.filter(k => !recentMath.includes(k)); return `q:math:${tpl[rnd(tpl.length)]}:${1 + rnd(1e9)}`;
}
// a question of one family that this device has not been asked; null when the family has nothing new to offer.
// It looks at the asked-for level first and then at the harder ones, so a small family is used up before it is skipped.
export function nextQuick(family, asked, recentMath = [], level = 2) {
  const rnd = k => Math.floor(Math.random() * k);
  if (MOREFAM[family]) return moreNext(family, asked, rnd);
  for (let lv = Math.max(0, Math.min(2, level)); lv <= 2; lv++) for (let t = 0; t < 80; t++) {
    const id = candidate(family, lv, rnd, recentMath); if (!id || !quickRound(id)) continue;
    const sig = quickSig(id); if (!asked.has(sig)) return { id, sig };
  }
  const sweep = family === 'pin' ? CITIES.map((c, i) => 'q:pin:' + i) : family === 'shape' ? LANDS.map((l, i) => 'q:shape:' + i) : family === 'cap' ? CAPS.flatMap((c, i) => ['q:cap:' + i, 'q:capof:' + i]) : family === 'bd' ? BORD.adj.flatMap(([a, b]) => [`q:bd:${a}:${b}`, `q:bd:${b}:${a}`]) : [];
  for (const id of sweep) if (!asked.has(id) && quickRound(id)) return { id, sig: id }; // the small families: look through all of them before giving up
  return null;
}

/* The daily run's computed round and its fall-back final clue. Both are fixed by the day number, so everyone gets the same one. */
const GEOFILL = ['shape', 'bd', 'near', 'cap', 'ns', 'area', 'km'], NONE = new Set();
export function fillRound(id) {
  const m = /^fill:(\d+):(\d)$/.exec(String(id)); if (!m) return null;
  const day = +m[1], slot = +m[2], r = rng(day * 7919 + slot * 104729 + 17), rnd = k => Math.floor(r() * k);
  // the day's plan says which game this slot belongs to, so the daily keeps its even spread of games
  const plan = dailyPlan(day), mode = (plan.modes && plan.modes[slot]) || 'geo', fams = mode === 'geo' ? GEOFILL : mode === 'est' ? ['math'] : MODEFAM[mode] || ['math'];
  for (let t = 0; t < 400; t++) {
    const family = fams[rnd(fams.length)], qid = MOREFAM[family] ? (moreNext(family, NONE, rnd) || {}).id : candidate(family, 1, rnd), round = qid && quickRound(qid);
    if (round && (round.mode === mode || (mode === 'geo' && round.mode === 'pin'))) return { ...round, id, fill: true };
  }
  return { ...quickRound('q:math:pct:' + (day * 10 + slot + 1)), id, fill: true };
}
export function fillFinal(id) {
  const m = /^fillfinal:(\d+)$/.exec(String(id)); if (!m || !CAPS.length) return null;
  const known = CAPS.filter(c => (KNOWN.get(c[1]) || 4) <= 3), pool = known.length >= 20 ? known : CAPS, C = pool[Math.floor(rng(+m[1] * 15485863 + 5)() * pool.length)];
  return { id, category: 'World capitals', clue: `This city is the capital of ${withThe(C[0])}.`, answer: C[1], accept: [C[1], ...(C[3] ? [C[3]] : [])], explain: `${C[1]} is the capital of ${withThe(C[0])}. Both datasets behind this game list it, and neither lists a second capital.`, sources: NATSRC, fill: true };
}

/* One game at a time. Each game has its own families of computed questions; a single game works through them in turn, so the
   kinds of question keep changing, and a family that runs dry is passed over. */
// Night Sky and Restless Earth also take the calculation rounds that carry their name: the radio signal's delay; thunder, a fall and a half-life
export const GAMEFAM = { geo: ['pin', 'ns', 'shape', 'near', 'km', 'cap', 'area', 'bd'], est: ['math'], ...MODEFAM, sky: [...MODEFAM.sky, 'math'], earth: [...MODEFAM.earth, 'math'] };
export function nextFor(mode, asked, turn = 0, recentMath = [], level = 1) {
  const fams = GAMEFAM[mode] || [];
  for (let k = 0; k < fams.length; k++) {
    const f = fams[(turn + k) % fams.length];
    if (f !== 'math') { const got = nextQuick(f, asked, recentMath, level); if (got) return got; continue; }
    for (let t = 0; t < 60; t++) { const got = nextQuick('math', asked, recentMath, level); if (got && quickRound(got.id).mode === mode) return got; } // Close Enough keeps to plain arithmetic
  }
  return null;
}
/* The endless run's ladder. The run has three levels, set by the streak (levelFor above): Level 1 up to a streak of 4, Level 2 from 5,
   Level 3 from 15. Geography is graded question by question (LEVELS above: better-known cities and wider margins first, two options
   before four). Every other computed question carries a rating from 1 to 3 by its kind, and a level deals the kinds with its rating:
     1  a two-way choice, a plain look-up with four options, or a one-step sum
     2  four options that take a step of working, a sort into two groups, or putting four in order where the facts are well known
     3  matching, ordering by figures few people carry, estimates with nothing to lean on, and the experiments whose answer goes
        against the first guess
   Experiments are rated by the law behind them and the arithmetic questions by their template, so those two games climb as well.
   The ratings are first estimates, made on December 11, 2026 from the questions themselves, to be corrected from players' ratings. */
export const RATING = {
  fam: { exo: 1, day: 1, mon: 1, bin: 2, csr: 2, atb: 2, script: 2, exol: 3, exom: 3,
    first: 1, era4: 2, evs: 2, ord4: 2, gap: 3, year: 3, evm: 3, bwf: 1, bwo: 2, bwm: 3, elc: 1, elx: 2, elm: 2, elo: 3,
    gdr: 1, phf: 1, gdm: 2, gdd: 2, gov: 2, phs: 2, cmp: 3, pho: 3, flg: 1, olf: 1, flw: 2, brs: 2, crs: 2, olo: 3, olm: 3,
    mohs: 1, mohs4: 2, quake: 2, tzd: 2, sun4: 2, mohss: 2, mohso: 3, sun: 3, dayl: 3, solar: 3, pl: 1, pl4: 2, pls: 2, plo: 3, plx: 3,
    vent: 1, card: 1, grow: 1, mag: 1, dna: 2, charg: 2, don: 2, rec: 2, punn: 2, codon: 3, aa: 3, abo: 3, hw: 3,
    beat: 1, bar: 1, mixl: 1, foot: 2, metre: 2, key: 2, deg: 2, semi: 2, paper: 2, hex: 2, degm: 3, iv: 3, triad: 3,
    days: 1, grid: 2, digits: 2, order: 2, liar: 3, scale: 3 },
  exp: { ohmV: 1, spring: 1, press: 1, resist: 2, wave: 2, boyle: 2, ohmR: 2, lever: 2, float: 2, charles: 2, mix: 2, light: 3, brake: 3, pendL: 3, pendM: 3, fallH: 3, fallM: 3, kepler: 3 },
  math: { pct: 1, convert: 1, speed: 1, mult: 1, thunder: 1, heart: 1, scale: 1, temp: 2, frac: 2, product: 2, pace: 2, updown: 2, streak: 2, double: 2, halflife: 2, signal: 2, atleast: 3, compound: 3, bayes: 3, fall: 3, semitone: 3 } };
// the rating of one computed question; null for geography, which is graded by LEVELS instead
export function ratingOf(id) { const p = String(id).split(':'); return p[1] === 'math' ? RATING.math[p[2]] ?? 2 : p[1] === 'exp' ? RATING.exp[p[2]] ?? 2 : RATING.fam[p[1]] ?? null; }
let MATHMODE = null; const mathMode = k => (MATHMODE ||= Object.fromEntries(QUICK.templates.map(t => [t, quickRound(`q:math:${t}:1`).mode])))[k];
// the next question for a game at a level of the ladder: the kinds rated for that level take turns; if the game has none left there,
// the nearest rating is used (the harder one first), so the run never stalls
export function nextScaled(mode, asked, turn = 0, recentMath = [], level = 0) {
  if (mode === 'geo') return nextFor(mode, asked, turn, recentMath, level);
  const rnd = k => Math.floor(Math.random() * k), fams = GAMEFAM[mode] || [], want = Math.max(0, Math.min(2, level)) + 1;
  const tpl = w => QUICK.templates.filter(k => mathMode(k) === mode && RATING.math[k] === w);
  const has = (f, w) => f === 'math' ? tpl(w).length > 0 : f === 'exp' ? Object.values(RATING.exp).includes(w) : (RATING.fam[f] ?? 2) === w;
  for (const w of [want, ...[1, 2, 3].filter(x => x !== want).sort((a, b) => Math.abs(a - want) - Math.abs(b - want) || b - a)]) {
    const sub = fams.filter(f => has(f, w));
    for (let k = 0; k < sub.length; k++) { const f = sub[(turn + k) % sub.length];
      if (f === 'math') { const all = tpl(w), fresh = all.filter(t => !recentMath.includes(t)), pool = fresh.length ? fresh : all; // the few templates of a level may all be recent: better a recent kind than the wrong level
        for (let t = 0; t < 40; t++) { const id = `q:math:${pool[rnd(pool.length)]}:${1 + rnd(1e9)}`, sig = quickSig(id); if (!asked.has(sig)) return { id, sig }; } continue; }
      if (f === 'exp') { const list = (moreList('exp') || []).filter(id => RATING.exp[id.split(':')[2]] === w && !asked.has(id)); if (list.length) { const id = list[rnd(list.length)]; return { id, sig: id }; } continue; }
      const got = nextQuick(f, asked, recentMath, level); if (got) return got; }
  }
  return nextFor(mode, asked, turn, recentMath, level);
}
// how many computed questions a game can draw on (a floor: the families too large to list are left out)
export const gameCount = mode => mode === 'geo' ? (QUICK.count ? QUICK.count.total : 0) : mode === 'est' ? Infinity : moreCount(mode);
