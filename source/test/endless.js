// Plays the endless run at iPhone size: computed questions only, every family, nothing repeated, refresh mid-round, streak and stats.
const { open } = require('./lib');
const seed = { v: 1, mute: false, calm: false, seen: { geo: [], lang: [], est: [], exp: [] }, daily: {}, free: null, view: 'home', day: '2026-12-05' };
(async () => {
  const T = await open({ state: seed, wait: 500 }); const { page } = T;
  T.ok(/Endless run/.test(await T.text()) && /More than 3,900,000 computed questions/.test(await T.text()) && /none comes from the daily/.test(await T.text()), 'map room describes the endless bank: ' + (await page.locator('.today.run').innerText()).replace(/\s+/g, ' '));
  await T.shot('e-home-0');
  await page.locator('.today.run .btn').click(); await page.waitForTimeout(500);
  const ids = [], fam = {}, shot = {}; let refreshed = false, widened = false;
  const setRange = async v => page.$eval('input[type=range]', (e, x) => { e.value = x; e.dispatchEvent(new Event('input', { bubbles: true })); }, v);
  for (let n = 1; n <= 24; n++) {
    let st = await T.state(); const id = st.run.cur.id, f = id.split(':')[1]; ids.push(id); fam[f] = (fam[f] || 0) + 1;
    T.ok(id.startsWith('q:') && st.run.cur.no === n && st.asked.length === n, `round ${n} is a computed question and is recorded as asked (${id})`);
    T.ok(new RegExp(`Endless run, round ${n}\\b`).test(await T.text()), 'round label ' + n);
    const first = !shot[f]; shot[f] = 1;
    if (f === 'pin') {
      T.ok(/^Pin /.test(await page.locator('.prompt').innerText()) && /The centre of the city\. Full marks within 80 km/.test(await page.locator('.goal').innerText()), 'pin prompt says what is scored');
      const b = await page.locator('.globe canvas').boundingBox();
      T.ok(b.y + b.height < 664 - 70, `globe sits above the dock without scrolling (${Math.round(b.y + b.height)})`);
      T.ok(await page.locator('#dock .btn').isDisabled(), 'pin must be placed before locking');
      await page.touchscreen.tap(b.x + b.width * 0.62, b.y + b.height * 0.42); await page.waitForTimeout(900);
      T.ok(!(await page.locator('#dock .btn').isDisabled()), 'tap places the pin');
      if (!refreshed) { const before = (await T.state()).run.cur; await T.reload(); const after = (await T.state()).run.cur;
        T.ok(after.id === before.id && JSON.stringify(after.sv.g) === JSON.stringify(before.sv.g) && !(await page.locator('#dock .btn').isDisabled()) && (await T.state()).asked.length === n, 'refresh keeps the pin, its round and the record'); refreshed = true; await T.shot('e-pin-0'); }
      await page.locator('.chip').click(); await page.waitForTimeout(500); T.ok(/It (is in|lies at)/.test(await T.text()), 'pin hint shown');
      if (!widened) { await page.locator('.g-ctl button').last().click(); await page.waitForTimeout(400); const w = await page.locator('.globe').boundingBox(); T.ok(w.height > 480, 'globe expands to full height ' + Math.round(w.height)); await page.locator('.g-ctl button').last().click(); await page.waitForTimeout(300); widened = true; }
      await T.dock(); await page.waitForTimeout(900);
      T.ok(/you were|exactly there/.test(await page.locator('.verdict').innerText()) && /of 80/.test(await page.locator('.stamp').innerText()), 'pin verdict and hint-capped score');
      T.ok(/Natural Earth/.test(await page.locator('.src').innerText()), 'pin source shown');
    } else if (f === 'ns' || f === 'near' || f === 'area') {
      const q = await page.locator('.prompt').innerText();
      T.ok(await page.locator('.opt').count() === 2 && (f === 'ns' ? /^Which city is farther (north|south)\?$/ : f === 'near' ? /^Which is closer to .+: .+ or .+\?$/ : /^Which country is larger in area: .+ or .+\?$/).test(q), `${f} question reads cleanly: ${q}`);
      if (first) await T.shot('e-' + f + '-0');
      await page.locator('.opt').first().click(); await T.dock(await page.locator('#dock .btn').count() - 1);
      const body = await T.text();
      T.ok(/Correct: |It was: /.test(body) && (f === 'ns' ? /The latitudes/ : f === 'near' ? /The distances/ : /The areas/).test(body) && (f === 'area' ? /million km²|km²/ : f === 'ns' ? /°[NS]/ : / km/).test(body), `${f} reveal shows the numbers behind the answer`);
      T.ok((f === 'area' ? /mledoze\/countries/ : /Natural Earth/).test(await page.locator('.src').innerText()), f + ' source shown');
      if (first) await T.shot('e-' + f + '-1');
    } else if (f === 'km') {
      T.ok(/How far apart are they/.test(await page.locator('.prompt').innerText()) && await page.locator('input[type=range]').getAttribute('max') === '20100', 'distance question with a slider that reaches the far side of the Earth');
      await setRange(5000); if (first) await T.shot('e-km-0'); await T.dock(); if (/Second look/.test(await T.text())) await T.dock(0);
      T.ok(/degree of arc is about 111 km/.test(await T.text()), 'distance reveal explains the mental route'); if (first) await T.shot('e-km-1');
    } else {
      const kind = await page.evaluate(() => document.querySelector('.entry input') ? 'number' : 'slider');
      if (kind === 'number') await page.locator('.entry input').fill('100'); else { const mid = await page.$eval('input[type=range]', e => (+e.min + +e.max) / 2); await setRange(mid * 0.9); }
      if (first) await T.shot('e-math-0'); await T.dock(); if (/Second look/.test(await T.text())) await T.dock(0); if (first) await T.shot('e-math-1');
    }
    await page.waitForTimeout(300);
    T.ok(await page.locator('.stamp').count() === 1, `round ${n} (${id}) reaches its reveal`);
    st = await T.state(); T.ok(st.run.n === n, `completed count ${n}`);
    T.ok((await page.locator('#pts').innerText()).replace(/\s+/g, '') === `${st.run.streak}streak` && await page.locator('#trail').isHidden(), 'header shows the streak and not the daily trail');
    if (n === 5) { await T.reload(); T.ok(await page.locator('.stamp').count() === 1 && new RegExp(`round ${n}\\b`).test(await T.text()), 'refresh on a reveal keeps the same round number'); }
    await page.locator('#dock .btn').last().click(); await page.waitForTimeout(450);
  }
  const st = await T.state();
  T.ok(new Set(ids).size === ids.length && new Set(st.asked).size === st.asked.length && st.asked.length === 25, 'no question repeats, and each is on the record (' + st.asked.length + ')');
  T.ok(['pin', 'ns', 'near', 'km', 'area', 'math'].every(k => fam[k] >= 3), 'every family comes round: ' + JSON.stringify(fam));
  T.ok(Object.values(st.seen).flat().length === 0, 'no written round is used, so none is spent for the daily or the single games');
  T.ok(st.run.pts >= 0 && st.run.n === 24 && st.best.streak >= st.run.streak, 'run totals saved');
  T.ok(!st.daily['2026-12-05'] || !st.daily['2026-12-05'].results.length, 'the daily run is untouched');
  await page.locator('#menu').click(); await page.waitForTimeout(400);
  T.ok(/24 rounds so far/.test(await T.text()) && /Keep going/.test(await T.text()) && /has been asked 25 of them so far, and none is asked twice/.test(await T.text()), 'map room shows the run and the record'); await T.shot('e-home-1');
  await page.locator('.today.run .btn').click(); await page.waitForTimeout(400);
  T.ok(/Endless run, round 25/.test(await T.text()), 'the run picks up where it stopped');
  console.log(ids.map((id, i) => `${String(i + 1).padStart(2)} ${id}`).join('\n'));
  const f = await T.done(); console.log(f ? `${f} FAILED` : 'ENDLESS RUN: ALL CHECKS PASSED'); process.exit(f ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
