// Language Detective names what is on show. Opens written and computed rounds in a phone-sized browser and checks that the label
// is on screen before the answer and after it, in the right place (under the question, above the evidence), and that the rounds
// whose answer is the language or the script show no label at all.
const { open } = require('./lib'); const path = require('path'), esbuild = require('esbuild'), ROOT = path.join(__dirname, '..');
global.window = global; global.localStorage = { getItem: () => null, setItem() {} }; global.matchMedia = () => ({ matches: false });
for (const f of ['dist/bank-geo.js', 'dist/plates.js', 'src/bank.js', 'src/bank-more.js', 'src/deep.js', 'dist/cities.js', 'dist/words.js']) require(path.join(ROOT, f));
esbuild.buildSync({ entryPoints: [path.join(ROOT, 'src/quick.js')], bundle: true, format: 'cjs', platform: 'node', outfile: path.join(ROOT, 'test/.quick.cjs'), logLevel: 'error' });
esbuild.buildSync({ entryPoints: [path.join(ROOT, 'src/quick2.js')], bundle: true, format: 'cjs', platform: 'node', outfile: path.join(ROOT, 'test/.quick2.cjs'), logLevel: 'error' });
const Q = require('./.quick.cjs'), M = require('./.quick2.cjs'), first = (fam, k = 0) => M.moreList(fam)[k];
const day = '2026-12-05', seed = (mode, id) => ({ v: 1, mute: false, calm: false, seen: { geo: [], lang: [], est: [], exp: [] }, daily: {}, free: { mode, id, sv: {} }, view: 'free:' + mode, day });
const CASES = [['lang', 'swahili-verb', 'Language: Swahili'], ['lang', 'turkish-stack', 'Language: Turkish'], ['lang', 'greek-exodos', 'Language: Greek'], ['lang', 'morse-word', 'Code: Morse code'], ['arts', 'a-dynamics', 'Language of the markings: Italian'],
  ['lang', 'bengali-script', null], ['lang', 'hindustani', null],
  ['lang', first('exo', 40), true], ['lang', first('day', 9), true], ['lang', first('mon', 30), true], ['lang', first('csr', 5), 'Cipher: Caesar'], ['lang', first('atb', 2), 'Cipher: Atbash'], ['lang', first('bin', 3), 'Number system: binary'],
  ['lang', first('exol', 20), null], ['lang', first('script', 4), null]];
(async () => { let fails = 0;
  for (const [mode, id, want] of CASES) {
    const r = id.startsWith('q:') ? Q.quickRound(id) : null, expect = want === true ? r.shows : want;
    const T = await open({ state: seed(mode, id), wait: 450 }), { page } = T, label = async () => await page.locator('.shows').count() ? (await page.locator('.shows').innerText()).replace(/\s+/g, ' ').trim() : null;
    const before = await label(); T.ok(before === expect, `${id}: before the answer the label reads ${JSON.stringify(expect)} (got ${JSON.stringify(before)})`);
    if (expect) { const kids = await page.evaluate(() => [...document.querySelector('#view').children].map(e => e.className.split(' ')[0])); const at = kids.indexOf('shows');
      T.ok(kids[at - 1] === 'prompt' && at < kids.findIndex(k => k === 'opts' || k === 'choices' || k === 'ev' || k === 'sign' || k === 'fig' || k === 'given'), `${id}: the label sits under the question and above the evidence (${kids.join(' ')})`);
      T.ok(/Language: [A-Z]|Cipher: |Code: |Number system: |Language of the markings: /.test(before), id + ': label wording'); }
    await T.shot('label-' + id.replace(/[^a-z0-9]+/gi, '-') + '-0');
    await page.locator('.opt').first().click(); await T.dock(); await page.waitForTimeout(250);
    T.ok(await page.locator('.stamp').count() === 1, id + ': answered'); const after = await label(); T.ok(after === expect, `${id}: after the answer the label reads ${JSON.stringify(expect)} (got ${JSON.stringify(after)})`);
    fails += await T.done(); }
  // a matching round: four names in one language. These are drawn, not listed, so one is put together here the way the game does it
  { const W = window.OXBOW_WORDS, flat = t => t.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^\p{L}]/gu, ''), pool = W.exo.map((x, i) => i).filter(i => W.exo[i][1].de && flat(W.exo[i][1].de).slice(0, 3) !== flat(W.exo[i][0]).slice(0, 3));
    const id = 'q:exom:de:' + pool.slice(0, 4).join(':'), r = Q.quickRound(id), T = await open({ state: seed('lang', id), wait: 450 }), txt = await T.page.locator('.shows').count() ? (await T.page.locator('.shows').innerText()).replace(/\s+/g, ' ').trim() : null;
    T.ok(r && r.engine === 'match' && txt === 'Language: German', `${id}: matching round names its language (${txt})`); await T.shot('label-match'); fails += await T.done(); }
  console.log(fails ? `${fails} FAILED` : `LANGUAGE LABELS: ${CASES.length + 1} ROUNDS CHECKED, ALL PASS`); process.exit(fails ? 1 : 0); })();
