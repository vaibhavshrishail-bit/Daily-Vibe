// Each of the eight single games deals its own computed questions: plays a stretch of every game through the real screens.
const { open } = require('./lib');
const state = { v: 1, mute: true, calm: true, seen: { geo: [], lang: [], est: [], exp: [], hist: [], sky: [], life: [], arts: [] }, daily: {}, free: null, view: 'home', day: '2026-12-05' };
(async () => {
  let fails = 0; const T = await open({ state, wait: 600 }), { page } = T;
  const tiles = await page.locator('.mode').evaluateAll(ns => ns.map(n => [n.querySelector('b').textContent, n.querySelector('em').textContent]));
  console.log(tiles.map(t => t.join(': ')).join(' | '));
  T.ok(tiles.length === 15 && tiles.every(t => /questions|Fresh numbers/.test(t[1])) && tiles.filter(t => /^[\d,.]+ (million )?questions$/.test(t[1])).length === 13, 'every game tile says how many questions it has');
  await T.shot('g-tiles');
  const setRange = v => page.$eval('input[type=range]', (e, x) => { e.value = x; e.dispatchEvent(new Event('input', { bubbles: true })); }, v);
  const kinds = {};
  for (const [mode, name] of [['lang', 'Language'], ['exp', 'Experiment'], ['hist', 'History'], ['sky', 'Space'], ['earth', 'Earth'], ['built', 'Built'], ['ideas', 'Ideas'], ['matter', 'Matter'], ['world', 'World'], ['life', 'Life'], ['arts', 'Arts'], ['logic', 'Logic'], ['est', 'Close Enough'], ['geo', 'Geography']]) {
    await page.evaluate(m => { const s = JSON.parse(localStorage.getItem('dailyvibe.v1')); s.view = 'free:' + m; s.free = null; localStorage.setItem('dailyvibe.v1', JSON.stringify(s)); }, mode); await T.reload();
    const seen = new Set(); kinds[mode] = new Set();
    for (let n = 1; n <= (mode === 'geo' || mode === 'est' ? 8 : 14); n++) {
      const st = await T.state(), id = st.free.id; kinds[mode].add(id.split(':').slice(1, id.startsWith('q:exp') || id.startsWith('q:math') ? 3 : 2).join(':'));
      T.ok(!seen.has(id) && st.asked.includes(id.startsWith('q:math') ? st.asked[st.asked.length - 1] : id), `${mode} ${n}: ${id} is new and recorded as asked`); seen.add(id);
      T.ok(new RegExp(`${name.replace('&', '&')}, question ${n}`).test(await page.locator('.meta').innerText()), `${mode} ${n}: the header counts the question`);
      const kind = await page.evaluate(() => document.querySelector('.globe') ? 'globe' : document.querySelector('.spot') ? 'spot' : document.querySelector('.srtrow') ? 'sort' : document.querySelector('.mtc') ? 'match' : document.querySelector('.orditem') ? 'order' : document.querySelector('.opt') ? 'choice' : document.querySelector('.entry input') ? 'number' : document.querySelector('input[type=range]') ? 'slider' : 'other');
      if (kind === 'globe') { const b = await page.locator('.globe canvas').boundingBox(); await page.touchscreen.tap(b.x + b.width * 0.6, b.y + b.height * 0.4); await page.waitForTimeout(800); }
      else if (kind === 'spot') await page.locator('.spot [data-z]').first().dispatchEvent('click');
      else if (kind === 'sort') { for (const row of await page.locator('.srtrow').all()) await row.locator('.seg button').first().click(); }
      else if (kind === 'match') { for (let k = 0; k < 6 && await page.locator('.mtc .col >> nth=1 >> .mt:not(.done)').count(); k++) await page.locator('.mtc .col >> nth=1 >> .mt:not(.done)').first().click(); }
      else if (kind === 'order') { while (await page.locator('.orditem:not(.placed)').count()) await page.locator('.orditem:not(.placed)').first().click(); }
      else if (kind === 'choice') await page.locator('.opt').nth(n % 2).click();
      else if (kind === 'number') { await page.locator('.entry input').fill('100'); T.ok(/^Your answer: /.test(await page.locator('.reads').innerText()), `${mode} ${n}: the typed answer is read back`); }
      else if (kind === 'slider') { const mid = await page.$eval('input[type=range]', e => (+e.min + +e.max) / 2); await setRange(mid); }
      if (n === 1 || (n === 2 && mode !== 'geo')) await T.shot(`g-${mode}-${n}a`);
      await T.dock(kind === 'globe' ? await page.locator('#dock .btn').count() - 1 : 0); if (/Second look/.test(await T.text())) await T.dock(0); await page.waitForTimeout(250);
      T.ok(await page.locator('.stamp').count() === 1 && (id.startsWith('q:math') || mode === 'logic' || await page.locator('.src a').count() >= 1) && await page.locator('.report').count() === 1, `${mode} ${n} (${id}): reveal with a score, a source and the report link`);
      if (n === 1 || (n === 2 && mode !== 'geo')) await T.shot(`g-${mode}-${n}b`);
      await T.dock(); await page.waitForTimeout(250);
    }
    T.ok(kinds[mode].size >= (mode === 'built' ? 3 : mode === 'hist' || mode === 'sky' || mode === 'matter' ? 4 : 5), `${mode}: the kinds of question keep changing (${[...kinds[mode]].join(', ')})`);
  }
  // a refresh keeps the question in hand
  const before = (await T.state()).free; await T.reload(); const after = (await T.state()).free; T.ok(before && after && before.id === after.id && before.no === after.no, 'a refresh keeps the same question');
  fails += await T.done(); console.log(fails ? `${fails} FAILED` : 'SINGLE GAMES: ALL CHECKS PASSED'); process.exit(fails ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
