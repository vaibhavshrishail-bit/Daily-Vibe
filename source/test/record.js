// Your Record and past dailies at iPhone size: stats, the four-week calendar, and a missed day played late for practice.
const { open } = require('./lib');
const R = (list) => list.map(([id, mode, score]) => ({ id, mode, score, max: 100, hints: 0, detail: 'on the spot' }));
const done = (n, rounds, total, ok = true) => ({ n, rounds: rounds.map(r => r[0]), idx: 5, results: R(rounds), fid: 'f-kailash', fs: 'done', fin: { ok, text: 'x' }, wager: 100, total, themed: false, done: true });
const seed = { v: 1, mute: false, calm: false, seen: { geo: [], lang: [], est: [], exp: [] }, free: null, view: 'me', day: '2026-12-09', best: { streak: 7 },
  daily: { '2026-12-05': done(1, [['nile-fan', 'geo', 100], ['tokyo-metro', 'lang', 80], ['free-throws', 'est', 96], ['hoop', 'exp', 100], ['wakhan', 'geo', 64]], 640), '2026-12-07': done(3, [['dover', 'geo', 90], ['mirror', 'exp', 100], ['polynesian', 'lang', 0], ['sun-volume', 'est', 70], ['thames', 'geo', 40]], 200, false) } };
// answers whatever round is on screen, without caring whether it is right
async function answer(T) {
  const { page } = T, kind = await page.evaluate(() => document.querySelector('.plate.live') ? 'plate' : document.querySelector('.entry input') ? 'number' : document.querySelector('input[type=range]') ? 'slider' : document.querySelector('.opt') ? 'choice' : 'globe');
  if (kind === 'plate') { const b = await page.locator('.plate svg').boundingBox(); await page.touchscreen.tap(b.x + b.width * 0.5, b.y + b.height * 0.5); await page.waitForTimeout(150); await T.dock(await page.locator('#dock .btn').count() - 1); }
  else if (kind === 'number') { await page.locator('.entry input').fill('100'); await T.dock(); if (/Second look/.test(await T.text())) await T.dock(0); }
  else if (kind === 'slider') { await page.$eval('input[type=range]', e => { e.value = (+e.min + +e.max) / 2; e.dispatchEvent(new Event('input', { bubbles: true })); }); await T.dock(); if (/Second look/.test(await T.text())) await T.dock(0); }
  else if (kind === 'choice') { await page.locator('.opt').first().click(); await T.dock(await page.locator('#dock .btn').count() - 1); if (/Second look/.test(await T.text())) await T.dock(0); if (await page.locator('.stamp').count() === 0) { await page.locator('.opts').last().locator('.opt').first().click(); await T.dock(); } }
  else { await T.dock(0); await page.waitForTimeout(500); const b = await page.locator('.globe canvas').boundingBox(); await page.touchscreen.tap(b.x + b.width * 0.5, b.y + b.height * 0.4); await page.waitForTimeout(900); await T.dock(await page.locator('#dock .btn').count() - 1); await page.waitForTimeout(700); }
  await page.waitForTimeout(300);
}
(async () => {
  const T = await open({ state: seed, date: new Date(2026, 11, 9, 10, 0, 0) }); const { page } = T;
  const tiles = (await page.locator('.tiles div').allInnerTexts()).map(t => t.replace(/\s+/g, ' '));
  T.ok(tiles.join('|') === '2 daily trivia runs|0 day streak|1 longest streak|420 average score|640 best score|7 best endless streak', 'the record adds up: ' + tiles.join(' | '));
  T.ok(await page.locator('.cal i').count() === 28 && await page.locator('.cal i.on').count() === 2 && await page.locator('.cal i.now').count() === 1 && await page.locator('.cal i.pre').count() === 23 && /2 daily trivia runs played on the day/.test(await page.locator('.cal').getAttribute('aria-label')), 'the four-week calendar marks the two days played, today, and the days before the game began');
  const byg = (await page.locator('.rows.byg li').allInnerTexts()).map(t => t.replace(/\s+/g, ' ').trim()); T.ok(byg.includes('Geography Detective 4 rounds 74 avg') && byg.includes('Language Detective 2 rounds 40 avg'), 'averages by game: ' + byg.join(' | '));
  const past = (await page.locator('.rows.past li').allInnerTexts()).map(t => t.replace(/\s+/g, ' ').trim());
  T.ok(past.length === 4 && /^№4 Tue, Dec 8 not played Play$/.test(past[0]) && /^№3 Mon, Dec 7 .* 200$/.test(past[1]) && /^№2 Sun, Dec 6 not played Play$/.test(past[2]) && /^№1 Sat, Dec 5 .* ★640$/.test(past[3]), 'past dailies list each day back to the first: ' + past.join(' | '));
  await T.shot('r-home');
  // play Daily Trivia № 4 late
  await page.locator('.rows.past .btn').first().click(); await page.waitForTimeout(500);
  T.ok(/Daily Trivia № 4, played late, round 1 of 5/.test(await T.text()) && await page.locator('.clock').count() === 0 && !/Start the clock/.test(await page.locator('#dock').innerText()), 'a past day opens straight on round 1, with no speed clock');
  let st = await T.state(); T.ok(st.daily['2026-12-08'].late === true && st.daily['2026-12-08'].speed === false && st.daily['2026-12-08'].rounds.length === 5 && st.daily['2026-12-08'].rounds[0] === 'fill:4:0' && st.daily['2026-12-08'].rounds.slice(1).every(id => !id.startsWith('fill')) && !st.daily['2026-12-09'], 'it is that day’s own run, marked late, and today’s trivia is untouched');
  for (let i = 1; i <= 5; i++) { T.ok(new RegExp(`played late, round ${i} of 5`).test(await T.text()), 'late round ' + i); await answer(T); T.ok(await page.locator('.stamp').count() === 1 && await page.locator('.speedline').count() === 0, `late round ${i} reaches its reveal with no speed line`); if (i === 2) { await T.reload(); T.ok(/played late, round 2 of 5/.test(await T.text()) && await page.locator('.stamp').count() === 1, 'a refresh keeps the late run in place'); } await page.locator('#dock .btn').last().click(); await page.waitForTimeout(400); }
  T.ok(/played late, Final Clue/.test(await T.text()), 'then its Final Clue'); await T.dock(); await page.locator('#final-answer').fill('zzz'); await T.dock(); T.ok(/See the result/.test(await page.locator('#dock').innerText()), 'the Final Clue resolves'); await T.dock();
  st = await T.state(); const L = st.daily['2026-12-08'];
  T.ok(L.done && L.late && /Played late, for practice/.test(await T.text()) && /Tue, Dec 8/.test(await T.text()) && st.out.length === 0 && !st.sent['2026-12-08|daily'], 'the late result is shown as practice and nothing is queued for the leaderboard');
  T.ok(/played late, for practice/.test(await page.locator('#share-text').inputValue()), 'its share text says it was played late'); await T.shot('r-late');
  await page.locator('#view .btn', { hasText: /^Back$/ }).click(); await page.waitForTimeout(400);
  const t2 = (await page.locator('.tiles div').allInnerTexts()).map(t => t.replace(/\s+/g, ' '));
  T.ok(t2[0] === '2 daily trivia runs' && t2[1] === '0 day streak' && await page.locator('.cal i.late').count() === 1 && await page.locator('.cal i.on').count() === 2, 'a late run changes neither the count nor the streak, and shows as a ring on the calendar');
  T.ok(/played late/.test((await page.locator('.rows.past li').first().innerText())) && await page.locator('.rows.past .btn').count() === 1, 'the day now shows as played late, and cannot be played again');
  await page.locator('.tabs button', { hasText: 'Today' }).click(); await page.waitForTimeout(400); T.ok(/Today’s Trivia/.test(await T.text()) && /Daily Trivia № 5/.test(await T.text()), 'today’s own run is still waiting at its start');
  const f = await T.done(); console.log(f ? `${f} FAILED` : 'RECORD AND PAST DAILIES: ALL CHECKS PASSED'); process.exit(f ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
