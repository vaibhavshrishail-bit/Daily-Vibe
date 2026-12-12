// Leaderboard flows at iPhone size, against a local stand-in that speaks the same two REST calls as the Supabase database.
const http = require('http');
const { open } = require('./lib');
const PORT = 8791, KEY = 'test-key', DAY = '2026-12-05';
const db = { rows: [], posts: [], fail: false, gets: 0, shares: [], noShare: false, rates: [], failRate: false, backups: {}, saved: null };
const reset = () => { db.rows = [{ day: DAY, mode: 'daily', name: 'Mira', score: 780, t: 1, device: 'a', detail: '221201' }, { day: DAY, mode: 'daily', name: 'Jonas', score: 455, t: 2, device: 'b' }, { day: DAY, mode: 'endless', name: 'Mira', score: 9, t: 3, device: 'a' }, { day: '2026-12-04', mode: 'daily', name: 'Old Timer', score: 300, t: 0, device: 'c' }]; db.posts = []; db.fail = false; db.gets = 0; db.old = false; db.groups = {}; db.saves = {}; db.calls = []; db.noSaves = false; db.noShare = false; db.shareDelay = 0; };
const server = http.createServer((req, res) => {
  const cors = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': 'apikey, authorization, content-type', 'Access-Control-Allow-Methods': 'GET, POST, OPTIONS' };
  if (req.method === 'OPTIONS') { res.writeHead(204, cors); return res.end(); }
  if (db.fail) { res.writeHead(500, cors); return res.end('{}'); }
  if (req.headers.apikey !== KEY) { res.writeHead(401, cors); return res.end('{}'); }
  const u = new URL(req.url, 'http://x');
  if (req.method === 'GET' && u.pathname === '/rest/v1/board') {
    db.gets++; const day = (u.searchParams.get('day') || '').replace('eq.', ''), mode = (u.searchParams.get('mode') || '').replace('eq.', '');
    const out = db.rows.filter(r => r.day === day && r.mode === mode).sort((a, b) => b.score - a.score || a.t - b.t).map(r => ({ name: r.name, score: r.score, ...((u.searchParams.get('select') || '').includes('detail') ? { detail: r.detail || null } : {}), updated_at: new Date(r.t).toISOString() }));
    res.writeHead(200, { ...cors, 'Content-Type': 'application/json' }); return res.end(JSON.stringify(out));
  }
  if (req.method === 'POST' && (u.pathname === '/rest/v1/rpc/save_backup' || u.pathname === '/rest/v1/rpc/load_backup')) { let body = ''; req.on('data', c => { body += c; }); req.on('end', () => { const p = JSON.parse(body); res.writeHead(200, { ...cors, 'Content-Type': 'application/json' });
    if (u.pathname.endsWith('save_backup')) { db.backups.AB12CD34EF = p.p_payload; db.saved = p; return res.end('"AB12CD34EF"'); }
    const code = String(p.p_code || '').toUpperCase().replace(/[^0-9A-F]/g, ''); res.end(JSON.stringify(db.backups[code] || null)); }); return; }
  if (req.method === 'POST' && u.pathname === '/rest/v1/rpc/rate_round') { let body = ''; req.on('data', c => { body += c; }); req.on('end', () => { if (db.failRate) { res.writeHead(500, { ...cors, 'Content-Type': 'application/json' }); return res.end('{"message":"down"}'); } db.rates.push(JSON.parse(body)); res.writeHead(200, { ...cors, 'Content-Type': 'application/json' }); res.end('{"n":3,"avg":6.3}'); }); return; }
  if (req.method === 'POST' && (u.pathname === '/rest/v1/rpc/new_share' || u.pathname === '/rest/v1/rpc/new_share2')) { let body = ''; req.on('data', c => { body += c; }); req.on('end', () => setTimeout(() => { db.shares.push(JSON.parse(body)); if (db.noShare) { res.writeHead(400, { ...cors, 'Content-Type': 'application/json' }); return res.end('{"message":"does not add up"}'); } res.writeHead(200, { ...cors, 'Content-Type': 'application/json' }); res.end('42'); }, db.shareDelay || 0)); return; }
  if (req.method === 'POST' && u.pathname === '/rest/v1/rpc/submit_run' && db.old) { res.writeHead(404, cors); return res.end('{}'); } // an older database without the newer function
  if (req.method === 'POST' && (u.pathname === '/rest/v1/rpc/submit_score' || u.pathname === '/rest/v1/rpc/submit_run')) {
    let body = ''; req.on('data', c => { body += c; }); req.on('end', () => {
      const p = JSON.parse(body); p.fn = u.pathname.split('/').pop(); db.posts.push(p);
      const taken = db.rows.some(r => r.device && r.device !== p.p_device && r.name.toLowerCase() === String(p.p_name).toLowerCase()) && !db.rows.some(r => r.device === p.p_device && r.name.toLowerCase() === String(p.p_name).toLowerCase());
      const refuse = /(^|\s)sh[i1]t|fuck/i.test(p.p_name) ? 'name not allowed' : taken ? 'name not allowed: it belongs to another player' : p.p_score > 1500 ? 'score out of range' : ''; if (refuse) { res.writeHead(400, { ...cors, 'Content-Type': 'application/json' }); return res.end(JSON.stringify({ message: refuse })); }
      const cur = db.rows.find(r => r.day === p.p_day && r.mode === p.p_mode && r.device === p.p_device);
      if (!cur) db.rows.push({ day: p.p_day, mode: p.p_mode, device: p.p_device, name: p.p_name, score: p.p_score, detail: (p.p_mode === 'puzzle' ? /^[0-2]{5}$/ : /^[0-2]{5}[01]$/).test(p.p_detail || '') ? p.p_detail : null, t: Date.now() });
      else { cur.name = p.p_name; if (p.p_mode === 'endless') cur.score = Math.max(cur.score, p.p_score); }
      res.writeHead(204, cors); res.end();
    }); return;
  }
  if (req.method === 'POST' && /\/rpc\/(create_group|join_group|group_board)$/.test(u.pathname)) {
    let body = ''; req.on('data', c => { body += c; }); req.on('end', () => {
      const p = JSON.parse(body), fn = u.pathname.split('/').pop(), json = (code, v) => { res.writeHead(code, { ...cors, 'Content-Type': 'application/json' }); res.end(JSON.stringify(v)); };
      if (fn === 'create_group') { const code = 'abcd' + String(1000 + Object.keys(db.groups).length).padStart(4, '0'); db.groups[code] = { name: p.p_name, members: [p.p_device] }; return json(200, code); }
      const g = db.groups[String(p.p_code).toLowerCase()]; if (!g) return json(400, { message: 'no such group' });
      if (fn === 'join_group') { if (!g.members.includes(p.p_device)) g.members.push(p.p_device); return json(200, g.name); }
      json(200, db.rows.filter(r => r.day === p.p_day && r.mode === p.p_mode && g.members.includes(r.device)).sort((a, b) => b.score - a.score || a.t - b.t).map(r => ({ name: r.name, score: r.score, detail: r.detail || null, updated_at: new Date(r.t).toISOString() })));
    }); return;
  }
  if (req.method === 'POST' && /\/rpc\/(save_progress|find_player|take_player|pull_progress)$/.test(u.pathname)) {
    let body = ''; req.on('data', c => { body += c; }); req.on('end', () => {
      const p = JSON.parse(body), fn = u.pathname.split('/').pop(), json = (code, v) => { res.writeHead(code, { ...cors, 'Content-Type': 'application/json' }); res.end(JSON.stringify(v)); };
      db.saves ||= {}; db.calls ||= []; db.calls.push(fn);
      const runs = dev => db.rows.filter(r => r.device === dev && r.mode === 'daily').map(r => ({ day: r.day, score: r.score, detail: r.detail || null }));
      const owner = name => { const n = String(name || '').trim().toLowerCase(); const row = db.rows.filter(r => r.name.toLowerCase() === n && r.device).sort((x, y) => y.t - x.t)[0]; if (row) return row.device; return Object.keys(db.saves).find(d => db.saves[d].name.toLowerCase() === n) || null; };
      if (fn === 'save_progress') { if (db.noSaves) return json(404, {}); const cur = db.saves[p.p_device]; if (!p.p_payload || p.p_payload.dev !== p.p_device) return json(400, { message: 'bad save' });
        if (cur && cur.rev > (p.p_rev || 0)) return json(200, { rev: cur.rev, stale: true, payload: cur.payload }); db.saves[p.p_device] = { name: p.p_name, payload: p.p_payload, rev: (cur ? cur.rev : 0) + 1 }; return json(200, { rev: db.saves[p.p_device].rev }); }
      if (fn === 'find_player') { const d = owner(p.p_name); if (!d || d === p.p_device) return json(200, { known: false }); const r = runs(d); return json(200, { known: true, runs: r.length, last: r.map(x => x.day).sort().pop() || null }); }
      if (fn === 'take_player') { const d = owner(p.p_name); if (!d) return json(200, null); const sv = db.saves[d], row = db.rows.find(r => r.device === d); return json(200, { device: d, name: sv ? sv.name : row.name, rev: sv ? sv.rev : 0, payload: sv ? sv.payload : null, runs: runs(d) }); }
      const sv = db.saves[p.p_device]; json(200, { rev: sv ? sv.rev : 0, payload: sv && sv.rev > (p.p_rev || 0) ? sv.payload : null, runs: runs(p.p_device) });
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
    const T = await open({ anon: true, state: s, config }); const { page } = T;
    T.ok((await page.locator('.tabs button').allInnerTexts()).join('|') === 'Today|Games|Leaderboard', 'three tabs on the home screen');
    await page.locator('.tabs button', { hasText: 'Leaderboard' }).click(); await page.waitForTimeout(500);
    T.ok(/Leaderboard/.test(await T.text()) && /Today, Daily Trivia № 1/.test(await T.text()), 'leaderboard header and day');
    T.ok((await page.locator('.board .rows li').allInnerTexts()).map(t => t.replace(/\s+/g, ' ')).join('; ') === '1 Mira ★780; 2 Jonas 455' && await page.locator('.board .rows .kstar.k1').getAttribute('aria-label') === 'Good Score' && /★ 500 points or more: a good score\. ★★ 1,000 or more: a great score\./.test(await page.locator('.starkey').innerText()), 'board lists other players, best first, with a star beside a score of 500 or more and a key under the list');
    T.ok(/Your score on this device: 640/.test(await T.text()), 'own score shown before joining');
    T.ok(await page.locator('.step button').first().isDisabled() && await page.locator('.step button').last().isDisabled(), 'no days before the first or after today');
    T.ok(db.posts.length === 0, 'nothing is posted before a name is chosen'); await T.shot('b-board-0');
    await page.locator('.namebox .btn').click(); await page.waitForTimeout(200); T.ok(!(await T.state()).name, 'blank name is refused');
    await page.locator('.namebox input').fill('  Vaibhav   S  '); await page.locator('.namebox .btn').click(); await page.waitForTimeout(900);
    let st = await T.state();
    T.ok(st.name === 'Vaibhav S', 'name is trimmed: ' + st.name);
    T.ok(db.posts.length === 1 && db.posts[0].p_mode === 'daily' && db.posts[0].p_day === DAY && db.posts[0].p_score === 640 && db.posts[0].p_name === 'Vaibhav S' && /^[0-9a-f-]{36}$/.test(db.posts[0].p_device), 'joining posts today’s finished run ' + JSON.stringify(db.posts));
    T.ok(st.out.length === 0 && st.sent[DAY + '|daily'] === 640, 'outbox emptied and send recorded');
    T.ok((await page.locator('.board .rows li').allInnerTexts()).map(t => t.replace(/\s+/g, ' ')).join('; ') === '1 Mira ★780; 2 Vaibhav S you ★640; 3 Jonas 455', 'own row appears in rank order');
    T.ok(db.posts[0].fn === 'submit_run' && db.posts[0].p_detail === '212211', 'the round-by-round pattern is posted with the score ' + db.posts[0].p_detail);
    T.ok(/Top of the board\. 1st: Mira, 780; 2nd: Vaibhav S, 640; 3rd: Jonas, 455/.test(await page.locator('svg.ridge').getAttribute('aria-label')), 'the podium names the top three');
    T.ok(/^2nd/.test((await page.locator('.place').innerText()).trim()) && /of 3 so far today/.test(await page.locator('.place').innerText()) && /640 points/.test(await page.locator('.place').innerText()), 'place card: ' + (await page.locator('.place').innerText()).replace(/\s+/g, ' '));
    T.ok(await page.locator('.rows.reg .sq').count() === 2 && /Round by round: solid, solid, partly, solid, missed; Final Clue right/.test(await page.locator('.rows.reg li').first().locator('.sq').getAttribute('aria-label')), 'rows show each run as squares, described for screen readers');
    T.ok(/Next run in \d+ h \d+ min/.test(await page.locator('.bhead').innerText()), 'countdown to the next run: ' + (await page.locator('.bhead').innerText()).replace(/\s+/g, ' '));
    // sharing is one tap: the link to the card is prepared as soon as the place is known, so the share sheet can open at once
    await page.waitForTimeout(700);
    { const sh = db.shares[db.shares.length - 1]; T.ok(db.shares.length === 1 && sh.p_rounds.length === 5 && sh.p_rounds.reduce((a, b) => a + b, 0) + sh.p_bonus + sh.p_fin === sh.p_total && /^[0-2]{5}[01]$/.test(sh.p_detail) && sh.p_rank >= 1 && sh.p_of >= sh.p_rank && /^\d{4}-\d\d-\d\d$/.test(sh.p_day) && Array.isArray(sh.p_bonuses) && sh.p_bonuses.length === 5 && sh.p_bonuses.reduce((a, b) => a + b, 0) === sh.p_bonus, 'the numbers behind the card, each round’s speed bonus included, are registered ahead of the tap, and add up: ' + JSON.stringify(sh));
      const stub = () => page.evaluate(() => { window.__shared = null; navigator.share = d => { window.__shared = d; return Promise.resolve(); }; navigator.clipboard.writeText = t => { window.__shared = { url: t }; return Promise.resolve(); }; });
      await stub(); await page.locator('.place .btn', { hasText: 'Share my result' }).click(); await page.waitForTimeout(300); const got = await page.evaluate(() => window.__shared);
      T.ok(got && /\/c\/42\/\?k=[a-z0-9]+$/.test(got.url) && !got.text && !got.files && await page.locator('.cardview').count() === 0, 'one tap sends one link, to the card with every round on it, with nothing else to choose: ' + JSON.stringify(got));
      await page.locator('.place .btn', { hasText: 'Share my result' }).click(); await page.waitForTimeout(300); const again = await page.evaluate(() => window.__shared);
      T.ok(db.shares.length === 1 && again.url === got.url, 'sharing again reuses the same link');
      db.noShare = true; await page.evaluate(() => { const s = JSON.parse(localStorage.getItem('dailyvibe.v1')); for (const d of Object.values(s.daily)) delete d.sc; localStorage.setItem('dailyvibe.v1', JSON.stringify(s)); });
      await T.reload(); await page.waitForTimeout(900); await stub();
      await page.locator('.place .btn', { hasText: 'Share my result' }).click(); await page.waitForTimeout(300); const fb = await page.evaluate(() => window.__shared);
      T.ok(fb && new RegExp(`/s/${sh.p_total}/$`).test(fb.url), 'if the numbers cannot be registered, the plain score card is shared instead: ' + JSON.stringify(fb)); db.noShare = false;
      T.errs.splice(0, T.errs.length, ...T.errs.filter(e => !/new_share|400/.test(e))); }
    await page.locator('.board .btn', { hasText: 'Share this board' }).click(); await page.waitForTimeout(900); T.ok(/1\. Mira {2}780/.test(await page.locator('.cardview canvas').getAttribute('aria-label')) && /#board/.test(await page.locator('.cardview canvas').getAttribute('aria-label')), 'the board card lists the leaders and links to the board');
    await page.screenshot({ path: require('path').join(__dirname, 'shots', 'b-card-board.png') }); await page.locator('.cardview .btn', { hasText: 'Close' }).click(); await page.waitForTimeout(200);
    T.ok(await page.locator('.board .rows li.me').count() === 1 && /Vaibhav S/.test(await page.locator('.board .rows li.me').innerText()), 'own row is highlighted'); await T.shot('b-board-1');
    await page.locator('.seg button', { hasText: 'Endless' }).click(); await page.waitForTimeout(500);
    T.ok((await page.locator('.board .rows li').allInnerTexts()).map(t => t.replace(/\s+/g, ' ')).join('; ') === '1 Mira 9' && await page.locator('.starkey').count() === 0, 'endless board is separate, and carries no score stars'); T.ok(await page.locator('svg.ridge').count() === 1 && await page.locator('.place').count() === 0, 'a one-summit podium, and no place card without a streak'); await T.shot('b-board-2');
    await T.reload(); T.ok(/Leaderboard/.test(await T.text()) && (await T.state()).name === 'Vaibhav S', 'refresh keeps the tab and the name');
    await page.locator('.tabs button', { hasText: 'Today' }).click(); await page.waitForTimeout(300);
    T.ok(/Daily Vibe Trivia № 1/.test(await page.locator('#share-text').inputValue()) && /example\.test\/daily-vibe/.test(await page.locator('#share-text').inputValue()), 'share text carries the new name and the site link');
    T.ok(!/Kailash|nile|wakhan/i.test(await page.locator('#share-text').inputValue()), 'share text still gives nothing away');
    { const t = await page.locator('#share-text').inputValue(); console.log('--- share text ---\n' + t + '\n------------------');
      T.ok(t.split('\n').length === 4 && /^Daily Vibe Trivia № 1: 640 pts ★\n■ ◧ ■ ■ ◧ ◆\n2nd of 3\nhttps:\/\/example\.test\/daily-vibe\/$/.test(t), 'share text is four short lines with the rank'); }
    T.ok(/2nd of 3 on today’s board/.test(await page.locator('.rankline').innerText()), 'the result screen shows the standing'); await T.shot('b-summary');
    { await page.evaluate(() => { window.__shared = null; navigator.share = d => { window.__shared = d; return Promise.resolve(); }; });
      T.ok(await page.locator('#dock .btn').count() === 1 && /^Share result$/.test((await page.locator('#dock .btn').innerText()).trim()), 'the one button at the bottom of the result screen is Share result');
      await T.dock(); const got = await page.evaluate(() => window.__shared); T.ok(got && /\/c\/42\/\?k=[a-z0-9]+$/.test(got.url) && !got.text && await page.locator('.cardview').count() === 0, 'and it sends the link at once: ' + JSON.stringify(got));
      T.ok(await page.locator('details.more').count() === 1 && !(await page.locator('details.more').evaluate(d => d.open)) && !(await page.locator('#share-text').isVisible()) && await page.locator('#view .btn', { hasText: /^Share result$/ }).count() === 0, 'the picture and the text are folded away under “Other ways to share”');
      await page.locator('details.more summary').click(); await page.waitForTimeout(200); await page.locator('details.more .btn', { hasText: 'Picture of the result' }).click(); await page.waitForTimeout(900);
      T.ok(await page.locator('.cardview canvas').count() === 1, 'the picture is still there for anyone who wants it');
      { const c = await page.locator('.cardview canvas').evaluate(el => ({ w: el.width, h: el.height, label: el.getAttribute('aria-label'), ink: (() => { const d = el.getContext('2d').getImageData(0, 0, el.width, el.height).data; let lit = 0; for (let i = 0; i < d.length; i += 4000) if (d[i] > 200) lit++; return lit; })() }));
        T.ok(c.w === 1080 && c.h === 1350 && c.ink > 40 && /Daily Vibe Trivia № 1: 640 pts/.test(c.label) && /2nd of 3/.test(c.label), 'the card is drawn and carries a text description: ' + c.label.slice(0, 90)); }
      await page.screenshot({ path: require('path').join(__dirname, 'shots', 'b-card.png') });
      await page.locator('.cardview .btn', { hasText: 'Close' }).click(); await page.waitForTimeout(200); T.ok(await page.locator('.cardview').count() === 0, 'the card closes'); }
    // how hard was it: one tap per question, saved on the device and sent to the database
    { T.ok(await page.locator('.rate .rq').count() === 6 && await page.locator('.rate .scale button').count() === 60 && /How hard was each question\?/.test(await page.locator('.rate').innerText()), 'the result screen asks for a 1 to 10 rating of all six questions');
      await page.locator('.rate .rq').nth(2).locator('button', { hasText: /^7$/ }).click(); await page.waitForTimeout(500);
      let st = await T.state(), D = st.daily[DAY], r = db.rates[db.rates.length - 1];
      T.ok(D.rate['2'] === 7 && D.rsent['2'] === 7 && db.rates.length === 1 && r.p_slot === 2 && r.p_rating === 7 && r.p_day === DAY && r.p_id === D.results[2].id && r.p_device === st.dev && r.p_late === false && typeof r.p_score === 'number', 'a tap is saved and sent with the question it belongs to: ' + JSON.stringify(r));
      T.ok(/Everyone so far: 6\.3 from 3 ratings/.test(await page.locator('.rate .rq').nth(2).locator('.avg').innerText()) && /1 of 6 rated/.test(await page.locator('.rate .thanks').innerText()), 'and answered with what everyone has said so far');
      await page.locator('.rate .rq').nth(2).locator('button', { hasText: /^4$/ }).click(); await page.waitForTimeout(400);
      T.ok(db.rates.length === 2 && db.rates[1].p_rating === 4 && (await T.state()).daily[DAY].rate['2'] === 4 && await page.locator('.rate .rq').nth(2).locator('button[aria-checked="true"]').count() === 1, 'a second tap changes the rating');
      await page.locator('.rate .rq').nth(5).locator('button', { hasText: /^10$/ }).click(); await page.waitForTimeout(400); r = db.rates[db.rates.length - 1];
      T.ok(r.p_slot === 5 && r.p_game === 'final' && r.p_id === D.fid && r.p_rating === 10, 'the Final Clue is rated the same way: ' + JSON.stringify(r));
      db.failRate = true; await page.locator('.rate .rq').nth(0).locator('button', { hasText: /^5$/ }).click(); await page.waitForTimeout(400); st = await T.state();
      T.ok(st.daily[DAY].rate['0'] === 5 && st.daily[DAY].rsent['0'] == null, 'a rating that cannot be sent is kept on the device'); db.failRate = false; const before = db.rates.length;
      await T.reload(); await page.waitForTimeout(700); st = await T.state();
      T.ok(db.rates.length === before + 1 && st.daily[DAY].rsent['0'] === 5 && await page.locator('.rate button[aria-checked="true"]').count() === 3, 'and is sent on the next visit, with the earlier choices still marked');
      T.errs.splice(0, T.errs.length, ...T.errs.filter(e => !/rate_round|500/.test(e))); await T.shot('b-rate'); }
    fails += await T.done(); }

  // 2. Finishing the daily with a name already set posts on its own; an endless streak posts as it grows
  reset();
  { const s = base(); s.name = 'Asha'; s.dev = '11111111-1111-4111-8111-111111111111'; s.view = 'daily'; s.daily[DAY] = finished({ cur: {} });
    const T = await open({ anon: true, state: s, config }); const { page } = T;
    T.ok(/Correct: /.test(await T.text()) && await page.locator('.deep').count() === 1, 'Final Clue reveal shows the longer story');
    await T.dock(); await page.waitForTimeout(700);
    T.ok(db.posts.length === 1 && db.posts[0].p_mode === 'daily' && db.posts[0].p_score === 640 && db.posts[0].p_device === s.dev, 'finishing the run posts the score once ' + JSON.stringify(db.posts));
    T.ok(/See today’s leaderboard/.test(await T.text()), 'summary links to the leaderboard');
    await T.reload(); await page.waitForTimeout(300); T.ok(db.posts.length === 1, 'reloading the summary does not post again');
    // endless: a streak of 2 becomes 3
    await page.evaluate(() => { const d = JSON.parse(localStorage.getItem('dailyvibe.v1')); d.view = 'run'; d.runHow = 1; d.run = { n: 2, d: 2, pts: 180, streak: 2, q: 0, laps: 0, deck: ['sunlight'], recent: [], day: { k: '2026-12-05', best: 2 }, cur: { id: 'sunlight', no: 3, sv: {} } }; localStorage.setItem('dailyvibe.v1', JSON.stringify(d)); });
    await T.reload();
    await page.$eval('input[type=range]', e => { e.value = 8.3; e.dispatchEvent(new Event('input', { bubbles: true })); }); await T.dock(); await page.waitForTimeout(700);
    T.ok(db.posts.length === 2 && db.posts[1].p_mode === 'endless' && db.posts[1].p_score === 3, 'a longer streak posts to the endless board ' + JSON.stringify(db.posts.slice(1)));
    T.ok(await page.locator('.deep').count() === 1, 'estimate reveal shows the longer story');
    fails += await T.done(); }

  // 3. No connection: the score waits in the outbox and goes out later
  reset(); db.fail = true;
  { const s = base(); s.name = 'Asha'; s.dev = '22222222-2222-4222-8222-222222222222'; s.view = 'daily'; s.daily[DAY] = finished({ cur: {} });
    const T = await open({ anon: true, state: s, config }); const { page } = T;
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
    const T = await open({ anon: true, state: s }); const { page } = T;
    T.ok(/not connected in this copy/.test(await T.text()) && await page.locator('.board a').getAttribute('href') === 'https://example.test/daily-vibe/', 'unconnected copy points to the website');
    T.ok(/Your score on this device: 640/.test(await T.text()) && db.gets === 0, 'own score still shown; no requests made');
    await page.locator('.namebox input').fill('Solo'); await page.locator('.namebox .btn').click(); await page.waitForTimeout(300);
    T.ok((await T.state()).name === 'Solo' && db.posts.length === 0, 'name saved locally without a database'); await T.shot('b-board-off');
    fails += await T.done(); }

  // 4b. A database without the newer function still takes scores; a link ending in #board opens the leaderboard
  reset(); db.old = true;
  { const s = base(); s.daily[DAY] = finished({ done: true }); s.name = 'Rhea'; s.dev = '11111111-2222-4333-8444-555555555555'; s.out = [{ mode: 'daily', day: DAY, score: 640, detail: '222221' }]; s.view = 'home';
    const T = await open({ anon: true, state: s, config }); const { page } = T;
    await page.goto('http://127.0.0.1:8767/dist/index.html#board'); await page.waitForTimeout(900);
    T.ok(/Leaderboard/.test(await page.locator('.bhead').innerText()) && !/#board/.test(page.url()), 'a #board link opens the leaderboard');
    T.ok(db.posts.some(p => p.fn === 'submit_score' && p.p_score === 640) && /Rhea/.test(await page.locator('.board .rows li.me').innerText()), 'falls back to the older function ' + JSON.stringify(db.posts.map(p => p.fn)));
    T.errs.splice(0, T.errs.length, ...T.errs.filter(e => !/submit_run/.test(e))); // the browser logs the expected 404
    fails += await T.done(); }

  // 4c. Friends boards: create one, invite, and a second player joins through the link
  reset();
  { const s = base(); s.daily[DAY] = finished({ done: true }); s.name = 'Vaibhav S'; s.dev = '11111111-2222-4333-8444-555555555555'; s.out = [{ mode: 'daily', day: DAY, score: 640, detail: '212211' }]; s.view = 'board';
    const T = await open({ anon: true, state: s, config }); const { page } = T; await page.waitForTimeout(500);
    T.ok((await page.locator('.who-row .chip').allInnerTexts()).join('|') === 'Everyone|New friends board', 'the board offers everyone or a new friends board');
    await page.locator('.who-row .chip.add').click(); await page.waitForTimeout(200); await page.locator('#group-name').fill('Fuck this'); await page.locator('.namebox .btn', { hasText: 'Create' }).click(); await page.waitForTimeout(300);
    T.ok(Object.keys(db.groups).length === 0 && /not allowed/.test(await page.locator('.toast').innerText().catch(() => '')), 'an offensive board name is refused before anything is sent');
    await page.locator('#group-name').fill('  Friday   crew '); await page.locator('.namebox .btn', { hasText: 'Create' }).click(); await page.waitForTimeout(700);
    const st = await T.state(); T.ok(st.groups.length === 1 && st.groups[0].code === 'abcd1000' && st.groups[0].name === 'Friday crew' && db.groups.abcd1000.members[0] === s.dev, 'the board is created and saved: ' + JSON.stringify(st.groups));
    T.ok(await page.locator('.who-row .chip[aria-pressed=true]').innerText() === 'Friday crew' && (await page.locator('.board .rows li').allInnerTexts()).map(t => t.replace(/\s+/g, ' ')).join('; ') === '1 Vaibhav S you ★640', 'the friends board shows its members only, not the whole day');
    T.ok(/Scores from the members of Friday crew/.test(await T.text()) && await page.locator('.board .btn', { hasText: 'Invite friends' }).count() === 1, 'it says whose scores these are and offers an invite'); await T.shot('b-friends');
    await page.locator('.board .btn', { hasText: 'Invite friends' }).click(); await page.waitForTimeout(300); T.ok(/Invite copied|Could not copy/.test(await page.locator('.toast').last().innerText().catch(() => '')), 'the invite answers');
    await page.locator('.who-row .chip', { hasText: 'Everyone' }).click(); await page.waitForTimeout(500); T.ok(/Mira/.test(await page.locator('.board .rows').innerText()), 'Everyone still shows the whole board');
    fails += await T.done();
    // the friend opens the invite link with no name yet
    const T2 = await open({ anon: true, state: base(), config }); const p2 = T2.page; await p2.goto('http://127.0.0.1:8767/dist/index.html#g=ABCD1000'); await p2.waitForTimeout(800);
    T2.ok(/You have been invited to a friends board/.test(await T2.text()) && (await T2.state()).join === 'abcd1000' && db.groups.abcd1000.members.length === 1, 'an invite link opens the leaderboard and waits for a name');
    await p2.locator('.namebox input').first().fill('Asha'); await p2.locator('.namebox .btn', { hasText: 'Join' }).click(); await p2.waitForTimeout(1200);
    const s2 = await T2.state(); T2.ok(s2.name === 'Asha' && !s2.join && s2.groups.length === 1 && s2.groups[0].name === 'Friday crew' && db.groups.abcd1000.members.length === 2, 'naming yourself joins the board: ' + JSON.stringify(s2.groups));
    T2.ok(await p2.locator('.who-row .chip[aria-pressed=true]').innerText() === 'Friday crew' && /Vaibhav S/.test(await p2.locator('.board .rows').innerText()) && !/Mira/.test(await p2.locator('.board .rows').innerText()), 'and shows the friends board straight away');
    await p2.goto('http://127.0.0.1:8767/dist/index.html#g=deadbeef'); await p2.waitForTimeout(900); T2.ok(/no longer valid/.test(await p2.locator('.toast').last().innerText().catch(() => '')) && !(await T2.state()).join, 'a dead invite link says so');
    T2.errs.splice(0, T2.errs.length, ...T2.errs.filter(e => !/400/.test(e))); fails += await T2.done(); }

  // 4d. Safeguards: a name the database refuses sends the player back to the name screen; a score it can never accept is dropped
  reset();
  { const s = base(); s.daily[DAY] = finished({ done: true }); s.name = 'sh1thead'; s.dev = '11111111-2222-4333-8444-555555555555'; s.out = [{ mode: 'daily', day: DAY, score: 640, detail: '212211' }]; s.view = 'board';
    const T = await open({ anon: true, state: s, config }); const { page } = T; await page.waitForTimeout(900);
    let st = await T.state(); T.ok(st.name === '' && st.out.length === 1 && !db.rows.some(r => /sh1t/.test(r.name)), 'a refused name is cleared and the score waits');
    await page.locator('.tabs button', { hasText: 'Today' }).click(); await page.waitForTimeout(300); T.ok(/Welcome To Daily Vibe/.test(await T.text()), 'and the name screen comes back');
    await page.locator('#player-name').fill('Fuckface'); await T.dock(); T.ok(!(await T.state()).name && /That name is not allowed/.test(await T.text()), 'an offensive name is refused on the spot');
    await page.locator('#player-name').fill('Akshit'); await T.dock(); await page.waitForTimeout(700); st = await T.state(); T.ok(st.name === 'Akshit' && st.out.length === 0 && db.rows.some(r => r.name === 'Akshit' && r.score === 640), 'a real name that merely contains a rude word is accepted, and the waiting score posts');
    T.errs.splice(0, T.errs.length, ...T.errs.filter(e => !/400/.test(e))); fails += await T.done();
    reset(); const s3 = base(); s3.name = 'Rhea'; s3.dev = '11111111-2222-4333-8444-555555555556'; s3.out = [{ mode: 'daily', day: DAY, score: 99999 }, { mode: 'endless', day: DAY, score: 4 }]; s3.view = 'board';
    const T3 = await open({ anon: true, state: s3, config }); await T3.page.waitForTimeout(900); const st3 = await T3.state();
    T3.ok(st3.out.length === 0 && db.rows.some(r => r.name === 'Rhea' && r.mode === 'endless' && r.score === 4) && !db.rows.some(r => r.score === 99999), 'an impossible score is dropped, and the scores behind it still post');
    T3.errs.splice(0, T3.errs.length, ...T3.errs.filter(e => !/400/.test(e))); fails += await T3.done(); }

  // 5. Stepping back a day
  reset();
  { const s = base(); s.day = '2026-12-05'; s.view = 'board';
    const T = await open({ anon: true, state: s, config }); const { page } = T;
    T.ok(await page.locator('.step button').first().isDisabled(), 'day 1 has no earlier day');
    fails += await T.done();
    const s2 = base(); s2.day = '2026-12-06'; s2.view = 'board';
    const T2 = await open({ anon: true, state: s2, config, date: new Date(2026, 11, 6, 9, 0, 0) });
    T2.ok(/No scores for this day yet/.test(await T2.text()), 'an empty day says so');
    await T2.page.locator('.step button').first().click(); await T2.page.waitForTimeout(500);
    T2.ok(/Daily Trivia № 1/.test(await T2.text()) && /Mira/.test(await T2.text()), 'the previous day’s board loads');
    fails += await T2.done(); }

  // ---- moving to another phone with a transfer code
  { const s = { ...base(), name: 'Vaibhav S', how: 1, view: 'me', daily: { [DAY]: finished({ done: true }) }, life: { runs: 1, top: 640, fin: 1, light: 0, qs: 5, sm: 1, sn: 1, sl: DAY, sweep: 0, allin: 0, games: { geo: 2 } }, badges: { 'runs:1': 'before' } };
    const T = await open({ anon: true, state: s, config }); const { page } = T; const dev = (await T.state()).dev;
    await page.locator('.toggles .btn', { hasText: 'Move to another phone' }).click(); await page.waitForTimeout(300);
    T.ok(/Move To Another Phone/.test(await T.text()) && await page.locator('.move').count() === 2, 'Settings opens the transfer screen, with a way out and a way in');
    await page.locator('.move .btn', { hasText: 'Get a transfer code' }).click(); await page.waitForTimeout(500);
    T.ok((await page.locator('.move .code').innerText()).trim() === 'AB12C D34EF' && db.saved && db.saved.p_device === dev && db.saved.p_payload.name === 'Vaibhav S' && db.saved.p_payload.dev === dev && db.saved.p_payload.badges['runs:1'] === 'before' && Object.keys(db.saved.p_payload.daily).length === 1, 'a code is shown, and the copy that went up holds the name, the device id, the runs and the milestones');
    await T.shot('m-give'); fails += await T.done();
    // the other phone: nothing saved yet
    const T2 = await open({ anon: true, state: { ...base(), view: 'daily' }, config }); const p2 = T2.page; const other = (await T2.state()).dev;
    T2.ok(/Welcome To Daily Vibe/.test(await T2.text()) && other !== dev, 'a new phone starts at the name screen, with a device id of its own');
    await p2.locator('.linkb', { hasText: 'Bring your progress here' }).click(); await p2.waitForTimeout(300);
    await p2.locator('#move-code').fill('0000000000'); await p2.locator('.move .btn', { hasText: 'Find my progress' }).click(); await p2.waitForTimeout(500);
    T2.ok(/No progress was found under that code/.test(await T2.text()), 'a wrong code says so');
    await p2.locator('#move-code').fill('ab12c-d34ef'); await p2.locator('.move .btn', { hasText: 'Find my progress' }).click(); await p2.waitForTimeout(500);
    T2.ok(/Found: Vaibhav S, with 1 finished daily trivia run/.test((await T2.text()).replace(/\s+/g, ' ')) && /nothing is lost/.test(await T2.text()), 'the right code, typed in lower case with a dash, finds the player');
    await T2.shot('m-take');
    await p2.locator('.move .btn', { hasText: 'Bring it to this phone' }).click(); await p2.waitForTimeout(1200);
    const st2 = await T2.state();
    T2.ok(st2.name === 'Vaibhav S' && st2.dev === dev && st2.daily[DAY] && st2.daily[DAY].total === 640 && st2.badges['runs:1'] === 'before' && st2.life.runs === 1, 'after one tap the new phone has the name, the same place on the leaderboard, the run and the milestones');
    T2.ok(/Games/.test(await T2.text()) && /Single Games/.test(await T2.text()) && !/Welcome To Daily Vibe/.test(await T2.text()), 'and opens on the Games tab, with no name to type');
    fails += await T2.done(); }

  // 9. The share button waits for its card. A friend's link once arrived as the plain score card because he tapped Share before the
  //    card's link had come back; and the rank was missing from cards because the board was read before the score had landed.
  reset();
  { const seeded = () => ({ ...base(), name: 'Vaibhav S', how: 1, view: 'daily', out: [{ mode: 'daily', day: DAY, score: 640 }], daily: { [DAY]: finished({ done: true }) } });
    const stub = page => page.evaluate(() => { window.__shared = null; navigator.share = d => { window.__shared = d; return Promise.resolve(); }; });
    db.shareDelay = 1500; db.shares = []; db.posts = [];
    const T = await open({ anon: true, state: seeded(), config }); const { page } = T, btn = page.locator('#dock .btn'); await stub(page); await page.waitForTimeout(500);
    T.ok(await btn.count() === 1 && await btn.isDisabled() && /^Preparing your card…$/.test((await btn.innerText()).trim()), 'while the card is being registered, the share button says so and cannot be tapped: ' + (await btn.innerText()));
    await page.waitForFunction(() => !document.querySelector('#dock .btn').disabled, null, { timeout: 5000 });
    T.ok(/^Share result$/.test((await btn.innerText()).trim()), 'when the card is ready the button reads Share result');
    await btn.click(); await page.waitForTimeout(200); const got = await page.evaluate(() => window.__shared), sh = db.shares[db.shares.length - 1];
    T.ok(got && /\/c\/42\/\?k=[a-z0-9]+$/.test(got.url), 'and the first tap sends the card with every round on it, never the plain score link: ' + JSON.stringify(got));
    T.ok(db.shares.length === 1 && db.posts.length === 1 && sh.p_rank === 2 && sh.p_of === 3, 'the score reached the board first, so the card carries the rank: ' + JSON.stringify({ rank: sh.p_rank, of: sh.p_of }));
    await T.reload(); await page.waitForTimeout(400); T.ok(!(await btn.isDisabled()) && /^Share result$/.test((await btn.innerText()).trim()) && db.shares.length === 1, 'a card that is already registered is not waited for again: ' + JSON.stringify({ off: await btn.isDisabled(), text: await btn.innerText(), shares: db.shares.length, sc: (await T.state()).daily[DAY].sc }));
    fails += await T.done();
    // the numbers cannot be registered: the button opens as soon as that is known, with the plain score card
    reset(); db.noShare = true;
    const T2 = await open({ anon: true, state: seeded(), config }); const p2 = T2.page, b2 = p2.locator('#dock .btn'); await stub(p2);
    await p2.waitForFunction(() => { const b = document.querySelector('#dock .btn'); return b && !b.disabled && /Share result/.test(b.textContent); }, null, { timeout: 5000 });
    await b2.click(); await p2.waitForTimeout(200); const fb = await p2.evaluate(() => window.__shared);
    T2.ok(fb && /\/s\/640\/$/.test(fb.url), 'if the card cannot be registered, the plain score card is shared: ' + JSON.stringify(fb));
    T2.errs.splice(0, T2.errs.length, ...T2.errs.filter(e => !/new_share|400/.test(e))); fails += await T2.done();
    // no answer at all: sharing is never taken away, the button opens by itself after six seconds
    reset(); db.shareDelay = 20000;
    const T3 = await open({ anon: true, state: seeded(), config }); const p3 = T3.page, b3 = p3.locator('#dock .btn'); await stub(p3); await p3.waitForTimeout(4500);
    T3.ok(await b3.isDisabled(), 'after four and a half seconds with no answer the button is still waiting');
    await p3.waitForFunction(() => !document.querySelector('#dock .btn').disabled, null, { timeout: 3000 });
    await b3.click(); await p3.waitForTimeout(200); const late = await p3.evaluate(() => window.__shared);
    T3.ok(late && /\/s\/640\/$/.test(late.url), 'after six seconds it opens with the plain score card: ' + JSON.stringify(late));
    fails += await T3.done(); db.shareDelay = 0; }

  // 10. Found again by name. Two players' phones came back as strangers every day: each shared link they opened landed in a browser
  //     with nothing saved. One typed his name again and replayed the day's run for a second, perfect score.
  { const OLD = '11111111-2222-4333-8444-555555555555', saved = () => ({ ...base(), name: 'Akshay', dev: OLD, how: 1, daily: { [DAY]: finished({ done: true }) }, life: { runs: 3, top: 640, fin: 2, light: 1, qs: 15, sm: 3, sn: 3, sl: DAY, sweep: 0, allin: 0, hard: 0, nohint: 0, bolt5: 0, games: { geo: 6 } }, badges: { 'runs:1': '2026-12-03' }, seen: { geo: ['nile-fan'] } });
    const type = async (page, name) => { await page.locator('#player-name').fill(name); await page.locator('#dock .btn').click(); await page.waitForTimeout(500); };
    // a. a browser with nothing saved, a player with a save: the name brings everything back, and today's run stays played
    reset(); db.rows.push({ day: DAY, mode: 'daily', name: 'Akshay', score: 640, t: 9, device: OLD, detail: '212211' }); db.saves[OLD] = { name: 'Akshay', payload: saved(), rev: 4 };
    const T = await open({ anon: true, state: { ...base(), view: 'daily' }, config }); const { page } = T;
    T.ok(/Welcome To Daily Vibe/.test(await T.text()), 'a browser with nothing saved asks for a name');
    await type(page, 'akshay'); const t1 = (await T.text()).replace(/\s+/g, ' ');
    T.ok(/Welcome back\?/.test(t1) && /akshay has played before/i.test(t1) && /1 daily trivia run on the leaderboard, the latest today/.test(t1) && (await T.state()).name === '', 'a name already on the leaderboard is recognized, in any capitals, and nothing is assumed yet: ' + t1.slice(0, 150));
    await T.shot('k-known');
    await page.locator('#dock .btn', { hasText: 'That is me' }).click(); await page.waitForTimeout(1200); const st = await T.state();
    T.ok(st.name === 'Akshay' && st.dev === OLD && st.daily[DAY] && st.daily[DAY].done && st.life.runs === 3 && st.badges['runs:1'] === '2026-12-03' && st.rev === 4, 'That is me: the same player on the leaderboard, with the streak, the badges and today’s trivia: ' + JSON.stringify({ name: st.name, dev: st.dev, done: st.daily[DAY] && st.daily[DAY].done, runs: st.life && st.life.runs }));
    T.ok(/640/.test(await T.text()) && !/Start the clock|Round 1 of 5/.test(await T.text()) && await page.locator('.stamp, .verdict, .rankline').count() > 0, 'today’s trivia opens on its result: it cannot be played again');
    T.ok(db.posts.length === 0, 'and nothing new was posted to the leaderboard');
    fails += await T.done();
    // b. the same, for a player from before saves existed: the place on the leaderboard carries over, and a day already on the board is not offered again
    reset(); db.rows.push({ day: DAY, mode: 'daily', name: 'Akshay', score: 940, t: 9, device: OLD, detail: '220221' });
    const T2 = await open({ anon: true, state: { ...base(), view: 'daily' }, config }); const p2 = T2.page;
    await type(p2, 'Akshay'); await p2.locator('#dock .btn', { hasText: 'That is me' }).click(); await p2.waitForTimeout(900); const s2 = await T2.state(), x2 = (await T2.text()).replace(/\s+/g, ' ');
    T2.ok(s2.name === 'Akshay' && s2.dev === OLD && s2.played && s2.played[DAY] && s2.played[DAY].score === 940, 'with no save to bring back, the browser still carries on as that player: ' + JSON.stringify({ dev: s2.dev, played: s2.played }));
    T2.ok(/Already Played Today/.test(x2) && /940 Points/.test(x2) && !/Start the clock/.test(x2) && await p2.locator('.sq i').count() === 6, 'today’s trivia, already on the board, is shown as played with its squares, and is not offered again: ' + x2.slice(0, 120));
    await T2.shot('k-played');
    await p2.locator('.tabs button', { hasText: 'Games' }).click(); await p2.waitForTimeout(300); T2.ok(/Already played: 940 points/.test(await T2.text()), 'the Games tab says so too');
    await p2.locator('.today .btn').first().click(); await p2.waitForTimeout(300); T2.ok(/Already Played Today/.test(await T2.text()), 'and its button leads to the score, not to a new run');
    await T2.reload(); T2.ok(/Already Played Today/.test(await T2.text()) && db.posts.length === 0, 'a refresh changes nothing, and no second score is posted');
    fails += await T2.done();
    // c. someone else with the same name picks another
    reset(); db.rows.push({ day: DAY, mode: 'daily', name: 'Akshay', score: 940, t: 9, device: OLD, detail: '220221' });
    const T3 = await open({ anon: true, state: { ...base(), view: 'daily' }, config }); const p3 = T3.page;
    await type(p3, 'Akshay'); await p3.locator('#dock .btn', { hasText: 'I am someone else' }).click(); await p3.waitForTimeout(300);
    T3.ok(/belongs to another player/.test(await p3.locator('.namebox .err').innerText()) && await p3.locator('#player-name').inputValue() === 'Akshay' && (await T3.state()).name === '', 'someone else is sent back to pick a different name');
    await type(p3, 'Akshay J'); await p3.waitForTimeout(300); T3.ok((await T3.state()).name === 'Akshay J' && (await T3.state()).dev !== OLD && !/Welcome Back/.test(await T3.text()), 'a name nobody holds starts a new player');
    fails += await T3.done();
    // d. two browsers, one player: what the first has done reaches the second when it opens
    reset(); const DEV = '22222222-3333-4444-8555-666666666666';
    const A = await open({ anon: true, state: { ...base(), name: 'Vaibhav S', dev: DEV, how: 1, view: 'home', out: [{ mode: 'daily', day: DAY, score: 640 }], daily: { [DAY]: finished({ done: true }) } }, config });
    await A.page.locator('#snd').click(); await A.page.waitForTimeout(5200); // any change is saved after a pause
    A.ok(db.saves[DEV] && db.saves[DEV].rev === 1 && db.saves[DEV].payload.daily[DAY].done && db.saves[DEV].payload.dev === DEV && db.saves[DEV].payload.free === undefined && (await A.state()).rev === 1, 'a named player’s progress is kept with the leaderboard a few seconds after it changes: ' + JSON.stringify({ rev: db.saves[DEV] && db.saves[DEV].rev }));
    fails += await A.done();
    const Bn = await open({ anon: true, state: { ...base(), name: 'Vaibhav S', dev: DEV, how: 1, view: 'daily' }, config }); await Bn.page.waitForTimeout(700); const sb = await Bn.state();
    Bn.ok(sb.daily[DAY] && sb.daily[DAY].done && sb.rev === 1 && /640/.test(await Bn.text()) && !/Start the clock/.test(await Bn.text()), 'a second browser holding the same player opens on today’s finished run, not on a new one');
    fails += await Bn.done();
    // e. a database without saves, and a name another player holds, refused when the score is posted
    reset(); db.noSaves = true; db.rows.push({ day: DAY, mode: 'daily', name: 'Akshay', score: 940, t: 9, device: OLD, detail: '220221' });
    const T5 = await open({ anon: true, state: { ...base(), name: 'Akshay', dev: DEV, how: 1, view: 'daily', out: [{ mode: 'daily', day: DAY, score: 640 }], daily: { [DAY]: finished({ done: true }) } }, config }); await T5.page.waitForTimeout(900);
    T5.ok((await T5.state()).name === '' && db.rows.filter(r => r.name === 'Akshay').length === 1, 'a score under a name that belongs to another player is refused, and the name is asked for again');
    T5.errs.splice(0, T5.errs.length, ...T5.errs.filter(e => !/submit_run|save_progress|40[04]/.test(e))); fails += await T5.done(); }

  // 11. Daily Puzzles has its own board: a finished puzzle day posts once with five squares, and the board lists it
  { reset(); const PD = '2026-12-11', dev = '33333333-3333-4333-8333-333333333333';
    db.rows.push({ day: PD, mode: 'puzzle', name: 'Mira', score: 455, t: 1, device: 'a', detail: '22212' }, { day: PD, mode: 'puzzle', name: 'Jonas', score: 210, t: 2, device: 'b', detail: '10120' }, { day: PD, mode: 'daily', name: 'Mira', score: 900, t: 3, device: 'a', detail: '222221' });
    const res = [['line', 100], ['word', 60], ['num', 25], ['card', 100], ['split', 87]].map(([g, score]) => ({ g, score, note: 'x' }));
    const s = { ...base(), day: PD, name: 'Asha', dev, how: 1, view: 'puz', puz: { [PD]: { n: 1, idx: 4, go: 1, cur: { r: res[4] }, res: res.slice(0, 4), done: false } } };
    const T = await open({ anon: true, state: s, config, date: new Date(2026, 11, 11, 10, 0, 0) }); const { page } = T, flat = t => t.replace(/\s+/g, ' ').trim();
    await T.dock(); await page.waitForTimeout(700);
    const post = db.posts.find(p => p.p_mode === 'puzzle');
    T.ok(/372 of a possible 500/.test(flat(await T.text())) && post && post.fn === 'submit_run' && post.p_day === PD && post.p_score === 372 && post.p_detail === '21022' && post.p_name === 'Asha' && post.p_device === dev, 'finishing the fifth game posts the puzzle score with its five squares: ' + JSON.stringify(post && [post.p_score, post.p_detail]));
    await page.locator('#dock .btn', { hasText: 'Leaderboard' }).click(); await page.waitForTimeout(900);
    const rows = await page.locator('.rows.reg li').allInnerTexts(), t = flat(await T.text());
    T.ok(rows.length === 3 && /Mira/.test(rows[0]) && /455/.test(rows[0]) && /Asha/.test(rows[1]) && /you/.test(rows[1]) && /372/.test(rows[1]) && /Jonas/.test(rows[2]) && /2nd/.test(t) && /of 3 so far today/.test(t), 'the Daily Puzzles board lists three players in order, this one second: ' + rows.map(r => flat(r)).join(' | '));
    T.ok(await page.locator('.rows.reg li').nth(0).locator('.sq i').count() === 5 && await page.locator('.rows.reg li').nth(0).locator('.sq i.fin').count() === 0 && await page.locator('.place .sq i').count() === 5 && /Today, Daily Puzzles № 1/.test(t) && !/900/.test(t), 'each row shows five squares and no Final Clue diamond; trivia scores are not mixed in'); await T.shot('b-puzzle');
    await page.locator('.seg button', { hasText: 'Daily Trivia' }).click(); await page.waitForTimeout(700);
    T.ok(/Daily Trivia № 7/.test(flat(await T.text())) && /900/.test(await T.text()) && !/455/.test(await T.text()), 'the Daily Trivia board for the same day keeps to trivia scores');
    await page.locator('.seg button', { hasText: 'Daily Puzzles' }).click(); await page.waitForTimeout(500); await page.locator('.step button[aria-label="Previous day"]').isDisabled().then(v => T.ok(v, 'there is no puzzle day before № 1 to step back to'));
    await T.reload(); T.ok(db.posts.filter(p => p.p_mode === 'puzzle').length === 1 && (await T.state()).sent[PD + '|puzzle'] === 372, 'the puzzle score is sent once');
    fails += await T.done(); }

  server.close();
  console.log(fails ? `${fails} FAILED` : 'LEADERBOARD: ALL CHECKS PASSED'); process.exit(fails ? 1 : 0);
})().catch(e => { console.error(e); server.close(); process.exit(1); });
