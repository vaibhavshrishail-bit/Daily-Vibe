// Computed questions for the six games beyond geography and arithmetic. As in quick.js, nothing here is a fact from memory:
// each family is built either from data that two independent datasets agree on (build/site.js writes it to words.js), from a
// short table whose every row was read on the cited page, or from a stated rule applied to the numbers shown on screen.
// test/unit.js recomputes every family independently.
import { fmt, rng } from './core.js';
import { LOGIC, logicRound, logicIds } from './logic.js';

const hash = t => { let h = 2166136261; for (let i = 0; i < t.length; i++) { h ^= t.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; };
const seeded = id => rng((hash(id) % 2147483000) + 1);
const shuffle = (a, r) => { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
// four options fixed by the question's id: the right one and up to three wrong ones (duplicates of the right answer are dropped)
const four = (id, right, wrong) => { const r = seeded(id), w = [...new Set(wrong.map(String))].filter(x => x !== String(right)), opts = shuffle([String(right), ...shuffle(w, r).slice(0, 3)], r); return { choices: opts.map(t => ({ t })), correct: opts.indexOf(String(right)) }; };
const two = (a, b, firstWins) => ({ choices: [{ t: a }, { t: b }], correct: firstWins ? 0 : 1 });
const WP = (t, slug) => ({ t: 'Wikipedia: ' + t, u: 'https://en.wikipedia.org/wiki/' + slug });
const cap1 = t => t.charAt(0).toUpperCase() + t.slice(1), int = t => /^\d+$/.test(t), num = v => fmt(v, Number.isInteger(+(+v).toFixed(6)) ? 0 : Number.isInteger(+(v * 10).toFixed(6)) ? 1 : 2);
const ord = n => { const v = n % 100; return n + (['th', 'st', 'nd', 'rd'][(v - 20) % 10] || ['th', 'st', 'nd', 'rd'][v] || 'th'); };
const plural = (n, w) => `${num(n)} ${w}${n === 1 ? '' : 's'}`;
const sortedIdx = (v, max) => v.every(t => int(t) && +t < max) && v.every((t, k) => k === 0 || +v[k - 1] < +t);
const base = (id, mode, o) => ({ id, mode, engine: 'lang', quick: true, hints: [], ...o });
const est = (id, mode, o) => ({ id, mode, engine: 'est', quick: true, digits: 0, ...o });

/* ================================================================ Language Detective */
const WORDS = window.OXBOW_WORDS || { langs: {}, exo: [], days: {}, months: {}, own: [] };
const CLDR = { t: 'Unicode CLDR locale data', u: 'https://cldr.unicode.org/' }, MLE = { t: 'Countries dataset: mledoze/countries', u: 'https://github.com/mledoze/countries' }, DFNS = { t: 'Checked against the date-fns locale files', u: 'https://github.com/date-fns/date-fns' };
const LANG = c => WORDS.langs[c] || c, flat = s => s.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^\p{L}]/gu, '');
const EXO = WORDS.exo, EXL = [...new Set(EXO.flatMap(r => Object.keys(r[1])))].sort();
const inLang = l => EXO.map((r, i) => i).filter(i => EXO[i][1][l]);
const EXIDX = Object.fromEntries(EXL.map(l => [l, inLang(l)]));
function exoRound(id, l, i) {
  const row = EXO[i], name = row && row[1][l]; if (!name) return null;
  const r = seeded(id), others = shuffle(EXIDX[l].filter(k => k !== i && flat(EXO[k][1][l]) !== flat(name)), r); if (others.length < 5) return null;
  const wrong = others.slice(0, 3), evd = others.slice(3, 5), opts = shuffle([i, ...wrong], r);
  return base(id, 'lang', { title: `${LANG(l)}: ${name}`, tag: 'Country names', shows: `Language: ${LANG(l)}`, ev: evd.map(k => ({ n: EXO[k][1][l], en: EXO[k][0] })),
    prompt: `In ${LANG(l)}, which of these countries is called “${name}”?`, choices: opts.map(k => ({ t: EXO[k][0] })), correct: opts.indexOf(i),
    hints: [`In English its name begins with ${row[0][0]}.`], partsTitle: `These four in ${LANG(l)}`, parts: opts.map(k => ({ n: EXO[k][1][l], en: EXO[k][0] })),
    explain: `${row[0]}. “${name}” is the ${LANG(l)} name for it.`, sources: [MLE, CLDR] });
}
const EXOL = l => l !== 'ru'; // the which-language question stays within the Latin alphabet, so the script does not give it away
function exolRound(id, i, l) {
  const row = EXO[i], name = row && row[1][l]; if (!name || !EXOL(l)) return null;
  const r = seeded(id), rivals = shuffle(Object.keys(row[1]).filter(k => k !== l && EXOL(k) && flat(row[1][k]) !== flat(name)).sort(), r); if (rivals.length < 3) return null;
  const opts = shuffle([l, ...rivals.slice(0, 3)], r);
  return base(id, 'lang', { title: `${row[0]}: ${name}`, tag: 'Which language', showsNot: 'the language is the answer', prompt: `“${name}” is the name for ${row[0]} in one of these languages. Which one?`,
    choices: opts.map(k => ({ t: LANG(k) })), correct: opts.indexOf(l), partsTitle: `${row[0]} in these four`, parts: opts.map(k => ({ n: row[1][k], en: LANG(k) })),
    explain: `${LANG(l)}. The other three languages each have their own name for ${row[0]}, listed above.`, sources: [MLE, CLDR] });
}
const DAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'], MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
function calRound(id, kind, l, k) {
  const set = (kind === 'day' ? WORDS.days : WORDS.months)[l], EN = kind === 'day' ? DAYS : MONTHS; if (!set || !(k < EN.length)) return null;
  const r = seeded(id), rest = shuffle(EN.map((e, i) => i).filter(i => i !== k), r), evd = rest.slice(0, 2).sort((a, b) => a - b), opts = [k, ...rest.slice(2, 5)].sort((a, b) => a - b);
  const hint = kind === 'day' ? (k === 0 || k === 6 ? 'It is one of the two weekend days.' : 'It falls between Monday and Friday.') : `It is in the ${k < 6 ? 'first' : 'second'} half of the year.`;
  return base(id, 'lang', { title: `${LANG(l)}: ${set[k]}`, tag: kind === 'day' ? 'Days of the week' : 'Months', shows: `Language: ${LANG(l)}`, ev: evd.map(i => ({ n: set[i], en: EN[i] })),
    prompt: `In ${LANG(l)}, which ${kind === 'day' ? 'day' : 'month'} is “${set[k]}”?`, choices: opts.map(i => ({ t: EN[i] })), correct: opts.indexOf(k), hints: [hint],
    partsTitle: `The ${kind === 'day' ? 'week' : 'year'} in ${LANG(l)}`, parts: set.map((n, i) => ({ n, en: EN[i] })), explain: `${EN[k]}. The full ${kind === 'day' ? 'week' : 'year'} in ${LANG(l)} is listed above.`, sources: [CLDR, DFNS] });
}
const SCRIPT = { Arabic: 'Arabic', Armenian: 'Armenian', Bengali: 'Bengali', Cyrillic: 'Cyrillic', Devanagari: 'Devanagari', Ethiopic: 'Ethiopic', Georgian: 'Georgian', Greek: 'Greek', Gujarati: 'Gujarati', Gurmukhi: 'Gurmukhi', Han: 'Chinese characters', Hangul: 'Hangul', Hebrew: 'Hebrew', Khmer: 'Khmer', Lao: 'Lao', Myanmar: 'Burmese', Sinhala: 'Sinhala', Tamil: 'Tamil', Telugu: 'Telugu', Thaana: 'Thaana', Thai: 'Thai', Tibetan: 'Tibetan', Kannada: 'Kannada', Malayalam: 'Malayalam' };
function scriptRound(id, i) {
  const o = WORDS.own[i]; if (!o || !SCRIPT[o[2]]) return null; const [country, text, sc, language] = o;
  return base(id, 'lang', { title: `A script: ${country}`, tag: 'Scripts', showsNot: 'the script is the answer, and the language would point to it', ev: [{ n: text, en: 'A country’s name' }], prompt: 'Which script is this written in?', ...four(id, SCRIPT[sc], Object.values(SCRIPT)),
    explain: `${SCRIPT[sc]}. Every letter in it belongs to that script in the Unicode standard. It is the name of ${country} in ${language}.`, sources: [MLE, CLDR, { t: 'Unicode script properties', u: 'https://www.unicode.org/reports/tr24/' }] });
}

/* ================================================================ Time Detective
   One row per event: what happened, the year, and the page the year was read on. */
const SRC_H = { ma: WP('Timeline of the Middle Ages', 'Timeline_of_the_Middle_Ages'), c16: WP('16th century', '16th_century'), c17: WP('17th century', '17th_century'), c18: WP('18th century', '18th_century'), c19: WP('19th century', '19th_century'), t20: WP('Timeline of the 20th century', 'Timeline_of_the_20th_century'),
  sr: WP('Space Race', 'Space_Race'), ds: WP('Diamond Sutra', 'Diamond_Sutra'), gb: WP('Gutenberg Bible', 'Gutenberg_Bible'), ad: WP('Age of Discovery', 'Age_of_Discovery'), tc: WP('Transatlantic telegraph cable', 'Transatlantic_telegraph_cable'), sp: WP('Smallpox', 'Smallpox'), bw: WP('Berlin Wall', 'Berlin_Wall') };
export const EVENTS = [
  ['the last Western Roman emperor is deposed', 476, 'ma'], ['Muhammad’s migration from Mecca to Medina', 622, 'ma'], ['the Battle of Tours', 732, 'ma'], ['Charlemagne is crowned emperor', 800, 'ma'], ['the Diamond Sutra is printed', 868, 'ds'],
  ['the Battle of Hastings', 1066, 'ma'], ['the First Crusade takes Jerusalem', 1099, 'ma'], ['Genghis Khan becomes ruler of the Mongols', 1206, 'ma'], ['Magna Carta is sealed', 1215, 'ma'], ['the Hundred Years’ War begins', 1337, 'ma'],
  ['the Black Death sweeps Europe', 1347, 'ma'], ['Constantinople falls to the Ottomans', 1453, 'ma'], ['the Gutenberg Bible is printed', 1455, 'gb'], ['Columbus reaches the Americas', 1492, 'ma'], ['Vasco da Gama reaches India by sea', 1498, 'ad'],
  ['Michelangelo finishes the Sistine Chapel ceiling', 1512, 'c16'], ['Luther posts his Ninety-five Theses', 1517, 'c16'], ['the Spanish conquest of the Aztec Empire is complete', 1521, 'c16'], ['the first voyage around the world is completed', 1522, 'c16'], ['the Mughal Empire is founded', 1526, 'c16'],
  ['Copernicus publishes his Sun-centered theory', 1543, 'c16'], ['the Gregorian calendar is introduced', 1582, 'c16'], ['England repels the Spanish Armada', 1588, 'c16'],
  ['the Dutch East India Company is founded', 1602, 'c17'], ['the Tokugawa shogunate begins in Japan', 1603, 'c17'], ['Jamestown is founded', 1607, 'c17'], ['Galileo observes the moons of Jupiter', 1610, 'c17'], ['the Mayflower sails', 1620, 'c17'],
  ['the Peace of Westphalia ends the Thirty Years’ War', 1648, 'c17'], ['Charles I of England is executed', 1649, 'c17'], ['the Great Fire of London', 1666, 'c17'], ['Newton publishes the Principia', 1687, 'c17'],
  ['the Act of Union merges the English and Scottish parliaments', 1707, 'c18'], ['the Great Lisbon earthquake', 1755, 'c18'], ['the United States Declaration of Independence', 1776, 'c18'], ['the French Revolution begins', 1789, 'c18'], ['Jenner gives the first smallpox vaccination', 1796, 'c18'],
  ['the Louisiana Purchase', 1803, 'c19'], ['Haiti wins independence from France', 1804, 'c19'], ['the Communist Manifesto is published', 1848, 'c19'], ['the first transatlantic telegraph cable is laid', 1858, 'tc'], ['Darwin publishes On the Origin of Species', 1859, 'c19'],
  ['the Emancipation Proclamation', 1863, 'c19'], ['the first railroad across the United States is completed', 1869, 'c19'], ['the first telephone call', 1876, 'c19'], ['Röntgen identifies X-rays', 1895, 'c19'], ['the Olympic Games are revived in Athens', 1896, 'c19'],
  ['the Wright brothers’ first powered flight', 1903, 't20'], ['the Titanic sinks', 1912, 't20'], ['the Panama Canal opens', 1914, 't20'], ['the First World War begins', 1914, 't20'], ['the Russian Revolution', 1917, 't20'], ['the armistice ends the First World War', 1918, 't20'],
  ['Fleming discovers penicillin', 1928, 't20'], ['the Wall Street Crash', 1929, 't20'], ['the Second World War begins in Europe', 1939, 't20'], ['the Second World War ends', 1945, 't20'], ['the United Nations is founded', 1945, 't20'], ['India becomes independent', 1947, 't20'],
  ['Sputnik 1 is launched', 1957, 'sr'], ['Yuri Gagarin becomes the first person in space', 1961, 'sr'], ['the first spacewalk', 1965, 'sr'], ['the Apollo 11 Moon landing', 1969, 'sr'], ['smallpox is declared eradicated', 1980, 'sp'], ['the Berlin Wall opens', 1989, 'bw'],
  ['the Soviet Union is dissolved', 1991, 't20'], ['Nelson Mandela is elected president of South Africa', 1994, 't20'], ['Dolly the cloned sheep is born', 1996, 't20'], ['Hong Kong is transferred to China', 1997, 't20'], ['the euro is introduced', 1999, 't20'],
];
const EV = EVENTS, evSrc = (...ix) => [...new Set(ix.map(i => EV[i][2]))].map(k => SRC_H[k]);
export const HGAP = 15; // two events are compared only when at least this many years lie between them
export const firstOK = (i, j) => Math.abs(EV[i][1] - EV[j][1]) >= HGAP;
function firstRound(id, i, j) {
  const A = EV[i], B = EV[j], aFirst = A[1] < B[1], W = aFirst ? A : B, L = aFirst ? B : A;
  return base(id, 'hist', { title: 'Which came first', tag: 'Which came first', prompt: 'Which came first?', ...two(cap1(A[0]), cap1(B[0]), aFirst),
    hints: [`The later one was in ${L[1]}.`], partsTitle: 'The years', parts: [{ n: String(A[1]), en: cap1(A[0]) }, { n: String(B[1]), en: cap1(B[0]) }],
    explain: `First: ${W[0]} (${W[1]}). Then, ${plural(L[1] - W[1], 'year')} later: ${L[0]} (${L[1]}).`, sources: evSrc(i, j) });
}
function era4Round(id, ix) {
  const late = ix.reduce((s, v) => s + v, 0) % 2 === 1, sorted = ix.slice().sort((a, b) => late ? EV[b][1] - EV[a][1] : EV[a][1] - EV[b][1]); if (Math.abs(EV[sorted[0]][1] - EV[sorted[1]][1]) < HGAP) return null;
  const opts = shuffle(ix, seeded(id)), w = sorted[0];
  return base(id, 'hist', { title: late ? 'The latest of four' : 'The earliest of four', tag: 'Timeline', prompt: `Which of these four came ${late ? 'last' : 'first'}?`, choices: opts.map(k => ({ t: cap1(EV[k][0]) })), correct: opts.indexOf(w),
    hints: [`The answer was in the ${ord(Math.floor((EV[w][1] - 1) / 100) + 1)} century.`],
    partsTitle: 'In order', parts: ix.slice().sort((a, b) => EV[a][1] - EV[b][1]).map(k => ({ n: String(EV[k][1]), en: cap1(EV[k][0]) })), explain: `${cap1(EV[w][0])}, in ${EV[w][1]}.`, sources: evSrc(...ix) });
}
export const gapOK = (i, j) => Math.abs(EV[i][1] - EV[j][1]) >= 40;
function gapRound(id, i, j) {
  const [A, B] = EV[i][1] <= EV[j][1] ? [EV[i], EV[j]] : [EV[j], EV[i]], gap = B[1] - A[1];
  return est(id, 'hist', { title: 'Years apart', given: [['Earlier', cap1(A[0])], ['Later', cap1(B[0])]], prompt: 'About how many years passed between these two events?', unit: 'years', answer: () => gap,
    input: { type: 'number', unit: 'years', units: ['years'] }, tol: { rel: [0.1, 0.8] }, mental: `${cap1(A[0])} (${A[1]}) to ${B[0]} (${B[1]}): ${B[1]} − ${A[1]} = ${plural(gap, 'year')}.`, sources: evSrc(i, j).filter(Boolean) });
}
function yearRound(id, i) {
  const E = EV[i], y = E[1], tol = y < 1500 ? [10, 150] : y < 1900 ? [5, 80] : [2, 30];
  return est(id, 'hist', { title: 'Name the year', year: true, given: [['Event', cap1(E[0])]], prompt: 'In what year did this happen?', unit: '', answer: () => y, input: { type: 'number', unit: '', units: [] }, tol: { abs: tol },
    mental: `${cap1(E[0])}: ${y}.`, sources: evSrc(i) });
}

/* ================================================================ Night Sky and Restless Earth */
const CITIES = window.OXBOW_CITIES || [], RAD = Math.PI / 180;
export const TILT = 23.44; // Earth's axial tilt in degrees, as read on the cited page
const SRC_S = { tilt: WP('Axial tilt', 'Axial_tilt'), zen: WP('Solar zenith angle', 'Solar_zenith_angle'), rise: WP('Sunrise equation', 'Sunrise_equation'), nasa: { t: 'NASA Planetary Fact Sheet', u: 'https://nssdc.gsfc.nasa.gov/planetary/factsheet/' },
  mohs: WP('Mohs scale', 'Mohs_scale'), mw: WP('Moment magnitude scale', 'Moment_magnitude_scale'), ml: WP('Richter scale', 'Richter_scale'), ne: { t: 'City positions: Natural Earth populated places, public domain', u: 'https://www.naturalearthdata.com/' }, light: WP('Speed of light', 'Speed_of_light') };
const SEASON = [['June solstice', TILT], ['December solstice', -TILT], ['March or September equinox', 0]];
const latT = v => `${Math.abs(v).toFixed(1)}°${v >= 0 ? 'N' : 'S'}`, lonT = v => `${Math.abs(v).toFixed(1)}°${v >= 0 ? 'E' : 'W'}`, place = c => `${c[0]}, ${String(c[1]).replace(/^the /, '')}`;
export const noonAlt = (lat, decl) => 90 - Math.abs(lat - decl);
export const dayHours = (lat, decl) => { const x = -Math.tan(lat * RAD) * Math.tan(decl * RAD); return x <= -1 ? 24 : x >= 1 ? 0 : 2 * Math.acos(x) / RAD / 15; };
const SUN_NOTE = 'The Sun’s center at local solar noon, with no bending of light by the air. Earth’s tilt is taken as 23.44°.';
function sunRound(id, ci, s) {
  const c = CITIES[ci], S = SEASON[s]; if (!c || !S) return null; const alt = noonAlt(c[3], S[1]); if (alt < 1) return null; const off = Math.abs(c[3] - S[1]);
  return est(id, 'earth', { title: `Noon over ${c[0]}`, given: [['City', place(c)], ['Its latitude', latT(c[3])], ['Date', S[0]], ['Sun straight overhead at', S[1] ? latT(S[1]) : 'the equator']],
    prompt: 'How high above the horizon is the Sun at noon?', unit: '°', answer: () => alt, input: { type: 'slider', min: 0, max: 90, step: 1 }, tol: { abs: [3, 30] }, digits: 1,
    mental: `${c[0]} is ${off.toFixed(1)}° of latitude from the place where the Sun is overhead, so the noon Sun stands ${off.toFixed(1)}° short of straight up: 90 − ${off.toFixed(1)} = ${alt.toFixed(1)}°.`, assumptions: SUN_NOTE, sources: [SRC_S.zen, SRC_S.tilt, SRC_S.ne] });
}
function sun4Round(id, s, ix) {
  const S = SEASON[s]; if (!S || ix.some(i => !CITIES[i])) return null; const alt = i => noonAlt(CITIES[i][3], S[1]), sorted = ix.slice().sort((a, b) => alt(b) - alt(a)); if (alt(sorted[0]) - alt(sorted[1]) < 4 || alt(sorted[3]) < 1) return null;
  const opts = shuffle(ix, seeded(id)), w = sorted[0];
  return base(id, 'earth', { title: 'The highest noon Sun', tag: S[0], prompt: `At the ${S[0]}, over which of these cities does the noon Sun stand highest?`, choices: opts.map(i => ({ t: place(CITIES[i]) })), correct: opts.indexOf(w),
    hints: [`On that date the Sun is straight overhead at ${S[1] ? latT(S[1]) : 'the equator'}.`], partsTitle: 'Noon Sun height', parts: sorted.map(i => ({ n: `${alt(i).toFixed(0)}°`, en: `${CITIES[i][0]}, at ${latT(CITIES[i][3])}` })),
    explain: `${CITIES[w][0]}. The noon Sun is highest for the city nearest in latitude to the place where the Sun is overhead that day, ${S[1] ? latT(S[1]) : 'the equator'}.`, assumptions: SUN_NOTE, sources: [SRC_S.zen, SRC_S.tilt, SRC_S.ne] });
}
function daylRound(id, ci, s) {
  const c = CITIES[ci], S = SEASON[s]; if (!c || s > 1 || Math.abs(c[3]) > 60 || Math.abs(c[3]) < 5) return null; const h = dayHours(c[3], S[1]), summer = (c[3] > 0) === (S[1] > 0);
  return est(id, 'earth', { title: `Daylight in ${c[0]}`, given: [['City', place(c)], ['Its latitude', latT(c[3])], ['Date', S[0]]], prompt: 'About how many hours pass between sunrise and sunset?', unit: 'hours', answer: () => h,
    input: { type: 'slider', min: 0, max: 24, step: 0.5 }, tol: { abs: [0.6, 5] }, digits: 1,
    mental: `At the equator the day stays near 12 hours all year. Away from it the swing grows with latitude: at ${latT(c[3])} this is the ${summer ? 'longest' : 'shortest'} day of the year, about ${h.toFixed(1)} hours.`,
    assumptions: 'Sunrise and sunset are taken as the Sun’s center crossing a flat horizon, with no bending of light by the air. Printed sunrise tables add a few minutes at each end.', sources: [SRC_S.rise, SRC_S.tilt, SRC_S.ne] });
}
export const lonGap = (a, b) => { const d = Math.abs(a - b) % 360; return d > 180 ? 360 - d : d; };
export const solarOK = (a, b) => lonGap(a[2], b[2]) >= 30;
function solarRound(id, i, j) {
  const A = CITIES[i], B = CITIES[j], d = lonGap(A[2], B[2]), h = d / 15;
  return est(id, 'earth', { title: `${A[0]} and ${B[0]} by the Sun`, given: [[A[0], `longitude ${lonT(A[2])}`], [B[0], `longitude ${lonT(B[2])}`]], prompt: 'By the Sun, not by the clock: how many hours apart do the two cities reach noon?', unit: 'hours', answer: () => h,
    input: { type: 'slider', min: 0, max: 12, step: 0.5 }, tol: { abs: [0.5, 4] }, digits: 1, mental: `The Earth turns 15° every hour. The cities are ${d.toFixed(1)}° of longitude apart the short way round: ${d.toFixed(1)} ÷ 15 = ${h.toFixed(1)} hours.`,
    assumptions: 'Solar noon, when the Sun is highest. Clock time differs because time zones are drawn along borders.', sources: [SRC_S.rise, SRC_S.ne] });
}
// NASA Planetary Fact Sheet: mass (10^24 kg), diameter (km), density (kg/m³), gravity (m/s²), length of day (hours), distance from the Sun (million km), year (days), mean temperature (°C)
export const PLANETS = [['Mercury', 0.330, 4879, 5429, 3.7, 4222.6, 57.9, 88.0, 167], ['Venus', 4.87, 12104, 5243, 8.9, 2802.0, 108.2, 224.7, 464], ['Earth', 5.97, 12756, 5514, 9.8, 24.0, 149.6, 365.2, 15], ['Mars', 0.642, 6792, 3934, 3.7, 24.7, 228.0, 687.0, -65],
  ['Jupiter', 1898, 142984, 1326, 23.1, 9.9, 778.5, 4331, -110], ['Saturn', 568, 120536, 687, 9.0, 10.7, 1432.0, 10747, -140], ['Uranus', 86.8, 51118, 1270, 8.7, 17.2, 2867.0, 30589, -195], ['Neptune', 102, 49528, 1638, 11.0, 16.1, 4515.0, 59800, -200]];
export const PROPS = [{ k: 1, q: 'more mass', hi: 'the most mass', lo: 'the least mass', u: v => `${num(v)} × 10²⁴ kg`, name: 'Mass' }, { k: 2, q: 'the larger diameter', hi: 'the largest diameter', lo: 'the smallest diameter', u: v => `${fmt(v)} km`, name: 'Diameter' },
  { k: 3, q: 'the higher average density', hi: 'the highest average density', lo: 'the lowest average density', u: v => `${fmt(v)} kg/m³`, name: 'Density' }, { k: 4, q: 'the stronger gravity at its surface or cloud tops', hi: 'the strongest gravity at its surface or cloud tops', lo: 'the weakest gravity at its surface or cloud tops', u: v => `${num(v)} m/s²`, name: 'Gravity' },
  { k: 5, q: 'the longer day, sunrise to sunrise', hi: 'the longest day, sunrise to sunrise', lo: 'the shortest day, sunrise to sunrise', u: v => `${num(v)} hours`, name: 'Length of day' }, { k: 6, q: 'the orbit farther from the Sun', hi: 'the orbit farthest from the Sun', lo: 'the orbit nearest the Sun', u: v => `${num(v)} million km`, name: 'Distance from the Sun' },
  { k: 8, q: 'the higher average temperature', hi: 'the highest average temperature', lo: 'the lowest average temperature', u: v => `${num(v).replace('-', '−')} °C`, name: 'Average temperature', diff: 20 }];
export const plOK = (p, a, b) => { const P = PROPS[p], x = PLANETS[a][P.k], y = PLANETS[b][P.k]; return P.diff ? Math.abs(x - y) >= P.diff : Math.max(x, y) / Math.min(x, y) >= 1.15; };
function plRound(id, p, i, j) {
  const P = PROPS[p], A = PLANETS[i], B = PLANETS[j], aWins = A[P.k] > B[P.k], W = aWins ? A : B, L = aWins ? B : A;
  return base(id, 'sky', { title: `${A[0]} or ${B[0]}`, tag: P.name, prompt: `Which planet has ${P.q}: ${A[0]} or ${B[0]}?`, ...two(A[0], B[0], aWins), hints: [`For ${L[0]} the figure is ${P.u(L[P.k])}.`],
    partsTitle: P.name, parts: [{ n: P.u(A[P.k]), en: A[0] }, { n: P.u(B[P.k]), en: B[0] }], explain: `${W[0]}: ${P.u(W[P.k])} against ${P.u(L[P.k])} for ${L[0]}.`, sources: [SRC_S.nasa] });
}
function pl4Round(id, p, ix) {
  const P = PROPS[p]; if (!P) return null; const low = (p + ix.reduce((s, v) => s + v, 0)) % 2 === 1, sorted = ix.slice().sort((a, b) => low ? PLANETS[a][P.k] - PLANETS[b][P.k] : PLANETS[b][P.k] - PLANETS[a][P.k]); if (!plOK(p, sorted[0], sorted[1])) return null;
  const opts = shuffle(ix, seeded(id)), w = sorted[0];
  return base(id, 'sky', { title: `Four planets: ${P.name.toLowerCase()}`, tag: P.name, prompt: `Which of these four planets has ${low ? P.lo : P.hi}?`, choices: opts.map(i => ({ t: PLANETS[i][0] })), correct: opts.indexOf(w),
    partsTitle: P.name, parts: sorted.map(i => ({ n: P.u(PLANETS[i][P.k]), en: PLANETS[i][0] })), explain: `${PLANETS[w][0]}, at ${P.u(PLANETS[w][P.k])}.`, sources: [SRC_S.nasa] });
}
/* Put four in order: three families on tables the other families already draw on, so they add a new way to play and no new facts. */
const ordered = (id, mode, o) => ({ id, mode, engine: 'order', quick: true, ...o });
function ord4Round(id, ix) { // four events, earliest first; neighbors in time are at least HGAP years apart
  const s = ix.slice().sort((a, b) => EV[a][1] - EV[b][1]); for (let k = 1; k < s.length; k++) if (EV[s[k]][1] - EV[s[k - 1]][1] < HGAP) return null;
  return ordered(id, 'hist', { title: 'Four in order', tag: 'Timeline', prompt: 'Put these four in order, earliest first.', ends: ['Earliest', 'Latest'], items: s.map(k => ({ t: cap1(EV[k][0]), v: String(EV[k][1]) })),
    hints: [`They run from ${EV[s[0]][1]} to ${EV[s[3]][1]}.`, `The earliest: ${EV[s[0]][0]}.`], explain: `In order: ${s.map(k => `${EV[k][0]} (${EV[k][1]})`).join('; ')}.`, sources: evSrc(...ix) });
}
function ploRound(id, p, ix) { // four planets by one measure, smallest figure first; neighbors differ by the same margin the two-planet rounds ask for
  const P = PROPS[p]; if (!P) return null; const s = ix.slice().sort((a, b) => PLANETS[a][P.k] - PLANETS[b][P.k]); for (let k = 1; k < s.length; k++) if (!plOK(p, s[k - 1], s[k])) return null;
  return ordered(id, 'sky', { title: `Four planets in order: ${P.name.toLowerCase()}`, tag: P.name, prompt: `Put these four planets in order, starting with ${P.lo}.`, ends: [cap1(P.lo), cap1(P.hi)], items: s.map(i => ({ t: PLANETS[i][0], v: P.u(PLANETS[i][P.k]) })),
    hints: [`For ${PLANETS[s[1]][0]} the figure is ${P.u(PLANETS[s[1]][P.k])}.`, `${PLANETS[s[0]][0]} comes first.`], explain: `In order: ${s.map(i => `${PLANETS[i][0]} (${P.u(PLANETS[i][P.k])})`).join(', ')}.`, sources: [SRC_S.nasa] });
}
function mohsoRound(id, ix) { // four minerals, softest first
  const s = ix.slice().sort((a, b) => a - b);
  return ordered(id, 'earth', { title: 'Four minerals, softest first', tag: 'Mohs hardness', prompt: 'Put these four minerals in order, softest first. A harder mineral scratches a softer one.', ends: ['Softest', 'Hardest'], items: s.map(i => ({ t: MOHS[i], v: `${i + 1} on the Mohs scale` })),
    hints: [`${MOHS[s[2]]} is number ${s[2] + 1} on the ten-step Mohs scale.`, `${MOHS[s[0]]} is the softest of the four.`], explain: `On the ten-step Mohs scale: ${s.map(i => `${MOHS[i].toLowerCase()} ${i + 1}`).join(', ')}.`, sources: [SRC_S.mohs] });
}
/* Sort into two groups, and match pairs: more ways to play on tables the other families already use. No new facts. */
const sorting = (id, mode, o) => ({ id, mode, engine: 'sort', quick: true, ...o }), matching = (id, mode, o) => ({ id, mode, engine: 'match', quick: true, ...o });
const quints = n => { const out = []; for (let a = 0; a < n; a++) for (let b = a + 1; b < n; b++) for (let c = b + 1; c < n; c++) for (let d = c + 1; d < n; d++) for (let e = d + 1; e < n; e++) out.push([a, b, c, d, e]); return out; };
const twoSided = items => { const k = items.filter(x => x.b === 0).length; return k >= 1 && k <= items.length - 1; };
function plsRound(id, p, ix) { // five planets against the Earth on one measure; each differs from the Earth by the margin the two-planet rounds ask for
  const P = PROPS[p]; if (!P || ix.includes(2) || ix.some(i => !plOK(p, i, 2))) return null; const E = PLANETS[2][P.k], items = ix.map(i => ({ t: PLANETS[i][0], b: PLANETS[i][P.k] < E ? 0 : 1, v: P.u(PLANETS[i][P.k]) })); if (!twoSided(items)) return null;
  const more = items.filter(x => x.b === 1).length, mid = items[2];
  return sorting(id, 'sky', { title: `Five planets against the Earth: ${P.name.toLowerCase()}`, tag: P.name, prompt: `${P.name}: is each planet’s figure less or more than the Earth’s? The Earth’s is ${P.u(E)}.`, bins: ['Less than the Earth', 'More than the Earth'], short: ['Less', 'More'], items,
    hints: [`${more} of the five ${more === 1 ? 'has' : 'have'} more than the Earth.`, `For ${mid.t} the figure is ${mid.v}.`], explain: `The Earth: ${P.u(E)}. ${items.map(x => `${x.t} ${x.v}`).join(', ')}.`, sources: [SRC_S.nasa] });
}
function mohssRound(id, ref, ix) { // five minerals against a sixth: softer or harder
  if (!(ref >= 2 && ref <= 7) || ix.includes(ref)) return null; const items = ix.map(i => ({ t: MOHS[i], b: i < ref ? 0 : 1, v: `${i + 1} on the Mohs scale` })); if (!twoSided(items)) return null;
  const name = MOHS[ref].toLowerCase(), soft = Math.min(...ix);
  return sorting(id, 'earth', { title: `Softer or harder than ${name}`, tag: 'Mohs hardness', prompt: `Would ${name} scratch it? Sort these five minerals into softer and harder than ${name}.`, bins: [`Softer than ${name}`, `Harder than ${name}`], short: ['Softer', 'Harder'], items,
    hints: [`${MOHS[ref]} is number ${ref + 1} on the ten-step Mohs scale.`, `${MOHS[soft]} is the softest of the five.`], explain: `${MOHS[ref]} is ${ref + 1} on the Mohs scale. ${items.map(x => `${x.t} is ${x.v.split(' ')[0]}`).join(', ')}.`, sources: [SRC_S.mohs] });
}
export const PIVOTS = [1000, 1300, 1500, 1700, 1800, 1900];
function evsRound(id, pivot, ix) { // five events, before or after a round year; none within HGAP years of it
  if (!PIVOTS.includes(pivot) || ix.some(i => Math.abs(EV[i][1] - pivot) < HGAP)) return null; const items = ix.map(i => ({ t: cap1(EV[i][0]), b: EV[i][1] < pivot ? 0 : 1, v: String(EV[i][1]) })); if (!twoSided(items)) return null;
  const before = items.filter(x => x.b === 0).length, one = items[1];
  return sorting(id, 'hist', { title: `Before or after ${pivot}`, tag: 'Timeline', prompt: `Before or after the year ${pivot}? Sort these five.`, bins: [`Before ${pivot}`, `After ${pivot}`], short: ['Before', 'After'], items,
    hints: [`${before} of the five came before ${pivot}.`, `${one.t}: ${one.v}.`], explain: items.slice().sort((a, b) => a.v - b.v).map(x => `${x.t} (${x.v})`).join('; ') + '.', sources: evSrc(...ix) });
}
function evmRound(id, ix) { // four events and their four years
  const ys = ix.map(i => EV[i][1]); if (new Set(ys).size !== 4) return null; const s = ix.slice().sort((a, b) => EV[a][1] - EV[b][1]); for (let k = 1; k < 4; k++) if (EV[s[k]][1] - EV[s[k - 1]][1] < HGAP) return null;
  const pairs = ix.map(i => [cap1(EV[i][0]), String(EV[i][1])]);
  return matching(id, 'hist', { title: 'Four events, four years', tag: 'Timeline', prompt: 'Match each event to its year.', pairs, hints: [`${pairs[0][0]}: ${pairs[0][1]}.`, `${pairs[1][0]}: ${pairs[1][1]}.`], explain: s.map(i => `${EV[i][1]}: ${EV[i][0]}`).join('; ') + '.', sources: evSrc(...ix) });
}
// country names in another language that do not simply look like the English one
const EXM = Object.fromEntries(EXL.filter(l => l !== 'ru').map(l => [l, EXIDX[l].filter(i => flat(EXO[i][1][l]).slice(0, 3) !== flat(EXO[i][0]).slice(0, 3))]));
function exomRound(id, l, ix) {
  const pool = EXM[l]; if (!pool || ix.some(i => !pool.includes(i))) return null; const pairs = ix.map(i => [EXO[i][1][l], EXO[i][0]]); if (new Set(pairs.map(p => flat(p[0]))).size !== 4) return null;
  return matching(id, 'lang', { title: `Four countries in ${LANG(l)}`, tag: 'Country names', shows: `Language: ${LANG(l)}`, prompt: `Match each ${LANG(l)} name to its country.`, pairs, hints: [`“${pairs[0][0]}” is ${pairs[0][1]}.`, `“${pairs[1][0]}” is ${pairs[1][1]}.`], explain: `In ${LANG(l)}: ${pairs.map(p => `${p[0]} is ${p[1]}`).join('; ')}.`, sources: [MLE, CLDR] });
}
/* Built World: dated works, each from the page of its own name, read on December 8, 2026. The same four ways to play as the history table. */
export const WORKS = [['the Great Pyramid of Giza is built', -2600, 'Great_Pyramid_of_Giza'], ['the Pantheon in Rome is completed', 126, 'Pantheon,_Rome'], ['Hagia Sophia is completed', 537, 'Hagia_Sophia'], ['the dome of Florence Cathedral is finished', 1436, 'Florence_Cathedral'],
  ['the Globe Theatre is built', 1599, 'Globe_Theatre'], ['the Taj Mahal is completed', 1648, 'Taj_Mahal'], ['the Suez Canal opens', 1869, 'Suez_Canal'], ['the Eiffel Tower goes up', 1889, 'Eiffel_Tower'], ['the Wright Flyer first flies', 1903, 'Wright_Flyer'],
  ['the Panama Canal opens', 1914, 'Panama_Canal'], ['the Golden Gate Bridge opens', 1937, 'Golden_Gate_Bridge'], ['the first working transistor is made', 1947, 'Transistor'], ['Concorde enters service', 1976, 'Concorde'], ['the World Wide Web is proposed', 1989, 'World_Wide_Web'],
  ['the Channel Tunnel opens', 1994, 'Channel_Tunnel'], ['the Burj Khalifa opens', 2010, 'Burj_Khalifa']];
export const WGAP = 10;
const wy = y => y < 0 ? `around ${-y} BC` : y < 1000 ? `AD ${y}` : String(y), wSrc = (...ix) => ix.map(i => WP(WORKS[i][2].replace(/_/g, ' ').replace(',', ''), WORKS[i][2]));
function bwfRound(id, i, j) {
  const A = WORKS[i], B = WORKS[j]; if (Math.abs(A[1] - B[1]) < WGAP) return null; const aFirst = A[1] < B[1], W = aFirst ? A : B, L = aFirst ? B : A;
  return base(id, 'built', { title: 'Which came first', tag: 'Which came first', prompt: 'Which came first?', ...two(cap1(A[0]), cap1(B[0]), aFirst), hints: [`The later one: ${wy(L[1])}.`], partsTitle: 'The years', parts: [{ n: wy(A[1]), en: cap1(A[0]) }, { n: wy(B[1]), en: cap1(B[0]) }], explain: `First: ${W[0]} (${wy(W[1])}). Later: ${L[0]} (${wy(L[1])}).`, sources: wSrc(i, j) });
}
const wSpaced = ix => { const s = ix.slice().sort((a, b) => WORKS[a][1] - WORKS[b][1]); for (let k = 1; k < s.length; k++) if (WORKS[s[k]][1] - WORKS[s[k - 1]][1] < WGAP) return null; return s; };
function bwoRound(id, ix) {
  const s = wSpaced(ix); if (!s) return null;
  return ordered(id, 'built', { title: 'Four works in order', tag: 'Timeline', prompt: 'Put these four in order, earliest first.', ends: ['Earliest', 'Latest'], items: s.map(k => ({ t: cap1(WORKS[k][0]), v: wy(WORKS[k][1]) })),
    hints: [`They run from ${wy(WORKS[s[0]][1])} to ${wy(WORKS[s[3]][1])}.`, `The earliest: ${WORKS[s[0]][0]}.`], explain: `In order: ${s.map(k => `${WORKS[k][0]} (${wy(WORKS[k][1])})`).join('; ')}.`, sources: wSrc(...ix) });
}
function bwmRound(id, ix) {
  const s = wSpaced(ix); if (!s) return null; const pairs = ix.map(i => [cap1(WORKS[i][0]), wy(WORKS[i][1])]);
  return matching(id, 'built', { title: 'Four works, four dates', tag: 'Timeline', prompt: 'Match each to its date.', pairs, hints: [`${pairs[0][0]}: ${pairs[0][1]}.`, `${pairs[1][0]}: ${pairs[1][1]}.`], explain: s.map(i => `${wy(WORKS[i][1])}: ${WORKS[i][0]}`).join('; ') + '.', sources: wSrc(...ix) });
}
/* ---- computed questions for Matter of Fact, Big Ideas and Wide World (December 9, 2026). Each table was read on the Wikipedia page
   its source names, on December 8 or 9, 2026; the questions only rearrange those rows, or do arithmetic on the numbers shown. */
const spotting = (id, mode, o) => ({ id, mode, engine: 'spot', quick: true, ...o });
const SRC_EL = WP('List of chemical elements', 'List_of_chemical_elements'), SRC_SYM = WP('Chemical symbol', 'Chemical_symbol');
// name, symbol, atomic number and, where the symbol does not come from the English name, the name it does come from
export const ELEMENTS = [['Hydrogen', 'H', 1], ['Helium', 'He', 2], ['Lithium', 'Li', 3], ['Beryllium', 'Be', 4], ['Boron', 'B', 5], ['Carbon', 'C', 6], ['Nitrogen', 'N', 7], ['Oxygen', 'O', 8], ['Fluorine', 'F', 9], ['Neon', 'Ne', 10], ['Sodium', 'Na', 11, 'natrium'],
  ['Magnesium', 'Mg', 12], ['Aluminum', 'Al', 13], ['Silicon', 'Si', 14], ['Phosphorus', 'P', 15], ['Sulfur', 'S', 16], ['Chlorine', 'Cl', 17], ['Argon', 'Ar', 18], ['Potassium', 'K', 19, 'kalium'], ['Calcium', 'Ca', 20], ['Titanium', 'Ti', 22], ['Chromium', 'Cr', 24],
  ['Iron', 'Fe', 26, 'ferrum'], ['Nickel', 'Ni', 28], ['Copper', 'Cu', 29, 'cuprum'], ['Zinc', 'Zn', 30], ['Silver', 'Ag', 47, 'argentum'], ['Tin', 'Sn', 50, 'stannum'], ['Iodine', 'I', 53], ['Tungsten', 'W', 74, 'wolfram'], ['Platinum', 'Pt', 78], ['Gold', 'Au', 79, 'aurum'],
  ['Mercury', 'Hg', 80, 'hydrargyrum'], ['Lead', 'Pb', 82, 'plumbum'], ['Radon', 'Rn', 86], ['Uranium', 'U', 92]];
export const EL_COMMON = ['Hydrogen', 'Helium', 'Carbon', 'Nitrogen', 'Oxygen', 'Neon', 'Sodium', 'Magnesium', 'Aluminum', 'Silicon', 'Sulfur', 'Chlorine', 'Potassium', 'Calcium', 'Iron', 'Copper', 'Silver', 'Gold', 'Mercury', 'Lead', 'Uranium'].map(n => ELEMENTS.findIndex(e => e[0] === n));
function elcRound(id, i, k) { // which element has this symbol
  const E = ELEMENTS[i]; if (!E || !(k >= 0 && k < 5)) return null;
  return base(id, 'matter', { title: 'Symbol to element', tag: 'Elements', prompt: `Which element has the symbol ${E[1]}?`, ...four(id, E[0], ELEMENTS.filter((x, j) => j !== i).map(x => x[0])),
    hints: [E[3] ? `The symbol comes from ${E[3]}, an older name for the element.` : 'The letters of the symbol are in the element’s English name, in order.'], partsTitle: E[0], parts: [{ n: 'Symbol', en: E[1] }, { n: 'Atomic number', en: String(E[2]) }],
    explain: `${E[0]}: symbol ${E[1]}${E[3] ? `, from ${E[3]}` : ''}, atomic number ${E[2]}.`, sources: [SRC_EL, ...(E[3] ? [SRC_SYM] : [])] });
}
function eloRound(id, ix) {
  const s = ix.slice().sort((a, b) => ELEMENTS[a][2] - ELEMENTS[b][2]), E = k => ELEMENTS[s[k]];
  return ordered(id, 'matter', { title: 'Four elements in order', tag: 'Atomic numbers', prompt: 'Put these four elements in order of atomic number, lowest first.', ends: ['Lowest number', 'Highest number'], items: s.map(k => ({ t: ELEMENTS[k][0], v: String(ELEMENTS[k][2]) })),
    hints: [`The lowest of the four is ${E(0)[0].toLowerCase()}.`, `The highest is ${E(3)[0].toLowerCase()}, number ${E(3)[2]}.`], explain: `In order: ${s.map(k => `${ELEMENTS[k][0].toLowerCase()} (${ELEMENTS[k][2]})`).join(', ')}.`, sources: [SRC_EL] });
}
function elmRound(id, ix) {
  const pairs = ix.map(i => [ELEMENTS[i][0], ELEMENTS[i][1]]);
  return matching(id, 'matter', { title: 'Four elements, four symbols', tag: 'Elements', prompt: 'Match each element to its symbol.', pairs, hints: [`${pairs[0][0]} is ${pairs[0][1]}.`, `${pairs[1][0]} is ${pairs[1][1]}.`], explain: pairs.map(p => `${p[0]} is ${p[1]}`).join('; ') + '.', sources: [SRC_EL] });
}
function elxRound(id, ix) { // five symbols: from the English name, or from another one
  const items = ix.map(i => ({ t: `${ELEMENTS[i][0]} (${ELEMENTS[i][1]})`, b: ELEMENTS[i][3] ? 1 : 0, v: ELEMENTS[i][3] ? `from ${ELEMENTS[i][3]}` : 'from the English name' })); if (!twoSided(items)) return null;
  const odd = ix.filter(i => ELEMENTS[i][3]);
  return sorting(id, 'matter', { title: 'Where the symbol comes from', tag: 'Elements', prompt: 'Does each symbol come from the element’s English name, or from another name for it?', bins: ['From the English name', 'From another name'], short: ['English name', 'Another name'], items,
    hints: [`${odd.length} of the five ${odd.length === 1 ? 'comes' : 'come'} from another name.`, `${ELEMENTS[odd[0]][0]} is ${ELEMENTS[odd[0]][1]}, from ${ELEMENTS[odd[0]][3]}.`],
    explain: `From another name: ${odd.map(i => `${ELEMENTS[i][0].toLowerCase()} (${ELEMENTS[i][1]}, from ${ELEMENTS[i][3]})`).join(', ')}. The rest take the letters of their English names.`, sources: [SRC_EL, SRC_SYM] });
}
const SRC_GODS = WP('Twelve Olympians', 'Twelve_Olympians');
// Greek name, Roman name, and what the page gives the god charge of (left empty where this game does not ask it)
export const GODS = [['Zeus', 'Jupiter', 'the sky and thunder'], ['Hera', 'Juno', ''], ['Poseidon', 'Neptune', 'the sea, earthquakes and horses'], ['Demeter', 'Ceres', 'the harvest and the seasons'], ['Artemis', 'Diana', 'the hunt and the Moon'], ['Ares', 'Mars', 'war'],
  ['Athena', 'Minerva', 'wisdom, handicraft and warfare'], ['Hephaestus', 'Vulcan', 'blacksmithing, fire and volcanoes'], ['Aphrodite', 'Venus', 'love and beauty'], ['Hermes', 'Mercury', 'messengers, travel and commerce'], ['Hestia', 'Vesta', '']];
export const GOD_REALM = GODS.map((g, i) => g[2] ? i : -1).filter(i => i >= 0);
function gdrRound(id, i, k) {
  const G = GODS[i]; if (!G || !(k >= 0 && k < 6)) return null;
  return base(id, 'ideas', { title: 'Greek name, Roman name', tag: 'Mythology', prompt: `The Greeks called this god ${G[0]}. What did the Romans call ${G[0]}?`, ...four(id, G[1], GODS.filter((x, j) => j !== i).map(x => x[1])), hints: G[2] ? [`${G[0]} had charge of ${G[2]}.`] : [],
    partsTitle: 'The same god', parts: [{ n: 'Greek', en: G[0] }, { n: 'Roman', en: G[1] }], explain: `${G[1]}. The Greek ${G[0]} and the Roman ${G[1]} are counterparts.`, sources: [SRC_GODS] });
}
function gdmRound(id, ix) {
  const pairs = ix.map(i => [GODS[i][0], GODS[i][1]]);
  return matching(id, 'ideas', { title: 'Four gods, two names each', tag: 'Mythology', prompt: 'Match each Greek god to the Roman name.', pairs, hints: [`${pairs[0][0]} is ${pairs[0][1]}.`, `${pairs[1][0]} is ${pairs[1][1]}.`], explain: pairs.map(p => `${p[0]} is ${p[1]}`).join('; ') + '.', sources: [SRC_GODS] });
}
function gddRound(id, ix) {
  if (ix.some(i => !GODS[i][2])) return null; const pairs = ix.map(i => [GODS[i][0], cap1(GODS[i][2])]);
  return matching(id, 'ideas', { title: 'What each god had charge of', tag: 'Mythology', prompt: 'Match each Greek god to what he or she had charge of.', pairs, hints: [`${pairs[0][0]}: ${GODS[ix[0]][2]}.`, `${pairs[1][0]}: ${GODS[ix[1]][2]}.`], explain: ix.map(i => `${GODS[i][0]} had ${GODS[i][2]}`).join('; ') + '.', sources: [SRC_GODS] });
}
const SRC_72 = WP('Rule of 72', 'Rule_of_72');
export const CMP_R = [3, 4, 5, 6, 7, 8, 10, 12], CMP_N = [10, 15, 20, 25, 30];
export const cmpValue = (r, n) => 1000 * (1 + r / 100) ** n;
function cmpRound(id, r, n) { // 1,000 left to grow with interest on interest; the wrong answers include the sum without it
  if (!CMP_R.includes(r) || !CMP_N.includes(n)) return null; const v = cmpValue(r, n), ten = x => Math.round(x / 10) * 10, right = ten(v), simple = 1000 + 10 * r * n; if (right < simple * 1.1) return null;
  const rs = seeded(id), opts = shuffle([fmt(right), fmt(simple), ...shuffle([fmt(ten(v * 1.5)), fmt(1000 + 5 * r * n), fmt(ten(v * 0.75))], rs).slice(0, 2)], rs); if (new Set(opts).size !== 4) return null; // the sum without interest on interest is always one of the four
  return base(id, 'ideas', { title: 'Interest on interest', tag: 'Money', prompt: `You put 1,000 into an account that pays ${r}% a year and leave it alone, interest and all. About how much is in it after ${n} years?`,
    choices: opts.map(t => ({ t })), correct: opts.indexOf(fmt(right)), hints: [`With no interest on the interest, it would be ${fmt(simple)}. The real figure is higher.`, `At ${r}% a year, money doubles about every ${num(+(72 / r).toFixed(1))} years.`],
    partsTitle: 'The sum', parts: [{ n: 'Each year', en: `× ${(1 + r / 100).toFixed(2)}` }, { n: `After ${n} years`, en: fmt(Math.round(v)) }, { n: 'Without interest on interest', en: fmt(simple) }],
    explain: `About ${fmt(right)}. Multiplying 1,000 by ${(1 + r / 100).toFixed(2)} once for each of the ${n} years gives ${fmt(Math.round(v))}. Interest on the first 1,000 alone would give only ${fmt(simple)}.`, sources: [SRC_72] });
}
const SRC_PH = WP('Timeline of Western philosophers', 'Timeline_of_Western_philosophers');
// name, year of birth as the timeline lists it (BC below zero), and whether the timeline marks it "c."
export const THINKERS = [['Thales', -624, 1], ['Pythagoras', -580, 1], ['Socrates', -470, 1], ['Plato', -427, 1], ['Aristotle', -384, 1], ['Epicurus', -341, 1], ['Seneca', -4, 1], ['Marcus Aurelius', 121], ['Augustine of Hippo', 354, 1], ['Thomas Aquinas', 1221, 1],
  ['Niccolò Machiavelli', 1469], ['Thomas Hobbes', 1588], ['René Descartes', 1596], ['Baruch Spinoza', 1632], ['John Locke', 1632], ['David Hume', 1711], ['Jean-Jacques Rousseau', 1712], ['Immanuel Kant', 1724], ['Mary Wollstonecraft', 1759], ['Georg Hegel', 1770],
  ['John Stuart Mill', 1806], ['Karl Marx', 1818], ['Friedrich Nietzsche', 1844], ['Ludwig Wittgenstein', 1889], ['Simone de Beauvoir', 1908]];
export const PGAP = 25, PH_PIVOTS = [1, 1500, 1750];
const py = T => (T[2] ? 'around ' : '') + (T[1] < 0 ? `${-T[1]} BC` : T[1] < 1000 ? `AD ${T[1]}` : T[1]);
const pSpaced = ix => { const s = ix.slice().sort((a, b) => THINKERS[a][1] - THINKERS[b][1]); for (let k = 1; k < s.length; k++) if (THINKERS[s[k]][1] - THINKERS[s[k - 1]][1] < PGAP) return null; return s; };
function phfRound(id, i, j) {
  const A = THINKERS[i], B = THINKERS[j]; if (Math.abs(A[1] - B[1]) < PGAP) return null; const aFirst = A[1] < B[1], W = aFirst ? A : B, L = aFirst ? B : A;
  return base(id, 'ideas', { title: 'Who was born first', tag: 'Philosophers', prompt: 'Which of these two thinkers was born first?', ...two(A[0], B[0], aFirst), hints: [`The later of the two was born ${py(L)}.`], partsTitle: 'Born', parts: [{ n: String(py(A)), en: A[0] }, { n: String(py(B)), en: B[0] }],
    explain: `${W[0]}, born ${py(W)}. ${L[0]} was born ${py(L)}.`, sources: [SRC_PH] });
}
function phoRound(id, ix) {
  const s = pSpaced(ix); if (!s) return null; const T = k => THINKERS[s[k]];
  return ordered(id, 'ideas', { title: 'Four thinkers in order', tag: 'Philosophers', prompt: 'Put these four thinkers in order of birth, earliest first.', ends: ['Born first', 'Born last'], items: s.map(k => ({ t: THINKERS[k][0], v: String(py(THINKERS[k])) })),
    hints: [`The earliest was born ${py(T(0))}, the latest ${py(T(3))}.`, `The earliest is ${T(0)[0]}.`], explain: `In order: ${s.map(k => `${THINKERS[k][0]} (born ${py(THINKERS[k])})`).join('; ')}.`, sources: [SRC_PH] });
}
function phsRound(id, piv, ix) {
  if (!PH_PIVOTS.includes(piv) || ix.some(i => Math.abs(THINKERS[i][1] - piv) < PGAP)) return null; const items = ix.map(i => ({ t: THINKERS[i][0], b: THINKERS[i][1] < piv ? 0 : 1, v: String(py(THINKERS[i])) })); if (!twoSided(items)) return null;
  const when = piv === 1 ? 'the year 1' : String(piv), early = ix.filter(i => THINKERS[i][1] < piv);
  return sorting(id, 'ideas', { title: `Before or after ${when}`, tag: 'Philosophers', prompt: `Was each of these thinkers born before ${when}, or after?`, bins: [`Born before ${when}`, `Born after ${when}`], short: ['Before', 'After'], items,
    hints: [`${early.length} of the five ${early.length === 1 ? 'was' : 'were'} born before ${when}.`, `${THINKERS[early[0]][0]} was born ${py(THINKERS[early[0]])}.`], explain: ix.map(i => `${THINKERS[i][0]}: ${py(THINKERS[i])}`).join('; ') + '.', sources: [SRC_PH] });
}
// the name as it reads after "the flag of", bands upright (v) or level (h), the colors from the pole or from the top, width over height, and the page read
export const FLAGS = [['Ireland', 'v', ['green', 'white', 'orange'], 2, 'Flag_of_Ireland'], ['Ivory Coast', 'v', ['orange', 'white', 'green'], 1.5, 'Flag_of_Ireland'], ['Italy', 'v', ['green', 'white', 'red'], 1.5, 'Flag_of_Italy'], ['France', 'v', ['blue', 'white', 'red'], 1.5, 'Flag_of_France'],
  ['Belgium', 'v', ['black', 'yellow', 'red'], 15 / 13, 'Flag_of_Belgium'], ['Germany', 'h', ['black', 'red', 'gold'], 5 / 3, 'Flag_of_Germany'], ['the Netherlands', 'h', ['red', 'white', 'blue'], 1.5, 'Flag_of_the_Netherlands'], ['Russia', 'h', ['white', 'blue', 'red'], 1.5, 'Flag_of_Russia'],
  ['Hungary', 'h', ['red', 'white', 'green'], 2, 'Flag_of_Hungary'], ['Bulgaria', 'h', ['white', 'green', 'red'], 5 / 3, 'Flag_of_Bulgaria'], ['Lithuania', 'h', ['yellow', 'green', 'red'], 5 / 3, 'Flag_of_Lithuania'], ['Estonia', 'h', ['blue', 'black', 'white'], 11 / 7, 'Flag_of_Estonia']];
const FCOL = { green: '#1a9a5c', white: '#ffffff', orange: '#f08a2e', red: '#cf2f3a', blue: '#2456a6', black: '#1b1b1b', yellow: '#f2c230', gold: '#f2c230' }; // shades are approximate; the order and the shape are what was read
const flagWords = F => `three ${F[1] === 'v' ? 'upright' : 'level'} bands: ${F[2][0]} ${F[1] === 'v' ? 'at the pole' : 'on top'}, then ${F[2][1]}, then ${F[2][2]}`, flagSrc = (...ix) => [...new Set(ix.map(i => FLAGS[i][4]))].map(sl => WP(sl.replace(/_/g, ' '), sl));
const flagDraw = (F, key, x, y) => { const w = +(60 * F[3]).toFixed(1), off = 'style="pointer-events:none"';
  return `<path class="ln" ${off} d="M${x - 4} ${y - 6}V${y + 78}"/>` + F[2].map((c, i) => F[1] === 'v' ? `<rect ${off} x="${+(x + i * w / 3).toFixed(1)}" y="${y}" width="${+(w / 3).toFixed(1)}" height="60" fill="${FCOL[c]}"/>` : `<rect ${off} x="${x}" y="${y + i * 20}" width="${w}" height="20" fill="${FCOL[c]}"/>`).join('') + `<rect data-z="${key}" class="frame" x="${x}" y="${y}" width="${w}" height="60"/>`; };
function flgRound(id, t, a, b) { // three flags drawn in their true shapes; tap the one named
  if (new Set([t, a, b]).size !== 3 || !(a < b)) return null; const show = [t, a, b].sort((x, y) => x - y), keys = ['a', 'b', 'c'], at = [[24, 18], [190, 18], [24, 118]], T = FLAGS[t];
  const figure = `<svg viewBox="0 0 340 200" role="img" aria-label="Three flags, each on a pole at its left: ${show.map(i => flagWords(FLAGS[i])).join('; ')}">${show.map((i, k) => flagDraw(FLAGS[i], keys[k], at[k][0], at[k][1])).join('')}</svg>`;
  return spotting(id, 'world', { title: 'Find the flag', tag: 'Flags', prompt: `Three real flags, each with its pole on the left. Tap the flag of ${T[0]}.`, figure, correct: keys[show.indexOf(t)], zones: show.map((i, k) => ({ k: keys[k], t: cap1(FLAGS[i][0]), en: flagWords(FLAGS[i]) })),
    hints: [`Its bands are ${T[1] === 'v' ? 'upright' : 'level'}.`, `Its ${T[1] === 'v' ? 'band at the pole' : 'top band'} is ${T[2][0]}.`], partsTitle: 'The three flags', explain: `The flag of ${T[0]} has ${flagWords(T)}.`, sources: flagSrc(...show) });
}
function flwRound(id, t, k) {
  const T = FLAGS[t]; if (!T || !(k >= 0 && k < 6)) return null;
  return base(id, 'world', { title: 'Whose flag', tag: 'Flags', prompt: `Which country’s flag has ${flagWords(T)}?`, ...four(id, cap1(T[0]), FLAGS.filter((x, j) => j !== t).map(x => cap1(x[0]))), hints: [], partsTitle: 'The flag', parts: [{ n: cap1(T[0]), en: flagWords(T) }],
    explain: `${cap1(T[0])}. Its flag has ${flagWords(T)}.`, sources: flagSrc(t) });
}
const SRC_BERRY = WP('Berry (botany)', 'Berry_(botany)'), SRC_CX = WP('Columbian exchange', 'Columbian_exchange'), SRC_OLY = WP('List of Olympic Games host cities', 'List_of_Olympic_Games_host_cities');
export const BERRIES = [['Banana', 1], ['Grape', 1], ['Tomato', 1], ['Eggplant', 1], ['Cucumber', 1], ['Pumpkin', 1], ['Watermelon', 1], ['Chili pepper', 1], ['Persimmon', 1], ['Blueberry', 1], ['Cranberry', 1],
  ['Strawberry', 0, 'an accessory fruit'], ['Raspberry', 0, 'an aggregate of small fruits'], ['Blackberry', 0, 'an aggregate of small fruits'], ['Mulberry', 0, 'a multiple fruit']];
function brsRound(id, ix) {
  const items = ix.map(i => ({ t: BERRIES[i][0], b: BERRIES[i][1] ? 0 : 1, v: BERRIES[i][1] ? 'a berry' : BERRIES[i][2] })); if (!twoSided(items)) return null; const not = ix.filter(i => !BERRIES[i][1]);
  return sorting(id, 'world', { title: 'True berries', tag: 'Food', prompt: 'To a botanist, a berry is a fleshy fruit that grows from the single ovary of one flower, with no stone inside. Which of these are berries?', bins: ['A true berry', 'Not a berry'], short: ['Berry', 'Not a berry'], items,
    hints: [`${not.length} of the five ${not.length === 1 ? 'is' : 'are'} not berries.`, `${BERRIES[not[0]][0]} is ${BERRIES[not[0]][2]}, not a berry.`], explain: `Not berries: ${not.map(i => `${BERRIES[i][0].toLowerCase()} (${BERRIES[i][2]})`).join(', ')}. The others all are.`, sources: [SRC_BERRY] });
}
// crops the page lists as carried from the Americas (0) or to them from the Old World (1)
export const CROPS = [['Maize', 0], ['Potato', 0], ['Tomato', 0], ['Cacao', 0], ['Chili pepper', 0], ['Cassava', 0], ['Peanut', 0], ['Pineapple', 0], ['Pumpkin', 0], ['Sunflower', 0], ['Sweet potato', 0], ['Tobacco', 0], ['Avocado', 0], ['Papaya', 0],
  ['Wheat', 1], ['Rice', 1], ['Coffee', 1], ['Sugarcane', 1], ['Citrus fruit', 1], ['Apple', 1], ['Onion', 1], ['Olive', 1], ['Banana', 1], ['Grape', 1]];
function crsRound(id, ix) {
  const items = ix.map(i => ({ t: CROPS[i][0], b: CROPS[i][1], v: CROPS[i][1] ? 'from the Old World' : 'from the Americas' })); if (!twoSided(items)) return null; const am = ix.filter(i => !CROPS[i][1]);
  return sorting(id, 'world', { title: 'Crops and continents', tag: 'Food', prompt: 'Before ships began crossing the Atlantic in 1492, each of these crops grew on only one side of it. Which side did each come from?', bins: ['From the Americas', 'From Europe, Asia or Africa'], short: ['Americas', 'Old World'], items,
    hints: [`${am.length} of the five ${am.length === 1 ? 'comes' : 'come'} from the Americas.`, `${CROPS[am[0]][0]} is one from the Americas.`], explain: `From the Americas: ${am.map(i => CROPS[i][0].toLowerCase()).join(', ')}. From the Old World: ${ix.filter(i => CROPS[i][1]).map(i => CROPS[i][0].toLowerCase()).join(', ')}.`, sources: [SRC_CX] });
}
// cities that have held the Summer Olympic Games exactly once, with the year
export const HOSTS = [['St. Louis', 1904], ['Stockholm', 1912], ['Antwerp', 1920], ['Amsterdam', 1928], ['Berlin', 1936], ['Helsinki', 1952], ['Melbourne', 1956], ['Rome', 1960], ['Mexico City', 1968], ['Munich', 1972], ['Montreal', 1976], ['Moscow', 1980], ['Seoul', 1988],
  ['Barcelona', 1992], ['Atlanta', 1996], ['Sydney', 2000], ['Beijing', 2008], ['Rio de Janeiro', 2016]];
function olfRound(id, i, j) {
  const A = HOSTS[i], B = HOSTS[j], aFirst = A[1] < B[1], W = aFirst ? A : B, L = aFirst ? B : A;
  return base(id, 'world', { title: 'Which Games came first', tag: 'Sport', prompt: 'Each of these cities has held the Summer Olympics once. Which held them first?', ...two(A[0], B[0], aFirst), hints: [`The later of the two held them in ${L[1]}.`], partsTitle: 'The years', parts: [{ n: String(A[1]), en: A[0] }, { n: String(B[1]), en: B[0] }],
    explain: `${W[0]}, in ${W[1]}. ${L[0]} followed in ${L[1]}.`, sources: [SRC_OLY] });
}
function oloRound(id, ix) {
  const s = ix.slice().sort((a, b) => HOSTS[a][1] - HOSTS[b][1]);
  return ordered(id, 'world', { title: 'Four Summer Games in order', tag: 'Sport', prompt: 'Each of these cities has held the Summer Olympics once. Put them in order, earliest Games first.', ends: ['Earliest', 'Latest'], items: s.map(k => ({ t: HOSTS[k][0], v: String(HOSTS[k][1]) })),
    hints: [`They run from ${HOSTS[s[0]][1]} to ${HOSTS[s[3]][1]}.`, `The earliest: ${HOSTS[s[0]][0]}.`], explain: `In order: ${s.map(k => `${HOSTS[k][0]} (${HOSTS[k][1]})`).join(', ')}.`, sources: [SRC_OLY] });
}
function olmRound(id, ix) {
  const pairs = ix.map(i => [HOSTS[i][0], String(HOSTS[i][1])]);
  return matching(id, 'world', { title: 'Four host cities, four years', tag: 'Sport', prompt: 'Each of these cities has held the Summer Olympics once. Match each to its year.', pairs, hints: [`${pairs[0][0]}: ${pairs[0][1]}.`, `${pairs[1][0]}: ${pairs[1][1]}.`], explain: pairs.map(p => `${p[0]} in ${p[1]}`).join('; ') + '.', sources: [SRC_OLY] });
}
const C_KMS = 299792.458;
function plxRound(id, kind, i) {
  const P = PLANETS[i], E = PLANETS[2]; if (!P) return null;
  if (kind === 'w' && i !== 2) { const v = P[2] / E[2]; return est(id, 'sky', { title: `${P[0]} beside Earth`, given: [[`${P[0]}’s diameter`, `${fmt(P[2])} km`], ['Earth’s diameter', `${fmt(E[2])} km`]], prompt: `How many Earths wide is ${P[0]}?`, unit: 'Earths', answer: () => v, input: { type: 'number', unit: 'Earths', units: ['Earths'] }, tol: { rel: [0.08, 0.6] }, digits: 2, mental: `${fmt(P[2])} ÷ ${fmt(E[2])} is about ${num(+v.toPrecision(2))}.`, sources: [SRC_S.nasa] }); }
  if (kind === 'y' && i !== 2) { const v = P[7] / E[7]; return est(id, 'sky', { title: `A year on ${P[0]}`, given: [[`One orbit of ${P[0]}`, `${fmt(P[7], P[7] < 1000 ? 1 : 0)} days`], ['One orbit of Earth', `${E[7]} days`]], prompt: `How many Earth years is one year on ${P[0]}?`, unit: 'Earth years', answer: () => v, input: { type: 'number', unit: 'years', units: ['years'] }, tol: { rel: [0.08, 0.6] }, digits: 2, mental: `${fmt(P[7], P[7] < 1000 ? 1 : 0)} ÷ ${E[7]} is about ${num(+v.toPrecision(2))}.`, sources: [SRC_S.nasa] }); }
  if (kind === 'l') { const v = P[6] * 1e6 / C_KMS / 60; return est(id, 'sky', { title: `Sunlight to ${P[0]}`, given: [[`${P[0]}’s distance from the Sun`, `${num(P[6])} million km`], ['Speed of light', '299,792 km per second']], prompt: `How many minutes does sunlight take to reach ${P[0]}?`, unit: 'minutes', answer: () => v, input: { type: 'number', unit: 'min', units: ['min', 'h'], alt: { h: 60, hr: 60, hours: 60, hour: 60, minutes: 1, mins: 1 } }, tol: { rel: [0.08, 0.6] }, digits: 1,
    mental: `Light covers about 18 million km a minute (300,000 km × 60). ${num(P[6])} ÷ 18 is about ${num(+v.toPrecision(2))} minutes.`, assumptions: 'The planet’s average distance from the Sun.', sources: [SRC_S.nasa, SRC_S.light] }); }
  return null;
}
export const MOHS = ['Talc', 'Gypsum', 'Calcite', 'Fluorite', 'Apatite', 'Orthoclase feldspar', 'Quartz', 'Topaz', 'Corundum', 'Diamond']; // hardness 1 to 10, in order
function mohsRound(id, i, j) {
  const hard = Math.max(i, j), soft = Math.min(i, j), flip = (i * 7 + j) % 2 === 1, a = flip ? hard : soft, b = flip ? soft : hard;
  return base(id, 'earth', { title: `${MOHS[soft]} and ${MOHS[hard]}`, tag: 'Mohs hardness', prompt: `Rub ${MOHS[a].toLowerCase()} against ${MOHS[b].toLowerCase()}. Which one scratches the other?`, ...two(MOHS[a], MOHS[b], a === hard),
    hints: [`${MOHS[soft]} is number ${soft + 1} on the ten-step Mohs scale.`], partsTitle: 'On the Mohs scale', parts: [{ n: String(a + 1), en: MOHS[a] }, { n: String(b + 1), en: MOHS[b] }], explain: `${MOHS[hard]}. It is ${hard + 1} on the Mohs scale and ${MOHS[soft].toLowerCase()} is ${soft + 1}: the harder mineral scratches the softer one.`, sources: [SRC_S.mohs] });
}
function mohs4Round(id, ix) {
  const soft = ix.reduce((s, v) => s + v, 0) % 2 === 1, w = soft ? Math.min(...ix) : Math.max(...ix), opts = shuffle(ix, seeded(id));
  return base(id, 'earth', { title: soft ? 'The softest of four' : 'The hardest of four', tag: 'Mohs hardness', prompt: `Which of these four minerals is the ${soft ? 'softest' : 'hardest'}?`, choices: opts.map(i => ({ t: MOHS[i] })), correct: opts.indexOf(w),
    partsTitle: 'On the Mohs scale', parts: ix.slice().sort((a, b) => a - b).map(i => ({ n: String(i + 1), en: MOHS[i] })), explain: `${MOHS[w]}, number ${w + 1} of 10 on the Mohs scale.`, sources: [SRC_S.mohs] });
}
function quakeRound(id, a, b, k) {
  const d = b - a; if (!(a >= 4 && b <= 9 && d >= 1 && d <= 3 && (k === 'a' || k === 'e'))) return null;
  const amp = { 1: '10 times', 2: '100 times', 3: '1,000 times' }, en = { 1: 'about 32 times', 2: 'about 1,000 times', 3: 'about 32,000 times' }, right = k === 'a' ? amp[d] : en[d];
  return base(id, 'earth', { title: `Magnitude ${a} and magnitude ${b}`, tag: 'Earthquakes', prompt: k === 'a' ? `A magnitude ${b} earthquake is recorded beside a magnitude ${a}. How much larger is its measured wave height?` : `How much more energy does a magnitude ${b} earthquake release than a magnitude ${a}?`,
    ...four(id, right, k === 'a' ? [`${d + 1} times`, `${d * 10 + 10} times`, en[d], amp[d === 3 ? 2 : d + 1]] : [amp[d], `${d * 10 + 10} times`, `${d + 1} times`, en[d === 1 ? 2 : 1]]),
    explain: k === 'a' ? `${cap1(right)}. Each whole step on the scale is ten times the measured wave height, so ${d} step${d === 1 ? '' : 's'} is ${amp[d]}.` : `${cap1(right)}. Each whole step is about 32 times the energy (10 to the power 1.5), and two steps is exactly 1,000 times.`, sources: k === 'a' ? [SRC_S.ml] : [SRC_S.mw] });
}

export const P1 = { WORDS, EXO, EXL, EXIDX, EXOL, LANG, flat, DAYS, MONTHS, SCRIPT, EV, CITIES, SEASON, four, two, base, est, seeded, shuffle, WP, cap1, int, num, plural, sortedIdx,
  ord, rounds: { exoRound, exolRound, calRound, scriptRound, firstRound, era4Round, gapRound, yearRound, sunRound, sun4Round, daylRound, solarRound, plRound, pl4Round, plxRound, mohsRound, mohs4Round, quakeRound } };

/* ================================================================ Body of Evidence */
const SRC_L = { codon: WP('DNA and RNA codon tables', 'DNA_and_RNA_codon_tables'), comp: WP('Complementarity (molecular biology)', 'Complementarity_(molecular_biology)'), charg: WP('Chargaff’s rules', 'Chargaff%27s_rules'), abo: WP('ABO blood group system', 'ABO_blood_group_system'), blood: WP('Blood type', 'Blood_type'),
  punn: WP('Punnett square', 'Punnett_square'), co: WP('Cardiac output', 'Cardiac_output'), mv: WP('Minute ventilation', 'Minute_ventilation'), mic: WP('Optical microscope', 'Optical_microscope'), dbl: WP('Doubling time', 'Doubling_time'), hw: WP('Hardy–Weinberg principle', 'Hardy%E2%80%93Weinberg_principle') };
// the standard genetic code, first base U C A G, then second, then third (the layout of NCBI translation table 1)
export const CODE = 'FFLLSSSSYY**CC*WLLLLPPPPHHQQRRRRIIIMTTTTNNKKSSRRVVVVAAAADDEEGGGG';
export const AA = { F: 'Phenylalanine', L: 'Leucine', S: 'Serine', Y: 'Tyrosine', '*': 'Stop: no amino acid', C: 'Cysteine', W: 'Tryptophan', P: 'Proline', H: 'Histidine', Q: 'Glutamine', R: 'Arginine', I: 'Isoleucine', M: 'Methionine', T: 'Threonine', N: 'Asparagine', K: 'Lysine', V: 'Valine', A: 'Alanine', D: 'Aspartic acid', E: 'Glutamic acid', G: 'Glycine' };
export const codon = i => 'UCAG'[i >> 4] + 'UCAG'[(i >> 2) & 3] + 'UCAG'[i & 3];
const AAK = Object.keys(AA), codonsFor = x => Array.from({ length: 64 }, (_, i) => i).filter(i => CODE[i] === x).map(codon);
function codonRound(id, i) {
  const x = CODE[i], same = codonsFor(x), n = same.length;
  return base(id, 'life', { title: `Codon ${codon(i)}`, tag: 'The genetic code', prompt: `In the standard genetic code, what does the mRNA codon ${codon(i)} stand for?`, ...four(id, AA[x], Object.values(AA)), hints: [`${n} of the 64 codons share its meaning.`],
    partsTitle: 'Every codon with this meaning', parts: [{ n: same.join(' '), en: AA[x] }], explain: `${AA[x]}. ${n === 1 ? 'It is the only codon with that meaning' : `${n} codons have that meaning`}.`, sources: [SRC_L.codon] });
}
function aaRound(id, k) {
  const x = AAK[k], same = codonsFor(x), n = same.length;
  return base(id, 'life', { title: `Codons for ${x === '*' ? 'stop' : AA[x].toLowerCase()}`, tag: 'The genetic code', prompt: x === '*' ? 'In the standard genetic code, how many of the 64 mRNA codons are stop signals?' : `In the standard genetic code, how many of the 64 mRNA codons stand for ${AA[x].toLowerCase()}?`,
    ...four(id, n, [1, 2, 3, 4, 6]), partsTitle: 'The codons', parts: [{ n: same.join(' '), en: AA[x] }], explain: `${n} of the 64: ${same.join(', ')}.`, sources: [SRC_L.codon] });
}
const DNA = 'ATGC', PAIR = { A: 'T', T: 'A', G: 'C', C: 'G' };
export const dnaSeq = n => Array.from({ length: 6 }, (_, k) => DNA[(n >> (2 * (5 - k))) & 3]).join('');
export const dnaOK = n => { const s = dnaSeq(n), comp = [...s].map(c => PAIR[c]).join(''), rev = [...s].reverse().join(''), rc = [...comp].reverse().join(''); return new Set([s, comp, rev, rc]).size === 4; };
function dnaRound(id, n) {
  const s = dnaSeq(n), comp = [...s].map(c => PAIR[c]).join(''), rev = [...s].reverse().join(''), rc = [...comp].reverse().join(''), w = t => `5′-${t}-3′`;
  return base(id, 'life', { title: `Partner strand of ${s}`, tag: 'DNA', prompt: `One strand of DNA reads ${w(s)}. Which is its partner strand, also written 5′ to 3′?`, ...four(id, w(rc), [w(comp), w(rev), w(s)]), hints: ['The two strands run in opposite directions.'],
    explain: `${w(rc)}. A pairs with T and G with C, which gives ${comp} base by base. The partner runs the opposite way, so written 5′ to 3′ it reads backward: ${rc}.`, sources: [SRC_L.comp] });
}
function chargRound(id, a) {
  return est(id, 'life', { title: `${a}% adenine`, given: [['Adenine (A)', `${a}% of the bases`], ['The sample', 'double-stranded DNA']], prompt: 'What percentage of the bases are guanine (G)?', unit: '%', answer: () => 50 - a, input: { type: 'slider', min: 0, max: 50, step: 1 }, tol: { abs: [0.5, 10] },
    mental: `A pairs with T, so thymine is also ${a}%. That leaves ${100 - 2 * a}% for G and C, which pair with each other and so split it evenly: ${50 - a}% each.`, sources: [SRC_L.charg] });
}
export const GENO = ['AA', 'AO', 'BB', 'BO', 'AB', 'OO'], BT = ['A', 'B', 'AB', 'O'];
export const pheno = g => g.includes('A') && g.includes('B') ? 'AB' : g.includes('A') ? 'A' : g.includes('B') ? 'B' : 'O';
export const aboOdds = (g1, g2) => { const o = { A: 0, B: 0, AB: 0, O: 0 }; for (const x of g1) for (const y of g2) o[pheno(x + y)] += 25; return o; };
const genes = g => g[0] === g[1] ? `two ${g[0]} genes` : `one ${g[0]} gene and one ${g[1]} gene`;
function aboRound(id, i, j, t) {
  const g1 = GENO[i], g2 = GENO[j], T = BT[t], odds = aboOdds(g1, g2);
  return base(id, 'life', { title: `Parents ${g1} and ${g2}`, tag: 'Blood groups', ev: [{ n: `Type ${pheno(g1)}`, en: `One parent: ${genes(g1)}` }, { n: `Type ${pheno(g2)}`, en: `The other: ${genes(g2)}` }], prompt: `What is the chance that these parents’ child has type ${T} blood?`,
    ...four(id, `${odds[T]}%`, ['0%', '25%', '50%', '75%', '100%']), hints: ['Each parent passes on one of their two genes, either one with equal chance.'], partsTitle: 'Chances for the child', parts: BT.map(b => ({ n: `${odds[b]}%`, en: `type ${b}` })),
    explain: `${odds[T]}%. A and B both show when present, and O shows only when there is no A or B. Pair each gene from one parent with each gene from the other: the four pairings are equally likely.`, sources: [SRC_L.abo] });
}
export const BLOOD = ['O−', 'O+', 'A−', 'A+', 'B−', 'B+', 'AB−', 'AB+'];
const marks = t => [...(t.includes('A') ? ['A'] : []), ...(t.includes('B') ? ['B'] : []), ...(t.endsWith('+') ? ['Rh'] : [])];
export const canGive = (d, r) => marks(BLOOD[d]).every(m => marks(BLOOD[r]).includes(m));
const CHART = 'The standard ABO and Rh chart for red cells. Hospitals also cross-match each unit for other markers.';
function donRound(id, r, d, rev) {
  // rev false: which donor suits patient r (d is the right donor). rev true: which patient can take from donor r (d is the right patient).
  const ok = k => rev ? canGive(r, k) : canGive(k, r); if (!ok(d)) return null; const bad = BLOOD.map((b, k) => k).filter(k => !ok(k)); if (bad.length < 3) return null;
  const good = BLOOD.filter((b, k) => ok(k));
  return base(id, 'life', { title: rev ? `Red cells from ${BLOOD[r]}` : `Red cells for ${BLOOD[r]}`, tag: 'Blood groups', prompt: rev ? `Going by the standard chart, which of these patients can receive red cells from a type ${BLOOD[r]} donor?` : `Going by the standard chart, which of these donors can give red cells to a type ${BLOOD[r]} patient?`,
    ...four(id, BLOOD[d], bad.map(k => BLOOD[k])), hints: ['Donated red cells must not carry an A, B or Rh marker that the patient’s own cells lack.'],
    explain: `${BLOOD[d]}. Donated red cells must carry no A, B or Rh marker that the patient lacks. Type ${BLOOD[r]} ${rev ? 'cells can go to' : 'patients can take'}: ${good.join(', ')}.`, assumptions: CHART, sources: [SRC_L.blood] });
}
export const G3 = ['AA', 'Aa', 'aa'], punnOdds = (g1, g2) => { const o = { AA: 0, Aa: 0, aa: 0 }; for (const x of g1) for (const y of g2) o[x === y ? x + y : 'Aa'] += 25; return o; };
function punnRound(id, i, j, k) {
  const says = ['has no copy of it', 'carries one copy', 'has two copies and shows the trait'], o = punnOdds(G3[i], G3[j]), p = [o.aa, o.Aa, o.AA + o.Aa][k], what = ['shows the trait', 'carries one copy without showing the trait', 'does not show the trait'][k];
  return base(id, 'life', { title: `A recessive trait: ${G3[i]} and ${G3[j]}`, tag: 'Inheritance', ev: [{ n: G3[i], en: `One parent ${says[i]}` }, { n: G3[j], en: `The other ${says[j]}` }], prompt: `A trait appears only in people with two copies of a gene variant, written “a”. What is the chance that this couple’s child ${what}?`,
    ...four(id, `${p}%`, ['0%', '25%', '50%', '75%', '100%']), hints: ['Each parent passes on one of their two copies, either one with equal chance.'], partsTitle: 'Chances for the child', parts: [{ n: `${o.AA}%`, en: 'AA: no copy' }, { n: `${o.Aa}%`, en: 'Aa: one copy, a carrier' }, { n: `${o.aa}%`, en: 'aa: two copies, shows the trait' }],
    explain: `${p}%. Pair each copy from one parent with each copy from the other: the four pairings are equally likely.`, assumptions: 'One gene with a dominant and a recessive variant.', sources: [SRC_L.punn] });
}
const VENT = [0.4, 0.45, 0.5, 0.55, 0.6, 0.65, 0.7].flatMap(tv => [10, 11, 12, 13, 14, 15, 16, 17, 18, 19, 20].map(rr => [tv, rr]));
const CARD = [60, 65, 70, 75, 80, 85, 90, 95, 100].flatMap(sv => [50, 60, 70, 80, 90, 100, 110, 120, 130, 140, 150, 160, 170, 180].map(hr => [sv, hr]));
const MAG = [5, 10, 15, 20].flatMap(e => [4, 10, 40, 100].flatMap(o => [2, 5, 10, 20, 50].map(w => [e, o, w])));
const GROW = [1, 10, 100, 1000].flatMap(n0 => [20, 30, 60].flatMap(g => [2, 3, 4, 5, 6, 7, 8, 9, 10].map(k => [n0, g, k])));
const HW = [100, 400, 900, 1600, 2500, 10000];
const span = m => m % 60 === 0 ? plural(m / 60, 'hour') : m < 60 ? `${m} minutes` : `${Math.floor(m / 60)} hour${m >= 120 ? 's' : ''} ${m % 60} minutes`;
function ventRound(id, n) { const [tv, rr] = VENT[n], v = tv * rr; return est(id, 'life', { title: 'Air in a minute', given: [['Each breath moves', `${num(tv)} L of air`], ['Breaths per minute', String(rr)]], prompt: 'How much air is breathed in one minute?', unit: 'L', answer: () => v, input: { type: 'number', unit: 'L', units: ['L'], alt: { l: 1, liters: 1, litres: 1 } }, tol: { rel: [0.03, 0.4] }, digits: 1, mental: `${num(tv)} × ${rr} = ${num(v)} L a minute.`, sources: [SRC_L.mv] }); }
function cardRound(id, n) { const [sv, hr] = CARD[n], v = sv * hr / 1000; return est(id, 'life', { title: 'Blood in a minute', given: [['Each beat pumps', `${sv} mL`], ['Heart rate', `${hr} beats a minute`]], prompt: 'How much blood does the heart pump in one minute?', unit: 'L', answer: () => v, input: { type: 'number', unit: 'L', units: ['L', 'mL'], alt: { ml: 0.001, l: 1, liters: 1, litres: 1 } }, tol: { rel: [0.03, 0.4] }, digits: 1, mental: `${sv} mL × ${hr} = ${fmt(sv * hr)} mL, which is ${num(v)} L a minute.`, sources: [SRC_L.co] }); }
function magRound(id, n) { const [e, o, w] = MAG[n], v = w * e * o / 1000; return est(id, 'life', { title: `A ${w} µm cell at ${e * o}×`, given: [['Eyepiece', `${e}×`], ['Objective lens', `${o}×`], ['The cell is really', `${w} µm wide`]], prompt: 'How wide does the cell appear through the microscope?', unit: 'mm', answer: () => v, input: { type: 'number', unit: 'mm', units: ['mm'], alt: { millimeters: 1, millimetres: 1 } }, tol: { rel: [0.05, 0.5] }, digits: v < 1 ? 2 : 1,
  mental: `The lenses multiply: ${e} × ${o} = ${fmt(e * o)} times. ${w} µm × ${fmt(e * o)} = ${fmt(w * e * o)} µm, and 1,000 µm make a millimeter: ${num(v)} mm.`, sources: [SRC_L.mic] }); }
function growRound(id, n) { const [n0, g, k] = GROW[n], v = n0 * 2 ** k; return base(id, 'life', { title: `${k} doublings`, tag: 'Growth', ev: [{ n: fmt(n0), en: n0 === 1 ? 'bacterium at the start' : 'bacteria at the start' }, { n: `${g} min`, en: 'for the number to double' }], prompt: `With food and room to spare, how many bacteria are there after ${span(g * k)}?`,
  ...four(id, fmt(v), [fmt(n0 * 2 * k), fmt(n0 * k * k), fmt(n0 * 2 ** (k - 1)), fmt(n0 * 2 ** (k + 1)), fmt(n0 * k), fmt(n0 * 2 ** (k + 2)), fmt(n0 * 3 * k)]), hints: [`${span(g * k)} is ${k} doubling times.`], explain: `${fmt(v)}. ${cap1(span(g * k))} is ${k} doublings, and doubling ${k} times multiplies by ${fmt(2 ** k)}.`, assumptions: 'Steady doubling with nothing running out.', sources: [SRC_L.dbl] }); }
function hwRound(id, n) { const N = HW[n], q = 1 / Math.sqrt(N), v = 200 * q * (1 - q); return est(id, 'life', { title: `1 in ${fmt(N)}`, given: [['Born with the condition', `1 in ${fmt(N)}`], ['Inheritance', 'recessive: two copies needed']], prompt: 'A condition appears only in people with two copies of a gene variant. About what percentage of people carry just one copy?', unit: '%', answer: () => v, input: { type: 'number', unit: '%', units: ['%'] }, tol: { rel: [0.08, 0.6] }, digits: 1,
  mental: `Two copies turn up with chance q × q = 1/${fmt(N)}, so q = 1/${Math.sqrt(N)} = ${q.toFixed(3).replace(/0+$/, '')} and p = ${(1 - q).toFixed(3).replace(/0+$/, '')}. Carriers are 2 × p × q = ${num(+(v).toFixed(1))}%.`, assumptions: 'A large population in Hardy–Weinberg balance: partners chosen without regard to the gene, and no selection.', sources: [SRC_L.hw] }); }

/* ================================================================ Art of the Matter */
const SRC_A = { key: WP('Key signature', 'Key_signature'), iv: WP('Interval (music)', 'Interval_(music)'), triad: WP('Triad (music)', 'Triad_(music)'), maj: WP('Major scale', 'Major_scale'), min: WP('Minor scale', 'Minor_scale'), nv: WP('Note value', 'Note_value'), ts: WP('Time signature', 'Time_signature'),
  metre: WP('Metre (poetry)', 'Metre_(poetry)'), foot: WP('Foot (prosody)', 'Foot_(prosody)'), tro: WP('Trochee', 'Trochee'), dac: WP('Dactyl (poetry)', 'Dactyl_(poetry)'), ana: WP('Anapaest', 'Anapaest'), iso: WP('ISO 216', 'ISO_216'), rgb: WP('RGB color model', 'RGB_color_model'), web: WP('Web colors', 'Web_colors') };
const LET = 'CDEFGAB', NAT = [0, 2, 4, 5, 7, 9, 11];
export const nn = ([l, a]) => LET[l] + (a > 0 ? '♯'.repeat(a) : '♭'.repeat(-a)), pcOf = ([l, a]) => ((NAT[l] + a) % 12 + 12) % 12;
// the note a given number of letter steps and semitones above another, spelled on the right letter
export const above = ([l, a], steps, semis) => { const l2 = (l + steps) % 7; let a2 = (pcOf([l, a]) + semis) % 12 - NAT[l2]; if (a2 > 6) a2 -= 12; if (a2 < -6) a2 += 12; return [l2, a2]; };
const MAJ = [[0, 0], [1, 2], [2, 4], [3, 5], [4, 7], [5, 9], [6, 11]], NMIN = [[0, 0], [1, 2], [2, 3], [3, 5], [4, 7], [5, 8], [6, 10]];
export const KEYS = (() => { const out = []; let t = [0, 0]; for (let k = 0; k <= 7; k++) { out.push({ t, sig: k }); t = above(t, 4, 7); } t = [0, 0]; for (let k = 1; k <= 7; k++) { t = above(t, 3, 5); out.push({ t, sig: -k }); } return out; })();
export const scaleOf = (t, minor) => (minor ? NMIN : MAJ).map(([s, h]) => above(t, s, h));
const sigText = s => s === 0 ? 'no sharps or flats' : `${Math.abs(s)} ${s > 0 ? 'sharp' : 'flat'}${Math.abs(s) === 1 ? '' : 's'}`, relMinor = t => above(t, 5, 9);
const keyBySig = s => KEYS.find(k => k.sig === s);
function keyRound(id, i, k) {
  const K = KEYS[i], name = nn(K.t), sc = scaleOf(K.t).map(nn), order = K.sig > 0 ? 'FCGDAEB' : 'BEADGCF', marks2 = [...order].slice(0, Math.abs(K.sig)).map(c => c + (K.sig > 0 ? '♯' : '♭')), list = marks2.length ? `: ${marks2.join(', ')}` : '';
  const parts = [{ n: sc.join(' '), en: `${name} major` }], near = [K.sig + 1, K.sig - 1, -K.sig, K.sig + 2, K.sig - 2].filter(s => s !== K.sig && Math.abs(s) <= 7);
  if (k === 0) return base(id, 'arts', { title: `${name} major`, tag: 'Key signatures', prompt: `How many sharps or flats are in the key signature of ${name} major?`, ...four(id, sigText(K.sig), near.map(sigText)), partsTitle: 'The scale', parts, explain: `${cap1(sigText(K.sig))}${list}.`, sources: [SRC_A.key] });
  if (k === 1) return base(id, 'arts', { title: `A key with ${sigText(K.sig)}`, tag: 'Key signatures', prompt: `Which major key has ${sigText(K.sig)} in its signature?`, ...four(id, `${name} major`, near.map(s => `${nn(keyBySig(s).t)} major`)), partsTitle: 'The scale', parts, explain: `${name} major: ${sigText(K.sig)}${list}.`, sources: [SRC_A.key] });
  const rel = relMinor(K.t); return base(id, 'arts', { title: `Relative of ${name} major`, tag: 'Key signatures', prompt: `Which minor key shares its key signature with ${name} major?`, ...four(id, `${nn(rel)} minor`, [`${nn(above(K.t, 2, 4))} minor`, `${nn(above(K.t, 1, 2))} minor`, `${name} minor`, `${nn(above(K.t, 3, 5))} minor`]),
    partsTitle: 'The two scales', parts: [...parts, { n: scaleOf(rel, true).map(nn).join(' '), en: `${nn(rel)} natural minor` }], explain: `${nn(rel)} minor, the relative minor: it starts on the sixth note of the ${name} major scale and uses the same notes.`, sources: [SRC_A.key] });
}
function degRound(id, i, n, minor) {
  const K = KEYS[i], t = minor ? relMinor(K.t) : K.t, sc = scaleOf(t, minor).map(nn), kind = minor ? 'natural minor' : 'major';
  return base(id, 'arts', { title: `${nn(t)} ${kind}, note ${n}`, tag: 'Scales', prompt: `What is the ${ord(n)} note of the ${nn(t)} ${kind} scale?`, ...four(id, sc[n - 1], sc.filter((x, k) => k !== n - 1 && k !== 0)), hints: [`The scale has ${sigText(K.sig)}.`],
    partsTitle: 'The scale', parts: [{ n: sc.join(' '), en: `${nn(t)} ${kind}` }], explain: `${sc[n - 1]}. ${minor ? `${nn(t)} natural minor uses the notes of ${nn(K.t)} major, starting from its sixth note.` : `A major scale climbs by whole, whole, half, whole, whole, whole, half steps.`}`, sources: minor ? [SRC_A.key, SRC_A.min] : [SRC_A.maj, SRC_A.key] });
}
export const ROOTS = [[0, 0], [1, -1], [1, 0], [2, -1], [2, 0], [3, 0], [3, 1], [4, 0], [5, -1], [5, 0], [6, -1], [6, 0]];
export const INTS = [['minor second', 1, 1], ['major second', 1, 2], ['minor third', 2, 3], ['major third', 2, 4], ['perfect fourth', 3, 5], ['perfect fifth', 4, 7], ['minor sixth', 5, 8], ['major sixth', 5, 9], ['minor seventh', 6, 10], ['major seventh', 6, 11]];
const PLAIN = ['C', 'C♯', 'D', 'E♭', 'E', 'F', 'F♯', 'G', 'A♭', 'A', 'B♭', 'B'];
function ivRound(id, r, k) {
  const R = ROOTS[r], I = INTS[k]; if (!R || !I) return null; const N = above(R, I[1], I[2]); if (Math.abs(N[1]) > 1) return null; const p = pcOf(N);
  return base(id, 'arts', { title: `A ${I[0]} above ${nn(R)}`, tag: 'Intervals', prompt: `Which note is a ${I[0]} above ${nn(R)}?`, ...four(id, nn(N), [1, 11, 2, 10].map(d => PLAIN[(p + d) % 12])), hints: [`A ${I[0]} spans ${I[2]} semitone${I[2] === 1 ? '' : 's'}.`],
    explain: `${nn(N)}. A ${I[0]} is ${I[2]} semitone${I[2] === 1 ? '' : 's'} up, and it lands on the ${ord(I[1] + 1)} letter counting from ${LET[R[0]]}.`, sources: [SRC_A.iv] });
}
function semiRound(id, a, b) { const n = (NAT[b] - NAT[a] + 12) % 12; return base(id, 'arts', { title: `${LET[a]} up to ${LET[b]}`, tag: 'Intervals', prompt: `Count every key on the piano, black and white. How many semitones is it from ${LET[a]} up to the next ${LET[b]}?`, ...four(id, n, [n + 1, n - 1, n + 2, n - 2, (b - a + 7) % 7 + 1, n + 3, n - 3].filter(v => v > 0 && v < 13)),
  explain: `${n}. From C, the white keys sit 0, 2, 4, 5, 7, 9 and 11 semitones up: only E to F and B to C are a single semitone apart.`, sources: [SRC_A.iv, SRC_A.maj] }); }
export const QUAL = [['major', 4, 7, 'major third', 'perfect fifth'], ['minor', 3, 7, 'minor third', 'perfect fifth'], ['diminished', 3, 6, 'minor third', 'diminished fifth'], ['augmented', 4, 8, 'major third', 'augmented fifth']];
export const triad = (R, q) => [R, above(R, 2, QUAL[q][1]), above(R, 4, QUAL[q][2])];
export const triadOK = r => ROOTS[r] && QUAL.every((Q, q) => triad(ROOTS[r], q).every(n => Math.abs(n[1]) <= 1));
function triadRound(id, r, q) {
  const R = ROOTS[r], Q = QUAL[q], sp = k => triad(R, k).map(nn).join(' – '), opts = shuffle([0, 1, 2, 3], seeded(id));
  return base(id, 'arts', { title: `${nn(R)} ${Q[0]} triad`, tag: 'Chords', prompt: `Which three notes make the ${nn(R)} ${Q[0]} triad?`, choices: opts.map(k => ({ t: sp(k) })), correct: opts.indexOf(q), partsTitle: `Triads on ${nn(R)}`, parts: QUAL.map((x, k) => ({ n: sp(k), en: x[0] })),
    explain: `${sp(q)}. A ${Q[0]} triad stacks a ${Q[3]} (${Q[1]} semitones) and a ${Q[4]} (${Q[2]} semitones) on its root.`, sources: [SRC_A.triad] });
}
export const NOTES = [['whole note', 4], ['dotted half note', 3], ['half note', 2], ['dotted quarter note', 1.5], ['quarter note', 1], ['dotted eighth note', 0.75], ['eighth note', 0.5], ['sixteenth note', 0.25]];
const an = w => (/^[aeiou]/i.test(w) ? 'an ' : 'a ') + w;
function beatRound(id, ix) {
  const v = ix.map(i => NOTES[i]), sum = v.reduce((s, x) => s + x[1], 0), plain = v.reduce((s, x) => s + (x[0].startsWith('dotted') ? x[1] / 1.5 : x[1]), 0);
  return base(id, 'arts', { title: 'Count the beats', tag: 'Rhythm', ev: v.map((x, k) => ({ n: String(k + 1), en: x[0] })), prompt: 'A quarter note gets one beat. How many beats do these three notes last in all?',
    ...four(id, num(sum), [num(plain), num(sum + 0.5), num(sum - 0.5), num(sum + 1), num(sum * 2)].filter(x => +x.replace(/,/g, '') > 0)), hints: ['A dot adds half of the note’s own length.'], partsTitle: 'In quarter-note beats', parts: v.map(x => ({ n: num(x[1]), en: x[0] })),
    explain: `${num(sum)}. ${v.map(x => num(x[1])).join(' + ')} = ${num(sum)}. Each note value is half the one before it, and a dot adds half again.`, sources: [SRC_A.nv] });
}
export const TSIG = [[2, 4], [3, 4], [4, 4], [5, 4], [6, 4], [3, 8], [6, 8], [9, 8], [12, 8], [2, 2], [3, 2]], NVAL = [['sixteenth', 16], ['eighth', 8], ['quarter', 4], ['half', 2]];
export const barCount = (t, v) => TSIG[t][0] * NVAL[v][1] / TSIG[t][1];
function barRound(id, t, v) {
  const [top, bot] = TSIG[t], n = barCount(t, v), unit = NVAL.find(x => x[1] === bot)[0], each = NVAL[v][1] / bot;
  return base(id, 'arts', { title: `${top}/${bot} in ${NVAL[v][0]} notes`, tag: 'Rhythm', prompt: `How many ${NVAL[v][0]} notes fill one bar of ${top}/${bot} time?`, ...four(id, n, [top, n * 2, n / 2, bot, top + bot, n + 2, n + 1, n * 4, n + 3].filter(x => Number.isInteger(x) && x > 0)),
    explain: `${n}. The signature ${top}/${bot} means ${top} ${unit} notes to the bar${each === 1 ? '' : `, and each ${unit} note lasts as long as ${each < 1 ? `half of one ${NVAL[v][0]} note` : `${each} ${NVAL[v][0]} notes`}`}.`, sources: [SRC_A.ts, SRC_A.nv] });
}
export const FEET = [['iambic', 2, 'iamb', 'unstressed, STRESSED', 'foot'], ['trochaic', 2, 'trochee', 'STRESSED, unstressed', 'tro'], ['dactylic', 3, 'dactyl', 'STRESSED, unstressed, unstressed', 'dac'], ['anapestic', 3, 'anapest', 'unstressed, unstressed, STRESSED', 'ana']];
export const METERS = [['dimeter', 2], ['trimeter', 3], ['tetrameter', 4], ['pentameter', 5], ['hexameter', 6], ['heptameter', 7]], LINES = [1, 4, 14];
function metreRound(id, f, m, l) {
  const F = FEET[f], M = METERS[m], L = LINES[l], n = F[1] * M[1] * L;
  return base(id, 'arts', { title: `${cap1(F[0])} ${M[0]}`, tag: 'Meter', prompt: L === 1 ? `How many syllables are in one strictly regular line of ${F[0]} ${M[0]}?` : `A ${L}-line poem keeps strictly to ${F[0]} ${M[0]}. How many syllables does it have in all?`,
    ...four(id, fmt(n), [fmt(M[1] * L), fmt((5 - F[1]) * M[1] * L), fmt(F[1] * (M[1] + 1) * L), fmt(F[1] * (M[1] - 1) * L), fmt(F[1] * (M[1] + 2) * L), fmt(F[1] * M[1] * L + L)]), hints: [`${cap1(M[0])} means ${M[1]} feet to the line.`],
    explain: `${fmt(n)}. ${cap1(M[0])} is ${M[1]} feet to the line, and ${an(F[2])} has ${F[1]} syllables (${F[3]}): ${M[1]} × ${F[1]} = ${M[1] * F[1]} a line${L > 1 ? `, times ${L} lines` : ''}.`, assumptions: 'A strictly regular line. Real verse often swaps a foot or drops a syllable.', sources: [SRC_A.metre, SRC_A[F[4]]] });
}
function footRound(id, f, rev) {
  const F = FEET[f];
  return base(id, 'arts', { title: `The ${F[2]}`, tag: 'Meter', prompt: rev ? `Which metrical foot goes: ${F[3]}?` : `Which stress pattern is ${an(F[2])}?`, ...four(id, rev ? cap1(F[2]) : cap1(F[3]), FEET.map(x => rev ? cap1(x[2]) : cap1(x[3]))),
    partsTitle: 'Four common feet', parts: FEET.map(x => ({ n: x[3], en: x[2] })), explain: `${cap1(F[2])}: ${F[3]}.`, sources: [SRC_A.foot, SRC_A.tro, SRC_A.dac, SRC_A.ana] });
}
const LV = ['00', '40', '80', 'C0', 'FF'], SETS = [], PERM = [[0, 1, 2], [0, 2, 1], [1, 0, 2], [1, 2, 0], [2, 0, 1], [2, 1, 0]];
for (let a = 0; a < 5; a++) for (let b = a + 1; b < 5; b++) for (let c = b + 1; c < 5; c++) SETS.push([a, b, c]);
export const hexCode = (s, p) => '#' + PERM[p].map(k => LV[SETS[s][k]]).join('');
function hexRound(id, s, p) {
  const code = hexCode(s, p), ch = PERM[p].map(k => parseInt(LV[SETS[s][k]], 16)), top = ['red', 'green', 'blue'][ch.indexOf(Math.max(...ch))];
  return base(id, 'arts', { title: 'A color by its code', tag: 'Color', figure: `<svg viewBox="0 0 320 110" role="img" aria-label="A swatch of one flat color"><rect width="320" height="110" fill="${code}"/></svg>`, prompt: 'Which hex code is this color?',
    ...four(id, code, PERM.map((x, k) => hexCode(s, k))), hints: [`Its strongest channel is ${top}.`], explain: `${code}. The digits come in three pairs: red, then green, then blue, each from 00 (none) to FF (255, full). Here red is ${ch[0]}, green ${ch[1]} and blue ${ch[2]}.`, sources: [SRC_A.web] });
}
const MIX = [['red and green', 'yellow'], ['green and blue', 'cyan'], ['red and blue', 'magenta'], ['red, green and blue', 'white']];
function mixRound(id, k, rev) {
  const M = MIX[k]; if (!M || (rev && k === 3)) return null;
  return base(id, 'arts', { title: rev ? `Making ${M[1]} light` : `${cap1(M[0])} light`, tag: 'Color', prompt: rev ? `On a screen, which lights at full strength add up to ${M[1]}?` : `On a screen, ${M[0]} light are added at full strength. What color do you see?`,
    ...four(id, rev ? cap1(M[0]) : cap1(M[1]), rev ? MIX.map(x => cap1(x[0])) : ['Yellow', 'Cyan', 'Magenta', 'White', 'Black']), explain: `${cap1(rev ? M[0] : M[1])}. Adding light: red and green give yellow, green and blue give cyan, red and blue give magenta, and all three give white.`, assumptions: 'Colored light adding together, as on a screen. Mixing paints works differently.', sources: [SRC_A.rgb] });
}
function paperRound(id, a, b) {
  const d = b - a, n = 2 ** d;
  return base(id, 'arts', { title: `A${b} into A${a}`, tag: 'Paper sizes', prompt: `How many A${b} sheets does it take to cover one A${a} sheet exactly?`, ...four(id, fmt(n), [fmt(2 * d), fmt(d * d), fmt(n / 2), fmt(n * 2), fmt(d + 1), fmt(n * 4), fmt(n + 2), fmt(n * 3)].filter(x => x !== '0' && x !== '0.5')), hints: ['Each size is the one before it cut in half.'],
    explain: `${fmt(n)}. Each step up in number halves the sheet, so ${d} step${d === 1 ? '' : 's'} means ${d === 1 ? 'one halving' : `${d} halvings`}: ${Array(d).fill(2).join(' × ')} = ${fmt(n)}.`, sources: [SRC_A.iso] });
}

/* ================================================================ Call the Experiment
   Each kind is a set-up, one change, and the outcome a stated rule gives. Variants are listed up front, so every one can be checked. */
const SRC_X = { pend: WP('Pendulum', 'Pendulum'), fall: WP('Free fall', 'Free_fall'), ohm: WP('Ohm’s law', 'Ohm%27s_law'), lever: WP('Lever', 'Lever'), inv: WP('Inverse-square law', 'Inverse-square_law'), buoy: WP('Buoyancy', 'Buoyancy'), boyle: WP('Boyle’s law', 'Boyle%27s_law'), charles: WP('Charles’s law', 'Charles%27s_law'),
  ke: WP('Kinetic energy', 'Kinetic_energy'), brake: WP('Braking distance', 'Braking_distance'), hooke: WP('Hooke’s law', 'Hooke%27s_law'), circ: WP('Series and parallel circuits', 'Series_and_parallel_circuits'), wave: WP('Wavelength', 'Wavelength'), press: WP('Pressure', 'Pressure'), kepler: WP('Kepler’s laws of planetary motion', 'Kepler%27s_laws_of_planetary_motion'), mix: WP('Richmann’s law', 'Richmann%27s_law') };
const times = k => k === 0.25 ? 'a quarter as' : k === 0.5 ? 'half as' : `${num(k)} times as`, grid = (...lists) => lists.reduce((acc, l) => acc.flatMap(a => l.map(x => [...a, x])), [[]]), tidy = v => Math.abs(v * 100 - Math.round(v * 100)) < 1e-9;
const U = (v, u) => `${num(+(+v).toFixed(4))} ${u}`;
export const EXPT = {
  pendL: { list: grid([1, 1.5, 2, 3], [4, 9, 16, 0.25]), make: ([T, k]) => ({ title: 'A longer pendulum', given: [['One full swing, to begin with', `${num(T)} s`]], prompt: `Make a pendulum’s string ${times(k)} long and set it swinging gently again. One full swing now takes…`, u: 's', right: T * Math.sqrt(k), wrong: [T * k, T, T / Math.sqrt(k), T * k * k],
    explain: `The time for a swing grows with the square root of the length, and the square root of ${num(k)} is ${num(Math.sqrt(k))}.`, assumptions: 'Small swings and no air resistance.', sources: [SRC_X.pend] }) },
  pendM: { list: grid([1, 1.5, 2, 3], [2, 3, 5, 10]), make: ([T, k]) => ({ title: 'A heavier pendulum', given: [['One full swing, to begin with', `${num(T)} s`]], prompt: `Swap the weight on the end of a pendulum for one ${k} times as heavy. Same string, same gentle push. One full swing now takes…`, u: 's', right: T, wrong: [T * k, T / k, T * Math.sqrt(k), T / Math.sqrt(k)],
    explain: 'The time for a swing does not depend on the weight on the end, only on the length of the string.', assumptions: 'Small swings and no air resistance.', sources: [SRC_X.pend] }) },
  fallH: { list: grid([1, 2, 3], [4, 9]), make: ([t, k]) => ({ title: 'A higher drop', given: [['The first drop', `${t} s to land`]], prompt: `Drop a ball, then drop it again from ${k} times the height. With no air in the way, the second fall takes…`, u: 's', right: t * Math.sqrt(k), wrong: [t * k, t, t * k * k, t * k / 2],
    explain: `The distance fallen grows as the square of the time, so ${k} times the height takes only ${num(Math.sqrt(k))} times as long.`, assumptions: 'No air resistance.', sources: [SRC_X.fall] }) },
  fallM: { list: grid([1, 2, 3], [2, 5, 10]), make: ([t, k]) => ({ title: 'A heavier ball', given: [['The first ball', `${t} s to land`]], prompt: `Drop a ball, then drop one ${k} times as heavy from the same height, with no air in the way. The heavier ball’s fall takes…`, u: 's', right: t, wrong: [t / k, t / Math.sqrt(k), t * k, t / 2 === t / k ? t / 4 : t / 2],
    explain: 'With no air resistance every object falls at the same rate, whatever its mass.', assumptions: 'No air resistance.', sources: [SRC_X.fall] }) },
  ohmR: { list: grid([6, 9, 12, 24], [2, 3, 4, 6], [2, 3, 4, 0.5]).filter(([V, R, k]) => tidy(V / R) && tidy(V / (k * R))), make: ([V, R, k]) => ({ title: 'A different resistor', given: [['Battery', `${V} V`], ['Resistor', `${R} Ω`], ['Current', U(V / R, 'A')]], prompt: `In this circuit, swap in a resistor of ${num(k * R)} Ω. The current is now…`, u: 'A', right: V / (k * R), wrong: [V / R * k, V / R, V / (k * k * R), V / R + k],
    explain: `Current is voltage divided by resistance: ${V} ÷ ${num(k * R)}.`, sources: [SRC_X.ohm] }) },
  ohmV: { list: grid([6, 9, 12], [2, 3, 4, 6], [2, 3, 0.5]).filter(([V, R, k]) => tidy(V / R) && tidy(V * k / R)), make: ([V, R, k]) => ({ title: 'A different battery', given: [['Battery', `${V} V`], ['Resistor', `${R} Ω`], ['Current', U(V / R, 'A')]], prompt: `In this circuit, swap in a ${num(V * k)} V battery and keep the resistor. The current is now…`, u: 'A', right: V * k / R, wrong: [V / R, V / (k * R), V * k * k / R, V / R + k],
    explain: `Current is voltage divided by resistance: ${num(V * k)} ÷ ${R}.`, sources: [SRC_X.ohm] }) },
  lever: { list: grid([20, 30, 40, 60], [1, 1.5, 2, 3], [15, 20, 30, 40, 60]).filter(([a, d, b]) => a !== b && a * d / b <= 6 && tidy(a * d / b * 4) && tidy(d * b / a)), make: ([a, d, b]) => ({ title: 'Balance the beam', given: [['Left side', `${a} kg, ${num(d)} m from the pivot`], ['Right side', `${b} kg`]], prompt: 'How far from the pivot must the right-hand weight sit for the beam to balance?', u: 'm', right: a * d / b, wrong: [d, d * b / a, a * d / b * 2, a * d / b / 2],
    explain: `The beam balances when weight times distance is the same on both sides: ${a} × ${num(d)} = ${num(a * d)}, and ${num(a * d)} ÷ ${b} gives the distance.`, assumptions: 'A rigid beam whose own weight can be ignored.', sources: [SRC_X.lever] }) },
  light: { list: grid([100, 200, 400, 900], [2, 3, 4, 5, 10, 0.5]).filter(([E, d]) => tidy(E / (d * d))), make: ([E, d]) => ({ title: 'Farther from the lamp', given: [['Light on the page, 1 m from the lamp', `${E} lux`]], prompt: `A lamp lights a page. Move the page to ${num(d)} m from the lamp. The light falling on it is now…`, u: 'lux', right: E / (d * d), wrong: [E / d, E, E * d, E / (d * d * d)],
    explain: `Light from a small source spreads over an area that grows with the square of the distance: ${num(d)} × ${num(d)} = ${num(d * d)}, and ${E} ÷ ${num(d * d)} gives the answer.`, assumptions: 'A small lamp shining equally in all directions, with no other light.', sources: [SRC_X.inv] }) },
  float: { list: grid([0.3, 0.45, 0.6, 0.75, 0.9], [1, 1.2, 1.5]).filter(([o, l]) => tidy(100 * o / l) && o / l !== 0.5), make: ([o, l]) => ({ title: 'How low it floats', given: [['The block', `${num(o)} g per cm³`], ['The liquid', `${num(l)} g per cm³`]], prompt: 'A block floats in a liquid. What share of the block sits below the surface?', u: '%', right: 100 * o / l, wrong: [100 * (1 - o / l), 50, 100, 100 * o / l / 2, 100 * o * l],
    explain: `A floating block pushes aside its own weight of liquid, so the share below the surface is its density divided by the liquid’s: ${num(o)} ÷ ${num(l)}.`, sources: [SRC_X.buoy] }) },
  boyle: { list: grid([100, 120, 150, 200], [20, 30, 60], [2, 3, 4, 0.5]).filter(([P, V, k]) => tidy(V / k)), make: ([P, V, k]) => ({ title: 'Squeeze the air', given: [['Air in the syringe, to begin with', `${V} mL at ${P} kPa`]], prompt: `Move the plunger of a sealed syringe until the air takes up ${num(V / k)} mL, keeping the temperature steady. The pressure is now…`, u: 'kPa', right: P * k, wrong: [P / k, P, P * k * k, P + k * 10],
    explain: `At a steady temperature, pressure times volume stays the same: ${P} × ${V} = ${fmt(P * V)}, and ${fmt(P * V)} ÷ ${num(V / k)} gives the new pressure.`, assumptions: 'A sealed amount of gas at constant temperature.', sources: [SRC_X.boyle] }) },
  charles: { list: [[2, 300, 450], [2, 300, 600], [3, 300, 400], [6, 250, 300], [3, 200, 300], [4, 400, 300], [6, 300, 250], [5, 300, 360], [2, 250, 500], [6, 400, 200], [4, 300, 375], [3, 400, 600]], make: ([V, a, b]) => ({ title: b > a ? 'Warm the balloon' : 'Cool the balloon', given: [['The balloon, to begin with', `${V} L at ${a} K`]], prompt: `${b > a ? 'Warm' : 'Cool'} a balloon to ${b} K at the same pressure. Its volume is now…`, u: 'L', right: V * b / a, wrong: [V * a / b, V, V * b * b / (a * a), V + (b - a) / 100],
    explain: `At a steady pressure, volume keeps step with the temperature counted in kelvins: ${V} × ${b} ÷ ${a}.`, assumptions: 'A sealed amount of gas at constant pressure.', sources: [SRC_X.charles] }) },
  brake: { list: grid([30, 40, 50, 60], [6, 8, 12, 16], [2, 3, 1.5]).filter(([v, d, k]) => tidy(d * k * k)), make: ([v, d, k]) => ({ title: 'Braking from a higher speed', given: [['First speed', `${v} km/h`], ['Distance to stop once the brakes are on', `${d} m`]], prompt: `A car brakes to a stop. From ${num(v * k)} km/h, with the same braking force, the stopping distance becomes…`, u: 'm', right: d * k * k, wrong: [d * k, d, d * k * k * k, d * k * k / 2],
    explain: `The energy of motion grows with the square of the speed, and the brakes shed it at the same rate per meter: ${num(k)} times the speed needs ${num(k * k)} times the distance.`, assumptions: 'The same steady braking force. The distance covered before the driver reacts is left out.', sources: [SRC_X.ke, SRC_X.brake] }) },
  spring: { list: grid([2, 3, 4, 5], [100, 200], [2, 3, 4, 1.5, 0.5]), make: ([x, m, k]) => ({ title: 'More weight on the spring', given: [['First load', `${m} g`], ['The spring stretches', `${x} cm`]], prompt: `A load hangs from a spring. Hang ${num(m * k)} g on the same spring instead. It now stretches…`, u: 'cm', right: x * k, wrong: [x * k * k, x, x * Math.sqrt(k), x + k],
    explain: `The stretch of a spring is proportional to the load: ${num(k)} times the load gives ${num(k)} times the stretch.`, assumptions: 'The spring stays within its elastic range.', sources: [SRC_X.hooke] }) },
  resist: { list: grid([[6, 3], [6, 6], [12, 6], [12, 4], [10, 10], [20, 5], [30, 6], [4, 4], [8, 8], [12, 12], [30, 15], [20, 20], [6, 2], [9, 18]], ['s', 'p']), make: ([[a, b], kind]) => ({ title: kind === 's' ? 'Resistors in series' : 'Resistors in parallel', given: [['Two resistors', `${a} Ω and ${b} Ω`]], prompt: kind === 's' ? 'Wire these two resistors in series, one after the other. Their combined resistance is…' : 'Wire these two resistors in parallel, side by side. Their combined resistance is…', u: 'Ω',
    right: kind === 's' ? a + b : a * b / (a + b), wrong: [kind === 's' ? a * b / (a + b) : a + b, Math.max(a, b), (a + b) / 2 === (kind === 's' ? a + b : a * b / (a + b)) ? a * b : (a + b) / 2, Math.abs(a - b) || a * 2, a * b],
    explain: kind === 's' ? `In series the resistances add: ${a} + ${b}.` : `In parallel the current has two paths, and the total is less than either resistor: 1 ÷ (1/${a} + 1/${b}).`, sources: [SRC_X.circ] }) },
  wave: { list: grid([[340, 170], [340, 85], [300, 100], [12, 2], [6, 3], [1500, 500], [20, 4], [340, 680]], [2, 4, 0.5]), make: ([[v, f], k]) => ({ title: 'Change the pitch', given: [['Wave speed', `${fmt(v)} m/s`], ['Frequency', `${f} Hz`], ['Wavelength', U(v / f, 'm')]], prompt: `Change this wave’s frequency to ${num(f * k)} Hz at the same speed. The wavelength is now…`, u: 'm', right: v / (f * k), wrong: [v / f * k, v / f, v / (f * k * k), v / f * k * k],
    explain: `Wavelength is the wave’s speed divided by its frequency: ${fmt(v)} ÷ ${num(f * k)}.`, sources: [SRC_X.wave] }) },
  press: { list: grid([[60, 3], [100, 5], [120, 4], [200, 10], [90, 6], [240, 8]], [2, 4, 10, 0.5]).filter(([[F, A], k]) => tidy(F / (A * k))), make: ([[F, A], k]) => ({ title: 'Spread the force', given: [['Force', `${F} N`], ['Area it presses on', `${A} cm²`], ['Pressure', U(F / A, 'N per cm²')]], prompt: `A force presses on a surface. Put the same force on ${num(A * k)} cm². The pressure is now…`, u: 'N per cm²', right: F / (A * k), wrong: [F / A * k, F / A, F / (A * k * k), F * A * k / 100],
    explain: `Pressure is force divided by area: ${F} ÷ ${num(A * k)}.`, sources: [SRC_X.press] }) },
  kepler: { list: grid([1, 2, 3, 5], [4, 9, 0.25]), make: ([T, k]) => ({ title: 'A moon farther out', given: [['The inner moon', `one orbit every ${T} day${T === 1 ? '' : 's'}`]], prompt: `Two moons circle one planet. The second is ${times(k)} far out as the inner one. One orbit takes the second moon…`, u: 'days', right: T * Math.pow(k, 1.5), wrong: [T * k, T * k * k, T * Math.sqrt(k), T],
    explain: `The square of the orbit time is proportional to the cube of the orbit’s size. ${cap1(times(k))} far means ${num(k)} cubed, ${num(k * k * k)}, and the square root of that is ${num(Math.pow(k, 1.5))}.`, assumptions: 'Circular orbits around the same planet.', sources: [SRC_X.kepler] }) },
  mix: { list: grid([100, 200, 300], [20, 30, 40], [100, 200, 300], [60, 80, 90]).filter(([m1, t1, m2, t2]) => m1 !== m2 && tidy((m1 * t1 + m2 * t2) / (m1 + m2))), make: ([m1, t1, m2, t2]) => ({ title: 'Two cups of water', given: [['Cup A', `${m1} g of water at ${t1} °C`], ['Cup B', `${m2} g of water at ${t2} °C`]], prompt: 'Pour these two cups of water together and stir. With no heat lost, the water settles at…', u: '°C', right: (m1 * t1 + m2 * t2) / (m1 + m2), wrong: [(t1 + t2) / 2, (m2 * t1 + m1 * t2) / (m1 + m2), t2, t1],
    explain: `The mixture settles at the average of the two temperatures weighted by the amounts: (${m1} × ${t1} + ${m2} × ${t2}) ÷ ${m1 + m2}.`, assumptions: 'No heat is lost to the cups or the air.', sources: [SRC_X.mix] }) },
};
function expRound(id, tpl, n) {
  const T = EXPT[tpl], p = T && T.list[n]; if (!p) return null; const o = T.make(p), f = v => U(v, o.u).replace(' %', '%'), right = f(o.right), wrong = [...new Set(o.wrong.filter(v => isFinite(v) && v > 0).map(f))].filter(w => w !== right); if (wrong.length < 3) return null;
  return base(id, 'exp', { title: o.title, tag: 'Change one thing', given: o.given, prompt: o.prompt, ...four(id, right, wrong), explain: `${right}. ${o.explain}`, assumptions: o.assumptions, sources: o.sources });
}

/* ---- codes and ciphers (Language Detective), time zones (Restless Earth), heads of state (Big Ideas): added December 9, 2026.
   The cipher and binary questions are arithmetic on rules read on the cited pages; the offsets and the list of states were read there. */
const SRC_CAESAR = WP('Caesar cipher', 'Caesar_cipher'), SRC_ATBASH = WP('Atbash', 'Atbash'), SRC_BIN = WP('Binary number', 'Binary_number'), SRC_UTC = WP('List of UTC offsets', 'List_of_UTC_offsets'), SRC_GOV = WP('List of countries by system of government', 'List_of_countries_by_system_of_government');
const andJoin = a => a.length < 2 ? a.join('') : `${a.slice(0, -1).join(', ')} and ${a[a.length - 1]}`;
// forty everyday words in ten groups of four that share a first letter, so one decoded letter is never enough to pick the answer
export const CWORDS = ['STONE', 'STORM', 'SHIPS', 'SMILE', 'BREAD', 'BRICK', 'BEACH', 'BLOOM', 'CLOUD', 'CHAIR', 'CRANE', 'COAST', 'TIGER', 'TRAIN', 'TOWER', 'TABLE', 'PLANT', 'PEARL', 'PIANO', 'PRISM', 'MAPLE', 'MOUSE', 'MONTH', 'MUSIC', 'GRAPE', 'GLOBE', 'GHOST', 'GIANT', 'RIVER', 'ROBIN', 'RADIO', 'ROYAL', 'LEMON', 'LIGHT', 'LUNCH', 'LASER', 'HOUSE', 'HONEY', 'HEART', 'HORSE'];
export const CSHIFT = [1, 2, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13];
export const caesar = (w, s) => [...w].map(c => String.fromCharCode((c.charCodeAt(0) - 65 + s + 26) % 26 + 65)).join('');
export const atbash = w => [...w].map(c => String.fromCharCode(155 - c.charCodeAt(0))).join('');
const cipherRound = (id, w, code, o) => { const word = CWORDS[w], g = w - w % 4, opts = shuffle(CWORDS.slice(g, g + 4), seeded(id));
  return base(id, 'lang', { title: o.title, tag: 'Ciphers', shows: o.shows, ev: [{ n: code, en: 'the message' }, { n: o.key, en: o.rule }], prompt: 'What does the message say?', choices: opts.map(t => ({ t })), correct: opts.indexOf(word),
    hints: [o.hint, `The second letter, ${code[1]}, stands for ${word[1]}.`], partsTitle: 'Letter by letter', parts: [...word].map((c, i) => ({ n: code[i], en: c })), explain: `${word}. ${o.why} ${[...word].join(', ')}.`, sources: [o.src] }); };
function csrRound(id, w, s) { // read a word whose letters were all moved the same number of places
  if (!CWORDS[w] || !CSHIFT.includes(s)) return null; const code = caesar(CWORDS[w], s), n = plural(s, 'place');
  return cipherRound(id, w, code, { title: 'A Caesar cipher', shows: 'Cipher: Caesar', key: `Shift ${s}`, rule: `the rule: every letter was moved ${n} along the alphabet, and after Z comes A again`, hint: `To read it, move each letter ${n} back.`, why: `Moving each letter of ${code} back ${n} gives`, src: SRC_CAESAR });
}
function atbRound(id, w) { // read a word written in Atbash
  if (!CWORDS[w]) return null; const code = atbash(CWORDS[w]);
  return cipherRound(id, w, code, { title: 'An Atbash cipher', shows: 'Cipher: Atbash', key: 'A ↔ Z', rule: 'the rule: B ↔ Y, C ↔ X, and so on through the alphabet', hint: 'A letter that is third from the end stands for the third letter of the alphabet.', why: `Swapping each letter of ${code} for the one the same distance from the other end of the alphabet gives`, src: SRC_ATBASH });
}
export const BIN_N = Array.from({ length: 55 }, (_, i) => i + 9).filter(n => n !== 37 && n !== 16 && n !== 32); // 37 is asked in a written question; 16 and 32 have a single 1
function binRound(id, dir, n) { // dir 0: read a binary number. dir 1: write a number in binary
  if (!BIN_N.includes(n) || dir > 1) return null; const b = n.toString(2), len = b.length, rev = parseInt([...b].reverse().join(''), 2), places = [...b].map((c, i) => c === '1' ? 2 ** (len - 1 - i) : 0).filter(Boolean);
  const wrong = shuffle([...new Set([rev, n ^ 1, n ^ 2, n ^ 4, n ^ 8])].filter(x => x !== n && x.toString(2).length === len), seeded(id)).slice(0, 3); if (wrong.length < 3) return null;
  const vals = [n, ...wrong].sort((x, y) => x - y), show = x => dir ? x.toString(2) : String(x), ev = [{ n: '32 16 8 4 2 1', en: 'what each place is worth, left to right' }, { n: '101 = 5', en: 'an example: 4 + 0 + 1' }], sum = places.join(' + ');
  return base(id, 'lang', { title: dir ? 'Writing a number in binary' : 'Reading a binary number', tag: 'Computer codes', shows: 'Number system: binary', ev, prompt: dir ? `How is the number ${n} written in binary?` : `What is the binary number ${b} in ordinary numbers?`, choices: vals.map(x => ({ t: show(x) })), correct: vals.indexOf(n),
    hints: dir ? [`Start with the largest place value that fits into ${n}: it is ${places[0]}.`, `${n} = ${sum}.`] : ['Add up the place values wherever there is a 1.', `There ${places.length === 1 ? 'is a 1 in the place' : 'are 1s in the places'} worth ${andJoin(places)}.`],
    partsTitle: 'The sum', parts: [{ n: b, en: sum }, { n: sum, en: String(n) }], explain: dir ? `${b}. ${n} is ${sum}, so there is a 1 in ${places.length === 1 ? 'that place' : 'each of those places'} and a 0 in every other.` : `${n}. There ${places.length === 1 ? 'is a 1 in the place' : 'are 1s in the places'} worth ${andJoin(places)}${places.length > 1 ? `, and ${sum} = ${n}` : ''}.`, sources: [SRC_BIN] });
}
// minutes ahead of UTC, as listed on the cited page. The questions state both settings, so nothing rests on the reader knowing them
export const ZONES = [['Japan', 540], ['South Korea', 540], ['China', 480], ['Singapore', 480], ['Kathmandu', 345], ['Kenya', 180], ['Iceland', 0], ['Argentina', -180], ['Colombia', -300], ['Peru', -300], ['Honolulu', -600]];
export const TZ_HOURS = [6, 9, 12, 15, 18, 21], TZ_DAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];
export const utcText = m => `UTC${m < 0 ? '−' : '+'}${Math.floor(Math.abs(m) / 60)}${Math.abs(m) % 60 ? ':' + String(Math.abs(m) % 60).padStart(2, '0') : ''}`;
export const clockText = m => { const h = Math.floor(m / 60), mm = m % 60; return h === 12 && !mm ? '12 noon' : `${h % 12 || 12}${mm ? ':' + String(mm).padStart(2, '0') : ''} ${h < 12 ? 'a.m.' : 'p.m.'}`; };
function tzdRound(id, i, j, k) { // the time in one place, given the time in another and both settings
  const A = ZONES[k < 6 ? i : j], B = ZONES[k < 6 ? j : i]; if (!A || !B || A[1] === B[1] || k > 11) return null;
  const start = TZ_HOURS[k % 6] * 60, d0 = (i + j + k) % 7, diff = B[1] - A[1], gap = Math.abs(diff), day = d => TZ_DAYS[((d0 + d) % 7 + 7) % 7];
  const at = (x, shift = 0) => { const t = start + x, m = ((t % 1440) + 1440) % 1440; return m === 0 ? null : `${clockText(m)} on ${day(Math.floor(t / 1440) + shift)}`; };
  const right = at(diff), turn = Math.floor((start + diff) / 1440), slip = Math.abs(Math.abs(B[1]) - Math.abs(A[1])), badGap = slip && slip !== gap ? slip : gap + 60;
  // wrong answers: the gap applied the wrong way, the right time on the wrong day, and a gap worked out wrongly
  const wrong = [...new Set([at(-diff), at(diff, turn ? -turn : Math.sign(diff)), at(Math.sign(diff) * badGap), at(diff + 60), at(diff - 60)])].filter(x => x && x !== right).slice(0, 3); if (!right || wrong.length < 3) return null;
  const opts = shuffle([right, ...wrong], seeded(id)), gapText = plural(Math.floor(gap / 60), 'hour') + (gap % 60 ? ` ${gap % 60} minutes` : ''), way = diff > 0 ? 'ahead of' : 'behind';
  return base(id, 'earth', { title: 'A time difference', tag: 'Time zones', prompt: `Clocks in ${A[0]} are set to ${utcText(A[1])}, and clocks in ${B[0]} to ${utcText(B[1])}. When it is ${clockText(start)} on ${day(0)} in ${A[0]}, what time is it in ${B[0]}?`,
    choices: opts.map(t => ({ t })), correct: opts.indexOf(right), hints: ['Work out how far apart the two settings are.', `Clocks in ${B[0]} are ${gapText} ${way} clocks in ${A[0]}.`],
    partsTitle: 'The sum', parts: [{ n: 'The gap', en: gapText }, { n: `${B[0]} is`, en: diff > 0 ? 'ahead' : 'behind' }, { n: `In ${B[0]}`, en: right }],
    explain: `${right}. Clocks in ${B[0]} are ${gapText} ${way} clocks in ${A[0]}${turn ? `, which carries the time into ${turn > 0 ? 'the next day' : 'the day before'}` : ''}.`, sources: [SRC_UTC] });
}
export const STATES = [['Japan', 1], ['Spain', 1], ['Sweden', 1], ['Norway', 1], ['Thailand', 1], ['the Netherlands', 1], ['Denmark', 1], ['the United Kingdom', 1], ['Canada', 1], ['Australia', 1], ['Brazil', 0], ['South Korea', 0], ['Mexico', 0], ['Switzerland', 0], ['the United States', 0]];
function govRound(id, ix) {
  const items = ix.map(i => ({ t: cap1(STATES[i][0]), b: STATES[i][1] ? 0 : 1, v: STATES[i][1] ? 'a constitutional monarchy' : 'a republic' })); if (!twoSided(items)) return null; const mon = ix.filter(i => STATES[i][1]), rep = ix.filter(i => !STATES[i][1]);
  return sorting(id, 'ideas', { title: 'Monarchies and republics', tag: 'Government', prompt: 'A monarchy has a king, queen or emperor as its head of state. A republic does not. Which is each of these countries?', bins: ['Monarchy', 'Republic'], short: ['Monarchy', 'Republic'], items,
    hints: [`${mon.length} of the five ${mon.length === 1 ? 'is a monarchy' : 'are monarchies'}.`, `${cap1(STATES[mon[0]][0])} is a monarchy.`], explain: `${mon.length === 1 ? 'The monarchy' : 'Monarchies'}: ${andJoin(mon.map(i => STATES[i][0]))}. ${rep.length === 1 ? 'The republic' : 'Republics'}: ${andJoin(rep.map(i => STATES[i][0]))}.`, sources: [SRC_GOV] });
}

/* ================================================================ the register: ids, lists and counts */
export const FAMILY = { exo: 'lang', exol: 'lang', day: 'lang', mon: 'lang', script: 'lang', first: 'hist', era4: 'hist', gap: 'hist', year: 'hist', bwf: 'built', bwo: 'built', bwm: 'built', elc: 'matter', elo: 'matter', elm: 'matter', elx: 'matter', gdr: 'ideas', gdm: 'ideas', gdd: 'ideas', cmp: 'ideas', phf: 'ideas', pho: 'ideas', phs: 'ideas', flg: 'world', flw: 'world', brs: 'world', crs: 'world', olf: 'world', olo: 'world', olm: 'world', csr: 'lang', atb: 'lang', bin: 'lang', tzd: 'earth', gov: 'ideas', ord4: 'hist', evs: 'hist', evm: 'hist', exom: 'lang', plo: 'sky', pls: 'sky', mohso: 'earth', mohss: 'earth', sun: 'earth', sun4: 'earth', dayl: 'earth', solar: 'earth', pl: 'sky', pl4: 'sky', plx: 'sky', mohs: 'earth', mohs4: 'earth', quake: 'earth',
  codon: 'life', aa: 'life', dna: 'life', charg: 'life', abo: 'life', don: 'life', rec: 'life', punn: 'life', vent: 'life', card: 'life', mag: 'life', grow: 'life', hw: 'life',
  key: 'arts', deg: 'arts', degm: 'arts', iv: 'arts', semi: 'arts', triad: 'arts', beat: 'arts', bar: 'arts', metre: 'arts', foot: 'arts', hex: 'arts', mixl: 'arts', paper: 'arts', exp: 'exp', ...Object.fromEntries(LOGIC.map(k => [k, 'logic'])) };
const range = n => Array.from({ length: n }, (_, i) => i), pairs = n => range(n).flatMap(i => range(n).filter(j => j > i).map(j => [i, j])), quads = n => { const out = []; for (let a = 0; a < n; a++) for (let b = a + 1; b < n; b++) for (let c = b + 1; c < n; c++) for (let d = c + 1; d < n; d++) out.push([a, b, c, d]); return out; };
// every id of a family, in a fixed order. The two families too large to list (era4, sun4) are drawn at random instead.
const LISTS = {
  elc: () => ELEMENTS.flatMap((e, i) => range(5).map(k => `q:elc:${i}:${k}`)), elo: () => quads(EL_COMMON.length).map(x => `q:elo:${x.map(k => EL_COMMON[k]).join(':')}`), elm: () => quads(EL_COMMON.length).map(x => `q:elm:${x.map(k => EL_COMMON[k]).join(':')}`),
  gdr: () => GODS.flatMap((g, i) => range(6).map(k => `q:gdr:${i}:${k}`)), gdm: () => quads(GODS.length).map(x => `q:gdm:${x.join(':')}`), gdd: () => quads(GOD_REALM.length).map(x => `q:gdd:${x.map(k => GOD_REALM[k]).join(':')}`),
  cmp: () => CMP_R.flatMap(r => CMP_N.map(n => `q:cmp:${r}:${n}`)), phf: () => pairs(THINKERS.length).map(p => `q:phf:${p.join(':')}`), pho: () => quads(THINKERS.length).map(x => `q:pho:${x.join(':')}`),
  flg: () => FLAGS.flatMap((f, t) => pairs(FLAGS.length).filter(p => !p.includes(t)).map(p => `q:flg:${t}:${p.join(':')}`)), flw: () => FLAGS.flatMap((f, t) => range(6).map(k => `q:flw:${t}:${k}`)), brs: () => quints(BERRIES.length).map(x => `q:brs:${x.join(':')}`),
  olf: () => pairs(HOSTS.length).map(p => `q:olf:${p.join(':')}`), olo: () => quads(HOSTS.length).map(x => `q:olo:${x.join(':')}`), olm: () => quads(HOSTS.length).map(x => `q:olm:${x.join(':')}`),
  csr: () => CWORDS.flatMap((w, i) => CSHIFT.map(k => `q:csr:${i}:${k}`)), atb: () => CWORDS.map((w, i) => `q:atb:${i}`), bin: () => [0, 1].flatMap(d => BIN_N.map(n => `q:bin:${d}:${n}`)),
  tzd: () => pairs(ZONES.length).filter(([i, j]) => ZONES[i][1] !== ZONES[j][1]).flatMap(p => range(12).map(k => `q:tzd:${p.join(':')}:${k}`)), gov: () => quints(STATES.length).map(x => `q:gov:${x.join(':')}`),
  ...Object.fromEntries(LOGIC.map(k => [k, () => logicIds(k)])),
  exo: () => EXL.flatMap(l => EXIDX[l].map(i => `q:exo:${l}:${i}`)), exol: () => EXO.flatMap((r, i) => Object.keys(r[1]).filter(EXOL).map(l => `q:exol:${i}:${l}`)),
  day: () => Object.keys(WORDS.days).flatMap(l => range(7).map(k => `q:day:${l}:${k}`)), mon: () => Object.keys(WORDS.months).flatMap(l => range(12).map(k => `q:mon:${l}:${k}`)), script: () => WORDS.own.map((o, i) => `q:script:${i}`),
  first: () => pairs(EV.length).filter(([i, j]) => firstOK(i, j)).map(p => `q:first:${p.join(':')}`), gap: () => pairs(EV.length).filter(([i, j]) => gapOK(i, j)).map(p => `q:gap:${p.join(':')}`), year: () => EV.map((e, i) => `q:year:${i}`),
  sun: () => CITIES.flatMap((c, i) => [0, 1, 2].map(s => `q:sun:${i}:${s}`)), dayl: () => CITIES.flatMap((c, i) => [0, 1].map(s => `q:dayl:${i}:${s}`)), solar: () => pairs(CITIES.length).filter(([i, j]) => solarOK(CITIES[i], CITIES[j])).map(p => `q:solar:${p.join(':')}`),
  pl: () => PROPS.flatMap((P, p) => pairs(8).filter(([i, j]) => plOK(p, i, j)).map(x => `q:pl:${p}:${x.join(':')}`)), bwf: () => pairs(WORKS.length).map(p => `q:bwf:${p.join(':')}`), bwo: () => quads(WORKS.length).map(x => `q:bwo:${x.join(':')}`), bwm: () => quads(WORKS.length).map(x => `q:bwm:${x.join(':')}`), plo: () => PROPS.flatMap((P, p) => quads(8).map(x => `q:plo:${p}:${x.join(':')}`)), pls: () => PROPS.flatMap((P, p) => quints(8).map(x => `q:pls:${p}:${x.join(':')}`)), mohss: () => range(10).flatMap(ref => quints(10).map(x => `q:mohss:${ref}:${x.join(':')}`)), mohso: () => quads(10).map(x => `q:mohso:${x.join(':')}`), pl4: () => PROPS.flatMap((P, p) => quads(8).map(x => `q:pl4:${p}:${x.join(':')}`)),
  plx: () => [...range(8).filter(i => i !== 2).flatMap(i => [`q:plx:w:${i}`, `q:plx:y:${i}`]), ...range(8).map(i => `q:plx:l:${i}`)], mohs: () => pairs(10).map(p => `q:mohs:${p.join(':')}`), mohs4: () => quads(10).map(x => `q:mohs4:${x.join(':')}`),
  quake: () => [4, 5, 6, 7, 8].flatMap(a => [1, 2, 3].filter(d => a + d <= 9).flatMap(d => ['a', 'e'].map(k => `q:quake:${a}:${a + d}:${k}`))),
  codon: () => range(64).map(i => `q:codon:${i}`), aa: () => AAK.map((x, k) => `q:aa:${k}`), dna: () => range(4096).filter(dnaOK).map(n => `q:dna:${n}`), charg: () => range(31).map(k => `q:charg:${k + 10}`),
  abo: () => range(6).flatMap(i => range(6).filter(j => j >= i).flatMap(j => range(4).map(t => `q:abo:${i}:${j}:${t}`))), don: () => range(8).flatMap(r => range(8).map(d => `q:don:${r}:${d}`)), rec: () => range(8).flatMap(r => range(8).map(d => `q:rec:${r}:${d}`)),
  punn: () => range(3).flatMap(i => range(3).filter(j => j >= i).flatMap(j => range(3).map(k => `q:punn:${i}:${j}:${k}`))), vent: () => VENT.map((v, n) => `q:vent:${n}`), card: () => CARD.map((v, n) => `q:card:${n}`), mag: () => MAG.map((v, n) => `q:mag:${n}`), grow: () => GROW.map((v, n) => `q:grow:${n}`), hw: () => HW.map((v, n) => `q:hw:${n}`),
  key: () => range(15).flatMap(i => [0, 1, 2].map(k => `q:key:${i}:${k}`)), deg: () => range(15).flatMap(i => [2, 3, 4, 5, 6, 7].map(n => `q:deg:${i}:${n}`)), degm: () => range(15).flatMap(i => [2, 3, 4, 5, 6, 7].map(n => `q:degm:${i}:${n}`)),
  iv: () => range(12).flatMap(r => range(10).map(k => `q:iv:${r}:${k}`)), semi: () => range(7).flatMap(a => range(7).filter(b => b !== a).map(b => `q:semi:${a}:${b}`)), triad: () => range(12).filter(triadOK).flatMap(r => range(4).map(q => `q:triad:${r}:${q}`)),
  beat: () => { const out = []; for (let a = 0; a < 8; a++) for (let b = a; b < 8; b++) for (let c = b; c < 8; c++) out.push(`q:beat:${a}:${b}:${c}`); return out; }, bar: () => range(TSIG.length).flatMap(t => range(4).filter(v => Number.isInteger(barCount(t, v)) && barCount(t, v) >= 1).map(v => `q:bar:${t}:${v}`)),
  metre: () => range(4).flatMap(f => range(6).flatMap(m => range(3).map(l => `q:metre:${f}:${m}:${l}`))), foot: () => range(4).flatMap(f => [`q:foot:${f}:0`, `q:foot:${f}:1`]), hex: () => range(10).flatMap(s => range(6).map(p => `q:hex:${s}:${p}`)), mixl: () => [...range(4).map(k => `q:mixl:${k}:0`), ...range(3).map(k => `q:mixl:${k}:1`)],
  paper: () => pairs(9).map(p => `q:paper:${p.join(':')}`), exp: () => Object.keys(EXPT).flatMap(t => EXPT[t].list.map((p, n) => `q:exp:${t}:${n}`)),
};
const CACHE = {};
export const moreList = fam => LISTS[fam] ? (CACHE[fam] ||= LISTS[fam]().filter(id => moreRound(id))) : null;
export function moreRound(id) {
  const [q, kind, ...v] = String(id).split(':'), [a, b, c, d] = v, N = v.map(Number), n = CITIES.length, E = EV.length;
  if (q !== 'q' || !FAMILY[kind]) return null;
  if (LOGIC.includes(kind)) return logicRound(id);
  switch (kind) {
    case 'exo': return v.length === 2 && EXIDX[a] && int(b) ? exoRound(id, a, +b) : null;
    case 'exol': return v.length === 2 && int(a) && EXO[+a] ? exolRound(id, +a, b) : null;
    case 'day': case 'mon': return v.length === 2 && int(b) ? calRound(id, kind, a, +b) : null;
    case 'script': return v.length === 1 && int(a) ? scriptRound(id, +a) : null;
    case 'first': return v.length === 2 && sortedIdx(v, E) && firstOK(N[0], N[1]) ? firstRound(id, N[0], N[1]) : null;
    case 'era4': return v.length === 4 && sortedIdx(v, E) ? era4Round(id, N) : null;
    case 'ord4': return v.length === 4 && sortedIdx(v, E) ? ord4Round(id, N) : null;
    case 'elc': return v.length === 2 && v.every(int) && N[0] < ELEMENTS.length ? elcRound(id, N[0], N[1]) : null;
    case 'elo': return v.length === 4 && sortedIdx(v, ELEMENTS.length) ? eloRound(id, N) : null;
    case 'elm': return v.length === 4 && sortedIdx(v, ELEMENTS.length) ? elmRound(id, N) : null;
    case 'elx': return v.length === 5 && sortedIdx(v, ELEMENTS.length) ? elxRound(id, N) : null;
    case 'gdr': return v.length === 2 && v.every(int) && N[0] < GODS.length ? gdrRound(id, N[0], N[1]) : null;
    case 'gdm': return v.length === 4 && sortedIdx(v, GODS.length) ? gdmRound(id, N) : null;
    case 'gdd': return v.length === 4 && sortedIdx(v, GODS.length) ? gddRound(id, N) : null;
    case 'cmp': return v.length === 2 && v.every(int) ? cmpRound(id, N[0], N[1]) : null;
    case 'phf': return v.length === 2 && sortedIdx(v, THINKERS.length) ? phfRound(id, N[0], N[1]) : null;
    case 'pho': return v.length === 4 && sortedIdx(v, THINKERS.length) ? phoRound(id, N) : null;
    case 'phs': return v.length === 6 && int(a) && sortedIdx(v.slice(1), THINKERS.length) ? phsRound(id, +a, N.slice(1)) : null;
    case 'flg': return v.length === 3 && v.every(int) && N.every(k => k < FLAGS.length) ? flgRound(id, N[0], N[1], N[2]) : null;
    case 'flw': return v.length === 2 && v.every(int) && N[0] < FLAGS.length ? flwRound(id, N[0], N[1]) : null;
    case 'brs': return v.length === 5 && sortedIdx(v, BERRIES.length) ? brsRound(id, N) : null;
    case 'crs': return v.length === 5 && sortedIdx(v, CROPS.length) ? crsRound(id, N) : null;
    case 'olf': return v.length === 2 && sortedIdx(v, HOSTS.length) ? olfRound(id, N[0], N[1]) : null;
    case 'olo': return v.length === 4 && sortedIdx(v, HOSTS.length) ? oloRound(id, N) : null;
    case 'olm': return v.length === 4 && sortedIdx(v, HOSTS.length) ? olmRound(id, N) : null;
    case 'csr': return v.length === 2 && v.every(int) ? csrRound(id, N[0], N[1]) : null;
    case 'atb': return v.length === 1 && int(a) ? atbRound(id, +a) : null;
    case 'bin': return v.length === 2 && v.every(int) ? binRound(id, N[0], N[1]) : null;
    case 'tzd': return v.length === 3 && v.every(int) && N[0] < N[1] ? tzdRound(id, N[0], N[1], N[2]) : null;
    case 'gov': return v.length === 5 && sortedIdx(v, STATES.length) ? govRound(id, N) : null;
    case 'bwf': return v.length === 2 && sortedIdx(v, WORKS.length) ? bwfRound(id, N[0], N[1]) : null;
    case 'bwo': return v.length === 4 && sortedIdx(v, WORKS.length) ? bwoRound(id, N) : null;
    case 'bwm': return v.length === 4 && sortedIdx(v, WORKS.length) ? bwmRound(id, N) : null;
    case 'evm': return v.length === 4 && sortedIdx(v, E) ? evmRound(id, N) : null;
    case 'evs': return v.length === 6 && int(a) && sortedIdx(v.slice(1), E) ? evsRound(id, +a, N.slice(1)) : null;
    case 'exom': return v.length === 5 && EXM[a] && sortedIdx(v.slice(1), EXO.length) ? exomRound(id, a, N.slice(1)) : null;
    case 'pls': return v.length === 6 && int(a) && sortedIdx(v.slice(1), 8) ? plsRound(id, +a, N.slice(1)) : null;
    case 'mohss': return v.length === 6 && int(a) && sortedIdx(v.slice(1), 10) ? mohssRound(id, +a, N.slice(1)) : null;
    case 'plo': return v.length === 5 && int(a) && sortedIdx(v.slice(1), 8) ? ploRound(id, +a, N.slice(1)) : null;
    case 'mohso': return v.length === 4 && sortedIdx(v, 10) ? mohsoRound(id, N) : null;
    case 'gap': return v.length === 2 && sortedIdx(v, E) && gapOK(N[0], N[1]) ? gapRound(id, N[0], N[1]) : null;
    case 'year': return v.length === 1 && int(a) && +a < E ? yearRound(id, +a) : null;
    case 'sun': return v.length === 2 && int(a) && int(b) ? sunRound(id, +a, +b) : null;
    case 'sun4': return v.length === 5 && int(a) && +a < 3 && sortedIdx(v.slice(1), n) ? sun4Round(id, +a, N.slice(1)) : null;
    case 'dayl': return v.length === 2 && int(a) && int(b) ? daylRound(id, +a, +b) : null;
    case 'solar': return v.length === 2 && sortedIdx(v, n) && solarOK(CITIES[N[0]], CITIES[N[1]]) ? solarRound(id, N[0], N[1]) : null;
    case 'pl': return v.length === 3 && int(a) && PROPS[+a] && sortedIdx(v.slice(1), 8) && plOK(+a, N[1], N[2]) ? plRound(id, +a, N[1], N[2]) : null;
    case 'pl4': return v.length === 5 && int(a) && sortedIdx(v.slice(1), 8) ? pl4Round(id, +a, N.slice(1)) : null;
    case 'plx': return v.length === 2 && int(b) ? plxRound(id, a, +b) : null;
    case 'mohs': return v.length === 2 && sortedIdx(v, 10) ? mohsRound(id, N[0], N[1]) : null;
    case 'mohs4': return v.length === 4 && sortedIdx(v, 10) ? mohs4Round(id, N) : null;
    case 'quake': return v.length === 3 && int(a) && int(b) ? quakeRound(id, +a, +b, c) : null;
    case 'codon': return v.length === 1 && int(a) && +a < 64 ? codonRound(id, +a) : null;
    case 'aa': return v.length === 1 && int(a) && +a < AAK.length ? aaRound(id, +a) : null;
    case 'dna': return v.length === 1 && int(a) && +a < 4096 && dnaOK(+a) ? dnaRound(id, +a) : null;
    case 'charg': return v.length === 1 && int(a) && +a >= 10 && +a <= 40 ? chargRound(id, +a) : null;
    case 'abo': return v.length === 3 && v.every(int) && N[0] <= N[1] && N[1] < 6 && N[2] < 4 ? aboRound(id, N[0], N[1], N[2]) : null;
    case 'don': case 'rec': return v.length === 2 && v.every(int) && N[0] < 8 && N[1] < 8 ? donRound(id, N[0], N[1], kind === 'rec') : null;
    case 'punn': return v.length === 3 && v.every(int) && N[0] <= N[1] && N[1] < 3 && N[2] < 3 ? punnRound(id, N[0], N[1], N[2]) : null;
    case 'vent': return v.length === 1 && int(a) && VENT[+a] ? ventRound(id, +a) : null;
    case 'card': return v.length === 1 && int(a) && CARD[+a] ? cardRound(id, +a) : null;
    case 'mag': return v.length === 1 && int(a) && MAG[+a] ? magRound(id, +a) : null;
    case 'grow': return v.length === 1 && int(a) && GROW[+a] ? growRound(id, +a) : null;
    case 'hw': return v.length === 1 && int(a) && HW[+a] ? hwRound(id, +a) : null;
    case 'key': return v.length === 2 && v.every(int) && N[0] < 15 && N[1] < 3 ? keyRound(id, N[0], N[1]) : null;
    case 'deg': case 'degm': return v.length === 2 && v.every(int) && N[0] < 15 && N[1] >= 2 && N[1] <= 7 ? degRound(id, N[0], N[1], kind === 'degm') : null;
    case 'iv': return v.length === 2 && v.every(int) ? ivRound(id, N[0], N[1]) : null;
    case 'semi': return v.length === 2 && v.every(int) && N[0] < 7 && N[1] < 7 && N[0] !== N[1] ? semiRound(id, N[0], N[1]) : null;
    case 'triad': return v.length === 2 && v.every(int) && triadOK(N[0]) && N[1] < 4 ? triadRound(id, N[0], N[1]) : null;
    case 'beat': return v.length === 3 && v.every(int) && N.every(x => x < 8) && N[0] <= N[1] && N[1] <= N[2] ? beatRound(id, N) : null;
    case 'bar': return v.length === 2 && v.every(int) && TSIG[N[0]] && NVAL[N[1]] && Number.isInteger(barCount(N[0], N[1])) && barCount(N[0], N[1]) >= 1 ? barRound(id, N[0], N[1]) : null;
    case 'metre': return v.length === 3 && v.every(int) && FEET[N[0]] && METERS[N[1]] && LINES[N[2]] ? metreRound(id, N[0], N[1], N[2]) : null;
    case 'foot': return v.length === 2 && v.every(int) && FEET[N[0]] && N[1] < 2 ? footRound(id, N[0], N[1] === 1) : null;
    case 'hex': return v.length === 2 && v.every(int) && SETS[N[0]] && PERM[N[1]] ? hexRound(id, N[0], N[1]) : null;
    case 'mixl': return v.length === 2 && v.every(int) && N[1] < 2 ? mixRound(id, N[0], N[1] === 1) : null;
    case 'paper': return v.length === 2 && sortedIdx(v, 9) ? paperRound(id, N[0], N[1]) : null;
    case 'exp': return v.length === 2 && int(b) ? expRound(id, a, +b) : null;
  }
  return null;
}
const pickN = (rnd, n, k) => { const s = new Set(); while (s.size < k && n >= k) s.add(rnd(n)); return [...s].sort((x, y) => x - y); };
const DRAW = { elx: rnd => `q:elx:${pickN(rnd, ELEMENTS.length, 5).join(':')}`, phs: rnd => `q:phs:${PH_PIVOTS[rnd(PH_PIVOTS.length)]}:${pickN(rnd, THINKERS.length, 5).join(':')}`, crs: rnd => `q:crs:${pickN(rnd, CROPS.length, 5).join(':')}`, evm: rnd => `q:evm:${pickN(rnd, EV.length, 4).join(':')}`, evs: rnd => `q:evs:${PIVOTS[rnd(PIVOTS.length)]}:${pickN(rnd, EV.length, 5).join(':')}`,
  exom: rnd => { const L = Object.keys(EXM).filter(l => EXM[l].length >= 8), l = L[rnd(L.length)], pool = EXM[l]; return `q:exom:${l}:${pickN(rnd, pool.length, 4).map(k => pool[k]).sort((x, y) => x - y).join(':')}`; } };
// one question of a family that has not been asked on this device; rnd(k) gives a whole number below k
export function moreNext(fam, asked, rnd) {
  if (!FAMILY[fam]) return null;
  if (DRAW[fam]) { for (let t = 0; t < 200; t++) { const id = DRAW[fam](rnd); if (id && !asked.has(id) && moreRound(id)) return { id, sig: id }; } return null; }
  if (fam === 'era4' || fam === 'sun4' || fam === 'ord4') {
    for (let t = 0; t < 120; t++) { const pool = fam !== 'sun4' ? EV.length : CITIES.length, s = new Set(); while (s.size < 4 && pool >= 4) s.add(rnd(pool)); const id = fam !== 'sun4' ? `q:${fam}:${[...s].sort((x, y) => x - y).join(':')}` : `q:sun4:${rnd(3)}:${[...s].sort((x, y) => x - y).join(':')}`; if (pool >= 4 && !asked.has(id) && moreRound(id)) return { id, sig: id }; }
    return null;
  }
  const list = moreList(fam); if (!list || !list.length) return null;
  for (let t = 0; t < 40; t++) { const id = list[rnd(list.length)]; if (!asked.has(id)) return { id, sig: id }; }
  for (const id of list) if (!asked.has(id)) return { id, sig: id };
  return null;
}
export const MODEFAM = Object.keys(FAMILY).reduce((o, f) => { (o[FAMILY[f]] ||= []).push(f); return o; }, {});
// how many distinct questions a game has, leaving out the two families that are too large to list
export const moreCount = mode => (MODEFAM[mode] || []).reduce((s, f) => s + (LISTS[f] ? moreList(f).length : 0), 0);
