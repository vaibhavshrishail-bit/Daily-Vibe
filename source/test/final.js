// The Final Clue's typed answer at iPhone size: a different real name is not a typo.
// December 15, 2026 (Daily Trivia № 11): the answer was Ever Given. "Evergreen", the company, had been counted as a two-letter typo.
const { open } = require('./lib');
const base = () => ({ v: 1, mute: true, calm: true, seen: { geo: [], lang: [], est: [], exp: [] }, daily: {}, free: null, view: 'daily', day: '2026-12-15' });
const res = (id, mode, score) => ({ id, mode, score, max: 100, hints: 0, detail: 'right', pct: score / 100 });
const ROUNDS = ['fg-bamboo', 'amazon-mouth', 'e-spot-core', 'fill:11:3', 'h-hundred'], MODES = ['field', 'geo', 'earth', 'built', 'hist'], SCORES = [100, 100, 100, 100, 23]; // 423 before the Final Clue
const day = more => ({ n: 11, rounds: ROUNDS, fid: 'f-ever-given', themed: false, speed: true, idx: 5, go: 1, cur: {}, results: ROUNDS.map((id, i) => res(id, MODES[i], SCORES[i])), fs: 'clue', wager: 100, ...more });
const at = new Date(2026, 11, 15, 13, 0, 0), flat = t => t.replace(/\s+/g, ' ').trim();
let fails = 0;
(async () => {
  const play = async (typed, more) => { const T = await open({ state: { ...base(), daily: { '2026-12-15': day(more) } }, date: at, full: false }), { page } = T;
    if (typed != null) { await page.waitForSelector('#final-answer'); await page.locator('#final-answer').fill(typed); await T.dock(); await page.waitForTimeout(300); }
    return { T, page, text: flat(await T.text()), D: (await T.state()).daily['2026-12-15'], appeal: await page.locator('button', { hasText: 'My answer was right' }).count() }; };
  // the clue screen
  { const { T, page, text } = await play(null);
    T.ok(/blocked the Suez Canal/.test(text) && await page.locator('#final-answer').getAttribute('autocorrect') === 'off' && await page.locator('#final-answer').getAttribute('spellcheck') === 'false', 'the answer box has autocorrect and spell-check off, so what is typed is what is judged');
    T.ok(/Spelling is judged kindly, but a different name is not a typo\./.test(text), 'and the line under it says a different name is not a typo'); fails += await T.done(); }
  // Evergreen: refused, told why, no spelling appeal
  for (const typed of ['Evergreen', 'evergreen', 'The Evergreen ship']) { const { T, page, text, D, appeal } = await play(typed);
    T.ok(D.fin.ok === false && D.fin.text === typed && D.total === 323 && /−100 wager lost/.test(text) && /It was: Ever Given/.test(text), `"${typed}" is refused: the wager is lost (423 − 100 = ${D.total})`);
    T.ok(/Evergreen is the company that operates the ship, and the name painted in large letters along its hull\. The ship itself is named Ever Given\./.test(text), 'the reveal says why: the company, not the ship');
    T.ok(appeal === 0 && !/For a spelling the checker missed/.test(text), 'and the spelling appeal is not offered for a different name');
    T.ok(await page.locator('a', { hasText: 'Wikipedia: Ever Given' }).count() === 1 && await page.locator('a', { hasText: 'Wikipedia: Suez Canal' }).count() === 1, 'both sources are linked');
    if (typed === 'Evergreen') await T.shot('f-evergreen'); fails += await T.done(); }
  // a slip of the wrong name: refused, and still open to appeal like any other miss
  { const { T, text, D, appeal } = await play('evergreeen');
    T.ok(D.fin.ok === false && D.total === 323 && appeal === 1 && !/Evergreen is the company/.test(text), '"evergreeen" (three e\'s) is refused as before; being a misspelling, it keeps the appeal button'); fails += await T.done(); }
  // the right answer, a slip of it, and a longer answer holding it
  for (const typed of ['Ever Given', 'ever givn', 'evergiven', 'the Ever Given container ship']) { const { T, text, D, appeal } = await play(typed);
    T.ok(D.fin.ok === true && D.total === 523 && /\+100 wager won/.test(text) && /Correct: Ever Given/.test(text) && appeal === 0 && !/Evergreen is the company/.test(text), `"${typed}" counts: 423 + 100 = ${D.total}`); fails += await T.done(); }
  // a result recorded before the fix is not rewritten on the player's phone
  { const { T, text, D } = await play(null, { fs: 'done', wager: 423, fin: { text: 'Evergreen', ok: true }, total: 846 });
    T.ok(D.fin.ok === true && D.total === 846 && /\+423 wager won/.test(text) && /Correct: Ever Given/.test(text) && /You wrote: Evergreen/.test(text), 'a result already recorded as right stays as it was recorded: the game does not re-judge old answers'); fails += await T.done(); }
  console.log(fails ? `${fails} FAILED` : 'FINAL CLUE NAMES: ALL CHECKS PASSED'); process.exit(fails ? 1 : 0);
})();
