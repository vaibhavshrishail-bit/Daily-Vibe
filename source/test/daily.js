// Full daily trivia run at iPhone size: hint, near miss, wrong answer, refresh at every stage, final wager, share text.
const { open } = require('./lib');
(async () => {
  const T = await open(); const { page, ok } = T;
  // ---- a new visitor names themselves before anything is played
  ok(/Welcome To Daily Vibe/.test(await T.text()) && /Your Leaderboard Name/.test(await T.text()) && await page.locator('.plate, .opt, .globe').count() === 0, 'a new visitor sees the name screen first, with no round behind it');
  ok(!(await T.state()).daily || Object.keys((await T.state()).daily).length === 0, 'no run starts before the name is given');
  await T.dock(); ok(!(await T.state()).name && /Type a name to start/.test(await T.text()), 'a blank name is refused');
  await T.shot('d00-name');
  await page.locator('.tabs button', { hasText: 'Games' }).click(); await page.waitForTimeout(300); ok(/Games/.test(await T.text()), 'the Games tab can still be opened without a name');
  await page.locator('.today.run .btn').click(); await page.waitForTimeout(300); ok(/Welcome To Daily Vibe/.test(await T.text()) && /Start the endless trivia run/.test(await page.locator('#dock').innerText()) && !(await T.state()).run, 'the endless trivia run asks for the name first too');
  await page.locator('.tabs button', { hasText: 'Today' }).click(); await page.waitForTimeout(300);
  await page.locator('#player-name').fill('  Vaibhav   S  '); await T.dock(); ok((await T.state()).name === 'Vaibhav S', 'the name is saved, trimmed: ' + (await T.state()).name);
  ok(/How To Play/.test(await T.text()) && await page.locator('.notes li').count() === 4 && await page.locator('.plate, .opt, .globe').count() === 0 && Object.keys((await T.state()).daily).length === 0, 'a new player reads how to play before the first round');
  await T.shot('d00-how'); await T.dock(); ok((await T.state()).how === 1, 'and sees it once');
  let s = await T.state(); const D0 = Object.values(s.daily)[0];
  console.log('plan:', D0.rounds.join(', '), '| final', D0.fid);
  // ---- round 1: satellite pin, one hint, near miss
  ok(await page.locator('.plate image').count() === 1, 'opens on a satellite image'); ok(/capital city/.test(await T.text()), 'prompt visible on first screen');
  ok(await page.locator('#dock .btn').isDisabled(), 'cannot lock before placing a pin');
  await T.shot('d01-open');
  await page.locator('.chip').click(); await page.waitForTimeout(200); ok(/Hint 1\./.test(await T.text()), 'hint 1 shown');
  await T.plateTap((32.6 - 22) / 18, (34 - 29.0) / 16);            // ~175 km from Cairo
  ok(await page.locator('.ov .pin').count() === 1, 'pin placed by tap');
  const b = await page.locator('.plate svg').boundingBox(); const g0 = (await T.state()).daily[s.day].cur.g;
  await page.mouse.move(b.x + 60, b.y + b.height - 40); await page.mouse.down(); await page.mouse.move(b.x + 60 - 8, b.y + b.height - 40 - 6, { steps: 4 }); await page.mouse.up(); await page.waitForTimeout(150);
  const g1 = (await T.state()).daily[s.day].cur.g; ok(g1[0] < g0[0] && g1[1] > g0[1] && Math.abs(g1[0] - g0[0]) < 1, `drag from elsewhere nudges the pin: ${g0} -> ${g1}`);
  await T.shot('d02-pin');
  await T.reload(); ok(/Hint 1\./.test(await T.text()) && await page.locator('.ov .pin').count() === 1 && !(await page.locator('#dock .btn').isDisabled()), 'refresh keeps hint and pin');
  await T.dock(); { const kept = (await T.state()).daily[s.day].results[0].said; ok(kept && Array.isArray(kept.g) && kept.g.length === 2, 'the answer given is kept with the result, for the review: ' + JSON.stringify(kept)); }
  let st = await page.locator('.stamp').innerText(); let sc = parseInt(st); console.log('  round 1 stamp:', st.replace(/\n/g, ' '), '|', await page.locator('.verdict').innerText());
  ok(sc > 20 && sc < 80 && /of 80/.test(st), 'near miss with a hint scores partial credit under the 80 cap'); ok(/Cairo/.test(await T.text()) && /km \(/.test(await T.text()), 'reveal names the place and distance');
  ok(await page.locator('.ov .pin').count() === 1 && await page.locator('.ov .tgt').count() === 1 && await page.locator('.pl-ring').count() === 2, 'guess, answer and two marked details on the same image');
  ok(await page.locator('.src a').count() >= 1, 'source link shown after the reveal');
  await T.shot('d03-reveal');
  await T.reload(); ok(parseInt(await page.locator('.stamp').innerText()) === sc, 'refresh after reveal keeps the same score');
  ok((await page.locator('#pts').innerText()).startsWith(String(sc)), 'header total updated');
  await T.dock();
  // ---- round 2: language, wrong answer
  ok(/Language Detective/.test(await T.text()), 'round 2 is language'); await T.shot('d04-lang');
  await page.locator('.opt').nth(0).click(); await T.dock(); ok(parseInt(await page.locator('.stamp').innerText()) === 0 && await page.locator('.opt.wrong').count() === 1 && await page.locator('.opt.right').count() === 1, 'wrong answer scores 0 and shows both picks');
  await T.shot('d05-lang-reveal'); await T.reload(); ok(await page.locator('.opt.wrong').count() === 1, 'refresh keeps the wrong-answer reveal'); await T.dock();
  // ---- round 3: estimate, near miss on the slider
  ok(/Close Enough/.test(await T.text()), 'round 3 is estimation'); ok(await page.locator('#dock .btn').isDisabled(), 'slider must be touched first');
  await page.$eval('input[type=range]', e => { e.value = 37; e.dispatchEvent(new Event('input', { bubbles: true })); }); await page.locator('.slide button').nth(0).click(); await page.waitForTimeout(100);
  ok((await page.locator('.readout span').innerText()) === '36', 'fine-tune button steps the slider'); await T.shot('d06-est');
  await T.dock(); st = await page.locator('.stamp').innerText(); sc = parseInt(st); console.log('  round 3 stamp:', st.replace(/\n/g, ' ')); ok(sc > 50 && sc < 100, 'near miss earns most of the points'); ok(/quick route/i.test(await T.text()), 'mental route shown'); await T.shot('d07-est-reveal'); await T.dock();
  // ---- round 4: experiment, right then wrong
  ok(/Call The Experiment/.test(await T.text()), 'round 4 is an experiment'); await T.shot('d08-exp');
  await page.locator('.opt').nth(1).click(); await T.dock(); ok(/Correct: /.test(await T.text()) && /Change one thing/.test(await T.text()), 'first outcome shown, then the variable change'); await T.shot('d09-exp-mid');
  await T.reload(); ok(/Change one thing/.test(await T.text()), 'refresh keeps the experiment at its second prediction');
  await page.locator('.opts').last().locator('.opt').nth(1).click(); await T.dock(); ok(parseInt(await page.locator('.stamp').innerText()) === 50 && await page.locator('.pair figure').count() === 2, 'one of two called, outcomes side by side'); ok(/Assumes:/.test(await T.text()), 'assumptions stated'); await T.shot('d10-exp-reveal'); await T.dock();
  // ---- round 5: globe pin
  ok(/open the globe/i.test(await T.text('#dock')), 'round 5: clue first, globe one tap away'); await T.shot('d11-clue');
  await page.locator('.chip').click(); await page.waitForTimeout(300); ok(/Zoomed out/.test(await T.text()), 'hint on the globe round changes the plate');
  await T.dock(); ok(await page.locator('.globe canvas').count() === 1 && await page.locator('.thumb').isVisible(), 'globe fills the screen with the clue in the corner'); await page.waitForTimeout(700); await T.shot('d11-globe');
  const gb = await page.locator('.globe canvas').boundingBox(); await page.touchscreen.tap(gb.x + gb.width / 2, gb.y + gb.height / 2); await page.waitForTimeout(500);
  let cur = (await T.state()).daily[s.day].cur; ok(Math.abs(cur.g[0] - 60) < 1 && Math.abs(cur.g[1] - 15) < 1, 'tap at the crosshair pins the center: ' + cur.g);
  await page.mouse.move(gb.x + 100, gb.y + 250); await page.mouse.down(); await page.mouse.move(gb.x + 150, gb.y + 220, { steps: 6 }); await page.mouse.up(); await page.waitForTimeout(400);
  const c2 = (await T.state()).daily[s.day].cur.g; ok(c2[0] < cur.g[0] && c2[1] < cur.g[1], 'dragging the globe moves the pin under the crosshair: ' + c2);
  await page.locator('.g-ctl button').nth(0).click(); await page.waitForTimeout(500); await T.shot('d12-globe-zoom');
  await page.locator('.thumb').click(); await page.waitForTimeout(300); ok(/Your pin is placed/.test(await T.text()) && await page.locator('#dock .btn').count() === 2, 'back at the clue with the pin kept'); await T.dock(0);
  // place the pin near the answer through saved state, as a returning player would have it
  await page.evaluate(k => { const d = JSON.parse(localStorage.getItem('dailyvibe.v1')); Object.assign(d.daily[k].cur, { g: [74.0, 37.6], c: [74.0, 37.6], k: 5 }); localStorage.setItem('dailyvibe.v1', JSON.stringify(d)); }, s.day);
  await T.reload(); await page.waitForTimeout(600); ok(await page.locator('.globe canvas').count() === 1, 'refresh reopens the globe where it was'); await T.shot('d13-globe-near'); await T.dock(1); await page.waitForTimeout(900);
  st = await page.locator('.stamp').innerText(); console.log('  round 5 stamp:', st.replace(/\n/g, ' '), '|', await page.locator('.verdict').innerText()); ok(parseInt(st) === 80 && /km/.test(await page.locator('.verdict').innerText()), 'pin within the full-credit radius earns the capped maximum'); await T.shot('d14-globe-reveal'); await T.dock();
  // ---- final: wager everything, answer wrong
  ok(/The category is/.test(await T.text()), 'category shown before the clue'); const bank = (await T.state()).daily[s.day].results.reduce((a, r) => a + r.score, 0);
  ok(!/Kailash|Indus|Sutlej/.test(await T.text()), 'clue hidden until the wager is locked'); await T.shot('d15-wager');
  await page.locator('.wchips button').nth(3).click(); await T.shot('d15-wager'); ok(parseInt(await page.locator('.readout span').innerText()) === bank, 'wager everything = points earned (' + bank + ')');
  await T.reload(); ok(parseInt(await page.locator('.readout span').innerText()) === bank, 'refresh keeps the wager'); await T.dock();
  ok(/Sutlej/.test(await T.text()), 'clue shown after locking'); await page.locator('#final-answer').fill('Everest'); await T.shot('d16-clue'); await T.reload(); ok(await page.locator('#final-answer').inputValue() === 'Everest', 'refresh keeps the typed answer and the clue stage'); await T.dock();
  ok(/wager lost/.test(await T.text()) && /Mount Kailash/.test(await T.text()), 'wrong final answer loses the wager'); await T.shot('d17-final-reveal'); await T.dock();
  // ---- summary and share
  const share = await page.locator('#share-text').inputValue(); console.log('--- share text ---\n' + share + '\n------------------');
  ok(/of a possible 1,000/.test(await T.text()) && parseInt(await page.locator('.total').innerText()) === 0, 'blown wager leaves zero');
  ok(!/Cairo|Kailash|Everest|Afghan|China|Wakhan|メトロ|katakana|Tokyo|31\.6|narrower|Nile/i.test(share), 'share text carries no answers'); ok(share.split('\n').length <= 4 && /^Daily Vibe Trivia № 1: [\d,]+ pts\n[□◧■]( [□◧■]){4} [◆◇]/.test(share), 'share text is short: the day, the score and a square per round');
  await T.shot('d18-summary'); await T.reload(); ok(/of a possible 1,000/.test(await T.text()), 'refresh keeps the finished result');
  ok(/^Share result$/.test((await page.locator('#dock .btn').innerText()).trim()) && await page.locator('.rate .rq').count() === 6 && !(await page.locator('#share-text').isVisible()), 'the finished run offers one Share button, a difficulty rating for each question, and the text version folded away');
  await page.locator('.rate .rq').nth(1).locator('button', { hasText: /^8$/ }).click(); await page.waitForTimeout(200); ok((await T.state()).daily[s.day].rate['1'] === 8, 'a rating is kept on the device even with no leaderboard to send it to');
  await page.locator('details.more summary').click(); await page.waitForTimeout(200);
  await page.locator('#view .btn').filter({ hasText: 'Copy as text' }).click(); await page.waitForTimeout(300); ok(await page.locator('.toast').count() === 1, 'copy gives feedback: ' + (await page.locator('.toast').innerText().catch(() => '')));
  // ---- map room and free play
  await page.locator('#home').click(); await page.waitForTimeout(300); ok(/Games/.test(await T.text()) && /Finished with 0 points/.test(await T.text()) && !/Your Record|Settings|Hall Of Badges/.test(await T.text()) && await page.locator('#view > .fine').count() === 0, 'the Games tab shows the finished daily and nothing but games'); // small print inside a game's own card is part of the game; none stands loose on the page
  await page.locator('.tabs button', { hasText: 'Leaderboard' }).click(); await page.waitForTimeout(300); await page.locator('.seg button', { hasText: 'Personal' }).click(); await page.waitForTimeout(300); ok(/Personal/.test(await T.text()) && /Your Record/.test(await T.text()) && /Hall Of Badges/.test(await T.text()) && /Settings/.test(await T.text()) && /1 daily trivia run/.test((await page.locator('.tiles').innerText()).replace(/\s+/g, ' ')), 'the record, badges and settings are in the Personal section of the Leaderboard tab'); await page.locator('#home').click(); await page.waitForTimeout(300); await T.shot('d19-home');
  ok((await page.locator('.mode em').allInnerTexts()).every(t => /questions$|^Fresh numbers|^\d+ questions, arriving through the daily$/.test(t)), 'every single game says how many questions it has');
  await page.locator('.mode').nth(0).click(); await page.waitForTimeout(500); const f1 = (await T.state()).free; ok(f1 && f1.id.startsWith('q:') && /Geography, question 1/.test(await T.text()), 'on day 1 a single game deals a computed question, never a round from the daily: ' + (f1 && f1.id));
  await page.locator('#menu').click(); await page.waitForTimeout(300);
  // next day: a new run, nothing lost for the gap
  await page.clock.setFixedTime(new Date(2026, 11, 8, 9, 0, 0)); await T.reload(); ok(/Daily Trivia № 4/.test(await T.text()) && /Today’s Trivia/.test(await T.text()) && /Start the clock/.test(await page.locator('#dock').innerText()), 'three days later opens Daily Trivia № 4 with no penalty, waiting at its start screen');
  await T.dock(); ok(/Daily Trivia № 4, round 1 of 5/.test(await T.text()), 'and starts on round 1');
  // single games on day 4: only rounds from days 1 to 3
  await page.locator('#menu').click(); await page.waitForTimeout(300); const labels = await page.locator('.mode em').allInnerTexts(); ok(labels.length === 15 && labels.every(t => /questions$|^Fresh numbers|^\d+ questions, arriving through the daily$/.test(t)), 'the game tiles: ' + labels.join(' | '));
  await page.locator('.mode').nth(0).click(); await page.waitForTimeout(500); ok((await T.state()).free.id === f1.id && /Geography, question 1/.test(await T.text()), 'a single game picks up the question that was left open');
  await page.evaluate(() => { const s = JSON.parse(localStorage.getItem('dailyvibe.v1')); s.free = null; localStorage.setItem('dailyvibe.v1', JSON.stringify(s)); }); await T.reload(); const fid = (await T.state()).free.id;
  { const met = Object.values((await T.state()).daily).flatMap(d => d.rounds || []);
    ok(/Geography, question 2/.test(await T.text()) && (fid.startsWith('q:') || (['nile-fan', 'wakhan', 'africa-equator', 'nyc-delhi', 'dover', 'thames'].includes(fid) && !met.includes(fid))), 'a single game deals a computed question or a written round from a past daily, never one this player met in their own daily trivia runs: ' + fid); }
  await T.reload(); ok((await T.state()).free.id === fid && /Geography, question 2/.test(await T.text()), 'refresh keeps the same single-game round');
  const f = await T.done(); console.log(f ? `${f} FAILED` : 'DAILY RUN: ALL CHECKS PASSED'); process.exit(f ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
