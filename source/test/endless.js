// Plays the endless run at iPhone size: mixed rounds, quick rounds every third, refresh mid-round, streak and stats.
const { open } = require('./lib');
const seed = { v: 1, mute: false, calm: false, seen: { geo: [], lang: [], est: [], exp: [] }, daily: {}, free: null, view: 'home', day: '2026-12-05' };
(async () => {
  const T = await open({ state: seed, wait: 500 }); const { page } = T;
  T.ok(/Endless run/.test(await T.text()) && /Start the endless run/.test(await T.text()), 'map room offers the endless run');
  await T.shot('e-home-0');
  await page.locator('.today.run .btn').click(); await page.waitForTimeout(500);
  const seenIds = [], modes = []; let quick = 0, pins = 0, maths = 0, refreshed = false, widened = false;
  const setRange = async v => page.$eval('input[type=range]', (e, x) => { e.value = x; e.dispatchEvent(new Event('input', { bubbles: true })); }, v);
  for (let n = 1; n <= 16; n++) {
    let st = await T.state(); const R = st.run; const id = R.cur.id; seenIds.push(id);
    T.ok(R.cur.no === n, `round number ${n} (got ${R.cur.no})`);
    T.ok(new RegExp(`Endless run, round ${n}\\b`).test(await T.text()), 'round label ' + n);
    const isQuick = id.startsWith('q:'); if (isQuick) quick++;
    T.ok(isQuick === (n % 3 === 0), `every third round is a quick one (round ${n}: ${id})`);
    const kind = await page.evaluate(() => document.querySelector('.globe') ? 'globe' : document.querySelector('.plate.live') ? 'plate' : document.querySelector('.entry input') ? 'number' : document.querySelector('input[type=range]') ? 'slider' : document.querySelector('.opt') ? 'choice' : document.querySelector('#dock .btn') ? 'dock' : '?');
    modes.push(id.split(':').slice(0, 2).join(':') + '/' + kind);
    if (id.startsWith('q:pin')) {
      pins++; T.ok(/^Pin /.test(await page.locator('.prompt').innerText()), 'pin prompt');
      const b = await page.locator('.globe canvas').boundingBox();
      T.ok(b.y + b.height < 664 - 70, `globe sits above the dock without scrolling (${Math.round(b.y + b.height)})`);
      T.ok(await page.locator('#dock .btn').isDisabled(), 'pin must be placed before locking');
      await page.touchscreen.tap(b.x + b.width * 0.62, b.y + b.height * 0.42); await page.waitForTimeout(900);
      T.ok(!(await page.locator('#dock .btn').isDisabled()), 'tap places the pin');
      if (!refreshed) { // refresh mid-round: the pin, the round and the run all survive
        const before = (await T.state()).run.cur; await T.reload(); const after = (await T.state()).run.cur;
        T.ok(after.id === before.id && JSON.stringify(after.sv.g) === JSON.stringify(before.sv.g) && !(await page.locator('#dock .btn').isDisabled()), 'refresh keeps the quick pin and its round'); refreshed = true; await T.shot('e-pin-0');
      }
      await page.locator('.chip').click(); await page.waitForTimeout(500); T.ok(/It (is in|lies at)/.test(await T.text()), 'pin hint shown');
      if (!widened) { await page.locator('.g-ctl button').last().click(); await page.waitForTimeout(400); const w = await page.locator('.globe').boundingBox(); T.ok(w.height > 480, 'globe expands to full height ' + Math.round(w.height)); await T.shot('e-pin-wide'); await page.locator('.g-ctl button').last().click(); await page.waitForTimeout(300); widened = true; }
      await T.dock(); await page.waitForTimeout(900);
      T.ok(/you were|exactly there/.test(await page.locator('.verdict').innerText()) && /of 80/.test(await page.locator('.stamp').innerText()), 'pin verdict and hint-capped score');
      T.ok(/Natural Earth/.test(await page.locator('.src').innerText()), 'pin source shown'); if (pins === 1) await T.shot('e-pin-1');
    } else if (kind === 'number') { maths += isQuick ? 1 : 0; await page.locator('.entry input').fill('100'); await T.dock(); if (/Second look/.test(await T.text())) await T.dock(0); }
    else if (kind === 'slider') { maths += isQuick ? 1 : 0; const mid = await page.$eval('input[type=range]', e => (+e.min + +e.max) / 2); await setRange(mid * 0.9); if (isQuick && maths === 1) await T.shot('e-math-0'); await T.dock(); if (/Second look/.test(await T.text())) await T.dock(0); if (isQuick && maths === 1) await T.shot('e-math-1'); }
    else if (kind === 'plate') { const b = await page.locator('.plate svg').boundingBox(); await page.touchscreen.tap(b.x + b.width * 0.5, b.y + b.height * 0.5); await page.waitForTimeout(150); await T.dock(await page.locator('#dock .btn').count() - 1); }
    else if (kind === 'choice') { // language, map choices, range buckets, and both halves of an experiment
      await page.locator('.opt').first().click(); await T.dock(await page.locator('#dock .btn').count() - 1);
      if (/Second look/.test(await T.text())) await T.dock(0);
      if (await page.locator('.stamp').count() === 0) { await page.locator('.opts').last().locator('.opt').first().click(); await T.dock(); }
    } else { // a globe clue from the written bank: open the globe, tap, lock
      await T.dock(0); await page.waitForTimeout(500); const b = await page.locator('.globe canvas').boundingBox(); await page.touchscreen.tap(b.x + b.width * 0.5, b.y + b.height * 0.4); await page.waitForTimeout(900); await T.dock(1); await page.waitForTimeout(700);
    }
    await page.waitForTimeout(300);
    T.ok(await page.locator('.stamp').count() === 1, `round ${n} (${id}) reaches its reveal`);
    st = await T.state(); T.ok(st.run.n === n, `completed count ${n}`);
    T.ok((await page.locator('#pts').innerText()).replace(/\s+/g, '') === `${st.run.streak}streak`, 'header shows the streak');
    if (n === 5) { await T.reload(); T.ok(await page.locator('.stamp').count() === 1 && new RegExp(`round ${n}\\b`).test(await T.text()), 'refresh on a reveal keeps the same round number'); }
    await page.locator('#dock .btn').last().click(); await page.waitForTimeout(450);
  }
  const st = await T.state(), written = seenIds.filter(i => !i.startsWith('q:'));
  T.ok(new Set(written).size === written.length, 'no written round repeats');
  T.ok(quick === 5 && pins >= 2 && maths >= 2, `quick rounds alternate pins and maths (${pins} pins, ${maths} maths)`);
  T.ok(written.every(i => Object.values(st.seen).flat().includes(i)), 'written rounds are marked as seen for free play too');
  let adj = 0; for (let i = 1; i < seenIds.length; i++) { const a = modes[i - 1], b = modes[i]; if (!seenIds[i].startsWith('q:') && !seenIds[i - 1].startsWith('q:') && st.run && a.split('/')[0] === b.split('/')[0] && a === b) adj++; }
  T.ok(st.run.pts >= 0 && st.run.n === 16 && st.best.streak >= st.run.streak, 'run totals saved');
  T.ok(!st.daily['2026-12-05'] || !st.daily['2026-12-05'].results.length, 'the daily run is untouched');
  await page.locator('#menu').click(); await page.waitForTimeout(400);
  T.ok(/16 rounds so far/.test(await T.text()) && /Keep going/.test(await T.text()), 'map room shows the run in progress'); await T.shot('e-home-1');
  await page.locator('.today.run .btn').click(); await page.waitForTimeout(400);
  T.ok(/Endless run, round 17/.test(await T.text()), 'the run picks up where it stopped');
  console.log(seenIds.map((id, i) => `${String(i + 1).padStart(2)} ${id}`).join('\n'));
  const f = await T.done(); console.log(f ? `${f} FAILED` : 'ENDLESS RUN: ALL CHECKS PASSED'); process.exit(f ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
