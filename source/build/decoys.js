/* Typed answers: a different real name is not a typo.

   The Final Clue is the one place a player types words. The checker (matches, in src/core.js) forgives small typos: one wrong letter in
   an answer of five to eight letters, two in a longer one. That allowance cannot tell a slip from a different thing. On December 15, 2026
   "Evergreen" (the company) was counted for "Ever Given" (the ship) because the two are two letters apart, while "evergreeen", three
   letters apart, was refused.

   This script finds every such case ahead of time. For each typed question it lists the real words and names that the bare checker
   would accept although they are not on the question's accept list:
     - names (other countries, capitals and cities this game knows, and the answers of the other Final Clues) are always refused;
     - ordinary dictionary words are ruled on by hand in build/decoys-review.json: "not" (a different answer to this question, such as
       WANDERING for MEANDERING) or "ok" (only ever a slip of the right answer, such as SOUL for SEOUL);
     - "not" also holds wrong answers no word list would find (GREAT WESTERN for GREAT EASTERN).
   The result, src/decoys.json, is what the game refuses. A word with no ruling stops the build, so a new or edited question cannot
   ship until its near misses have been looked at.

   Usage: node build/decoys.js            write src/decoys.json; exit 1 if a near word has no ruling
          node build/decoys.js --list     print the unruled words and change nothing */
const fs = require('fs'), path = require('path'), esbuild = require('esbuild');
const ROOT = path.join(__dirname, '..'), W = f => fs.readFileSync(path.join(__dirname, 'words', f), 'utf8').split(/\r?\n/).filter(Boolean);
global.window = global; global.localStorage = global.localStorage || { getItem: () => null, setItem() {} }; global.matchMedia = global.matchMedia || (() => ({ matches: false }));
for (const f of ['dist/bank-geo.js', 'dist/plates.js', 'dist/cities.js', 'src/bank.js', 'src/bank-more.js', 'src/deep.js']) require(path.join(ROOT, f));
// the checker itself, bundled to a scratch file outside the project so the build stamp does not depend on it
const CORE = path.join(require('os').tmpdir(), `dailyvibe-core-${process.pid}.cjs`);
esbuild.buildSync({ entryPoints: [path.join(ROOT, 'src/core.js')], bundle: true, format: 'cjs', platform: 'node', outfile: CORE, logLevel: 'error' });
const C = require(CORE), B = window.OXBOW_BANK || Object.values(window).find(v => v && v.finals);
const REVIEW = JSON.parse(fs.readFileSync(path.join(__dirname, 'decoys-review.json'), 'utf8'));

// every typed question: the written Final Clues, and the computed capital-city clues that follow them
function questions() {
  const qs = B.finals.map(f => ({ id: f.id, answer: f.answer, accept: [f.answer, ...f.accept] }));
  for (const c of window.OXBOW_CAPS) qs.push({ id: 'cap:' + c[1], answer: c[1], accept: [c[1], ...(c[3] ? [c[3]] : [])] });
  return qs;
}
// the word list: all of ENABLE (valid.txt holds its words of two to seven letters, long.txt the rest), and the names this game knows
function lexicon(qs) {
  const lex = new Map(); for (const w of [...W('valid.txt'), ...W('long.txt')]) lex.set(w, 'word');
  const names = []; for (const c of window.OXBOW_CAPS) names.push(c[0], c[1], c[3]); for (const c of window.OXBOW_CITIES) names.push(c[0]); for (const l of window.OXBOW_LANDS) names.push(l[0]);
  for (const f of B.finals) names.push(f.answer);
  for (const n of names) if (n) { const k = C.norm(String(n)); if (k) lex.set(k, 'name'); } // a name wins over a word: Panama, Roman
  return lex;
}
const sameStem = (w, t) => w === t + 's' || w === t + 'es' || t === w + 's' || t === w + 'es'; // a plural is the same word
// is a within k letters of b? The same count the checker makes, stopped as soon as a row shows it cannot be. Only a quick sieve over
// 170,000 words: every word it lets through is then put to the checker itself.
function within(a, b, k) { const m = a.length, n = b.length; if (Math.abs(m - n) > k) return false; let prev = new Array(n + 1), cur = new Array(n + 1);
  for (let j = 0; j <= n; j++) prev[j] = j;
  for (let i = 1; i <= m; i++) { cur[0] = i; let low = cur[0]; const ca = a.charCodeAt(i - 1);
    for (let j = 1; j <= n; j++) { const v = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + (ca === b.charCodeAt(j - 1) ? 0 : 1)); cur[j] = v; if (v < low) low = v; }
    if (low > k) return false; [prev, cur] = [cur, prev]; }
  return prev[n] <= k; }
// the real words and names the bare checker would accept for this question
function nearMisses(q, lex, byLen, multi) {
  const A = q.accept.map(a => C.norm(a)), AS = new Set(A), hits = new Set();
  for (const t of A) { if (/^\d+$/.test(t) || t.length <= 4) continue; const slack = t.length <= 8 ? 1 : 2;
    for (let L = t.length - slack; L <= t.length + slack; L++) for (const w of byLen.get(L) || []) if (within(w, t, slack) && !AS.has(w) && !A.some(a => sameStem(w, a)) && C.matches(w, [t])) hits.add(w); }
  for (const w of multi) if (!AS.has(w) && C.matches(w, q.accept)) hits.add(w);
  return [...hits].sort();
}
function build() {
  const qs = questions(), lex = lexicon(qs), byLen = new Map(), multi = [];
  for (const w of lex.keys()) { if (w.includes(' ')) multi.push(w); (byLen.get(w.length) || byLen.set(w.length, []).get(w.length)).push(w); }
  const out = {}, unruled = {}, problems = [], ids = new Set(qs.map(q => q.id));
  for (const key of ['not', 'ok', 'say']) for (const id of Object.keys(REVIEW[key] || {})) if (!ids.has(id)) problems.push(`decoys-review.json: ${key} names ${id}, which is not a typed question`);
  for (const q of qs) {
    const not = new Set((REVIEW.not[q.id] || []).map(x => C.norm(x))), ok = new Set((REVIEW.ok[q.id] || []).map(x => C.norm(x))), A = new Set(q.accept.map(a => C.norm(a)));
    const near = nearMisses(q, lex, byLen, multi); for (const w of near) if (lex.get(w) === 'name' && !ok.has(w)) not.add(w);
    // a word the finished refuse list already turns away (PANDERING is nearer WANDERING than MEANDERING) needs no ruling of its own
    const R = [...not]; for (const w of near) { if (not.has(w)) continue; const passes = C.matches(w, q.accept, R);
      if (passes && !ok.has(w)) (unruled[q.id] ||= []).push(w); if (!passes && ok.has(w)) problems.push(`${q.id}: "${w}" is ruled a slip, but the refuse list turns it away: drop it from "ok"`); }
    for (const w of not) { if (A.has(w)) problems.push(`${q.id}: "${w}" is on the accept list and on the refuse list`); if (ok.has(w)) problems.push(`${q.id}: "${w}" is ruled both ways`); }
    if (not.size) out[q.id] = [...not].sort();
  }
  return { out, unruled, problems, qs, say: REVIEW.say || {} };
}
if (require.main === module) {
  const { out, unruled, problems, qs, say } = build(), n = Object.values(unruled).reduce((a, v) => a + v.length, 0);
  for (const p of problems) console.log('PROBLEM', p);
  if (n) { console.log(`${n} near words have no ruling. Add each to "not" or "ok" in build/decoys-review.json:`); for (const [id, v] of Object.entries(unruled)) console.log(' ', id.padEnd(22), v.join(', ')); }
  if (process.argv.includes('--list')) process.exit(0);
  if (n || problems.length) process.exit(1);
  fs.writeFileSync(path.join(ROOT, 'src/decoys.json'), JSON.stringify({ _note: 'Made by build/decoys.js from build/decoys-review.json. Wrong answers that sit inside the typo allowance of a typed question, or contain its answer: the checker refuses them. Do not edit by hand.', not: out, say }, null, 1) + '\n');
  console.log(`decoys: ${qs.length} typed questions checked, ${Object.keys(out).length} carry refused near misses (${Object.values(out).reduce((a, v) => a + v.length, 0)} in all), ${Object.keys(say).length} with an explanation`);
}
module.exports = { build, questions, lexicon, nearMisses, C };
