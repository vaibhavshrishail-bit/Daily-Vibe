// Leaderboard flows at iPhone size, against a local stand-in that speaks the same two REST calls as the Supabase database.
const http = require('http');
const { open } = require('./lib');
const PORT = 8791, KEY = 'test-key', DAY = '2026-12-05';
const db = { rows: [], posts: [], fail: false, gets: 0 };
const reset = () => { db.rows = [{ day: DAY, mode: 'daily', name: 'Mira', score: 780, t: 1, device: 'a' }, { day: DAY, mode: 'daily', name: 'Jonas', score: 455, t: 2, device: 'b' }, { day: DAY, mode: 'endless', name: 'Mira', score: 9, t: 3, device: 'a' }, { day: '2026-12-04', mode: 'daily', name: 'Old Timer', score: 300, t: 0, device: 'c' }]; db.posts = []; db.fail = false; db.gets = 0; };
const server = http.createServer((req, res) => {
  const cors = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': 'apikey, authorization, content-type', 'Access-Control-Allow-Methods': 'GET, POST, OPTIONS' };
  if (req.method === 'OPTIONS') { res.writeHead(204, cors); return res.end(); }
  if (db.fail) { res.writeHead(500, cors); return res.end('{}'); }
  if (req.headers.apikey !== KEY) { res.writeHead(401, cors); return res.end('{}'); }
  const u = new URL(req.url, 'http://x');
  if (req.method === 'GET' && u.pathname === '/rest/v1/board') {
    db.gets++; const day = (u.searchParams.get('day') || '').replace('eq.', ''), mode = (u.searchParams.get('mode') || '').replace('eq.', '');
    const out = db.rows.filter(r => r.day === day && r.mode === mode).sort((a, b) => b.score - a.score || a.t - b.t).map(r => ({ name: r.name, score: r.score, updated_at: new Date(r.t).toISOString() }));
    res.writeHead(200, { ...cors, 'Content-Type': 'application/json' }); return res.end(JSON.stringify(out));
  }
  if (req.method === 'POST' && u.pathname === '/rest/v1/rpc/submit_score') {
    let body = ''; req.on('data', c => { body += c; }); req.on('end', () => {
      const p = JSON.parse(body); db.posts.push(p);
      const cur = db.rows.find(r => r.day === p.p_day && r.mode === p.p_mode && r.device === p.p_device);
      if (!cur) db.rows.push({ day: p.p_day, mode: p.p_mode, device: p.p_device, name: p.p_name, score: p.p_score, t: Date.now() });
      else { cur.name = p.p_name; if (p.p_mode === 'endless') cur.score = Math.max(cur.score, p.p_score); }
      res.writeHead(204, cors); res.end();
    }); return;
  }
  res.writeHead(404, cors); res.end('{}');
});
const config = { site: 'https://example.test/daily-vibe/', url: `http://127.0.0.1:${PORT}`, key: KEY };
const base = () => ({ v: 1, mute: false, calm: false, seen: { geo: [], lang: [], est: [], exp: [] }, daily: {}, free: null, view: 'home', day: DAY });
const R5 = [['nile-fan', 'geo', 100], ['tokyo-metro', 'lang', 80], ['free-throws', 'est', 96], ['hoop', 'exp', 100], ['wakhan', 'geo', 64]].map(([id, mode, score]) => ({ id, mode, score, max: 100, hints: 0, detail: 'on the spot' }));
const finished = (extra = {}) => ({ n: 1, rounds: R5.map(r => r.id), idx: 5, results: R5, fid: 'f-kailash', fs: 'done', fin: { ok: true, text: 'Mount Kailash' }, wager: 200, total: 640, themed: false, done: false, ...extra });
let fails = 0;

(async () => {
  await new Promise(r => server.listen(PORT, '127.0.0.1', r));

  // 1. Tabs, an existing board, joining, and posting a finished daily
  reset();
  { const s = base(); s.daily[DAY] = finished({ done: true });
    const T = await open({ state: s, config }); const { page } = T;
    T.ok((await page.locator('.tabs button').allInnerTexts()).join('|') === 'Today|Games|Leaderboard', 'three tabs on the home screen');
    await page.locator('.tabs button', { hasText: 'Leaderboard' }).click(); await page.waitForTimeout(500);
    T.ok(/Leaderboard/.test(await T.text()) && /Today, Daily № 1/.test(await T.text()), 'leaderboard header and day');
    T.ok((await page.locator('.board .rows li').allInnerTexts()).map(t => t.replace(/\s+/g, ' ')).join('; ') === '1 Mira 780; 2 Jonas 455', 'board lists other players, best first');
    T.ok(/Your score on this device: 640/.test(await T.text()), 'own score shown before joining');
    T.ok(await page.locator('.step button').first().isDisabled() && await page.locator('.step button').last().isDisabled(), 'no days before the first or after today');
    T.ok(db.posts.length === 0, 'nothing is posted before a name is chosen'); await T.shot('b-board-0');
    await page.locator('.namebox .btn').click(); await page.waitForTimeout(200); T.ok(!(await T.state()).name, 'blank name is refused');
    await page.locator('.namebox input').fill('  Vaibhav   S  '); await page.locator('.namebox .btn').click(); await page.waitForTimeout(900);
    let st = await T.state();
    T.ok(st.name === 'Vaibhav S', 'name is trimmed: ' + st.name);
    T.ok(db.posts.length === 1 && db.posts[0].p_mode === 'daily' && db.posts[0].p_day === DAY && db.posts[0].p_score === 640 && db.posts[0].p_name === 'Vaibhav S' && /^[0-9a-f-]{36}$/.test(db.posts[0].p_device), 'joining posts today’s finished run ' + JSON.stringify(db.posts));
    T.ok(st.out.length === 0 && st.sent[DAY + '|daily'] === 640, 'outbox emptied and send recorded');
    T.ok((await page.locator('.board .rows li').allInnerTexts()).map(t => t.replace(/\s+/g, ' ')).join('; ') === '1 Mira 780; 2 Vaibhav S 640; 3 Jonas 455', 'own row appears in rank order');
    T.ok(await page.locator('.board .rows li.me').count() === 1 && /Vaibhav S/.test(await page.locator('.board .rows li.me').innerText()), 'own row is highlighted'); await T.shot('b-board-1');
    await page.locator('.seg button', { hasText: 'Endless' }).click(); await page.waitForTimeout(500);
    T.ok((await page.locator('.board .rows li').allInnerTexts()).map(t => t.replace(/\s+/g, ' ')).join('; ') === '1 Mira 9', 'endless board is separate'); await T.shot('b-board-2');
    await T.reload(); T.ok(/Leaderboard/.test(await T.text()) && (await T.state()).name === 'Vaibhav S', 'refresh keeps the tab and the name');
    await page.locator('.tabs button', { hasText: 'Today' }).click(); await page.waitForTimeout(300);
    T.ok(/Daily Vibe № 1/.test(await page.locator('#share-text').inputValue()) && /example\.test\/daily-vibe/.test(await page.locator('#share-text').inputValue()), 'share text carries the new name and the site link');
    T.ok(!/Kailash|nile|wakhan/i.test(await page.locator('#share-text').inputValue()), 'share text still gives nothing away');
    fails += await T.done(); }

  // 2. Finishing the daily with a name already set posts on its own; an endless streak posts as it grows
  reset();
  { const s = base(); s.name = 'Asha'; s.dev = '11111111-1111-4111-8111-111111111111'; s.view = 'daily'; s.daily[DAY] = finished({ cur: {} });
    const T = await open({ state: s, config }); const { page } = T;
    T.ok(/Correct: /.test(await T.text()) && await page.locator('.deep').count() === 1, 'final clue reveal shows the longer story');
    await T.dock(); await page.waitForTimeout(700);
    T.ok(db.posts.length === 1 && db.posts[0].p_mode === 'daily' && db.posts[0].p_score === 640 && db.posts[0].p_device === s.dev, 'finishing the run posts the score once ' + JSON.stringify(db.posts));
    T.ok(/See today’s leaderboard/.test(await T.text()), 'summary links to the leaderboard');
    await T.reload(); await page.waitForTimeout(300); T.ok(db.posts.length === 1, 'reloading the summary does not post again');
    // endless: a streak of 2 becomes 3
    await page.evaluate(() => { const d = JSON.parse(localStorage.getItem('dailyvibe.v1')); d.view = 'run'; d.run = { n: 2, d: 2, pts: 180, streak: 2, q: 0, laps: 0, deck: ['sunlight'], recent: [], day: { k: '2026-12-05', best: 2 }, cur: { id: 'sunlight', no: 3, sv: {} } }; localStorage.setItem('dailyvibe.v1', JSON.stringify(d)); });
    await T.reload();
    await page.$eval('input[type=range]', e => { e.value = 8.3; e.dispatchEvent(new Event('input', { bubbles: true })); }); await T.dock(); await page.waitForTimeout(700);
    T.ok(db.posts.length === 2 && db.posts[1].p_mode === 'endless' && db.posts[1].p_score === 3, 'a longer streak posts to the endless board ' + JSON.stringify(db.posts.slice(1)));
    T.ok(await page.locator('.deep').count() === 1, 'estimate reveal shows the longer story');
    fails += await T.done(); }

  // 3. No connection: the score waits in the outbox and goes out later
  reset(); db.fail = true;
  { const s = base(); s.name = 'Asha'; s.dev = '22222222-2222-4222-8222-222222222222'; s.view = 'daily'; s.daily[DAY] = finished({ cur: {} });
    const T = await open({ state: s, config }); const { page } = T;
    await T.dock(); await page.waitForTimeout(700);
    let st = await T.state(); T.ok(st.out.length === 1 && st.out[0].score === 640 && !st.sent[DAY + '|daily'], 'failed post stays in the outbox');
    await page.locator('.tabs button', { hasText: 'Leaderboard' }).click(); await page.waitForTimeout(900);
    T.ok(/Could not reach the leaderboard/.test(await T.text()) && /Your score on this device: 640/.test(await T.text()), 'a clear message when the board cannot be reached'); await T.shot('b-board-down');
    db.fail = false; T.errs.length = 0; // the failures above were the point
    await page.locator('.board .btn', { hasText: 'Try again' }).click(); await page.waitForTimeout(900);
    st = await T.state(); T.ok(st.out.length === 0 && st.sent[DAY + '|daily'] === 640 && db.posts.length === 1, 'the waiting score is sent when the connection returns');
    T.ok(/Asha/.test(await page.locator('.board .rows li.me').innerText()), 'and shows on the board');
    fails += await T.done(); }

  // 4. A copy with no database configured (the Claude artifact): plays as before and says where the board lives
  reset();
  { const s = base(); s.daily[DAY] = finished({ done: true }); s.view = 'board';
    const T = await open({ state: s }); const { page } = T;
    T.ok(/not connected in this copy/.test(await T.text()) && await page.locator('.board a').getAttribute('href') === 'https://example.test/daily-vibe/', 'unconnected copy points to the website');
    T.ok(/Your score on this device: 640/.test(await T.text()) && db.gets === 0, 'own score still shown; no requests made');
    await page.locator('.namebox input').fill('Solo'); await page.locator('.namebox .btn').click(); await page.waitForTimeout(300);
    T.ok((await T.state()).name === 'Solo' && db.posts.length === 0, 'name saved locally without a database'); await T.shot('b-board-off');
    fails += await T.done(); }

  // 5. Stepping back a day
  reset();
  { const s = base(); s.day = '2026-12-05'; s.view = 'board';
    const T = await open({ state: s, config }); const { page } = T;
    T.ok(await page.locator('.step button').first().isDisabled(), 'day 1 has no earlier day');
    fails += await T.done();
    const s2 = base(); s2.day = '2026-12-06'; s2.view = 'board';
    const T2 = await open({ state: s2, config, date: new Date(2026, 11, 6, 9, 0, 0) });
    T2.ok(/No scores for this day yet/.test(await T2.text()), 'an empty day says so');
    await T2.page.locator('.step button').first().click(); await T2.page.waitForTimeout(500);
    T2.ok(/Daily № 1/.test(await T2.text()) && /Mira/.test(await T2.text()), 'the previous day’s board loads');
    fails += await T2.done(); }

  server.close();
  console.log(fails ? `${fails} FAILED` : 'LEADERBOARD: ALL CHECKS PASSED'); process.exit(fails ? 1 : 0);
})().catch(e => { console.error(e); server.close(); process.exit(1); });
