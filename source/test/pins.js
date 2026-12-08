// Pin fairness at iPhone size: the stated target, credit for the right river, and islands that can be seen.
const path = require('path'), { open } = require('./lib');
global.window = global; require(path.join(__dirname, '../dist/bank-geo.js')); require(path.join(__dirname, '../dist/plates.js'));
const GEO = Object.values(global).find(v => Array.isArray(v) && v[0] && v[0].kind && v[0].views), R = id => GEO.find(r => r.id === id);
const base = (id, g) => ({ v: 1, mute: false, calm: false, seen: { geo: [id], lang: [], est: [], exp: [] }, daily: {}, free: { mode: 'geo', id, sv: g ? { g, h: 0 } : {} }, view: 'free:geo', day: '2026-12-05' });
let fails = 0;
(async () => {
  // 1. The hairpin: the clue rings the spot, the globe screen keeps the instruction in view, and a pin at the river's mouth earns the river credit
  { const r = R('tsangpo'), line = r.overlay.coordinates.flat(), mouth = line.reduce((a, p) => p[1] < a[1] ? p : a, line[0]);
    let T = await open({ state: base('tsangpo') }); let { page } = T;
    T.ok(await page.locator('.plate .pl-ring').count() === 1 && /pin the ringed hairpin, the bend where it turns/.test(await page.locator('.prompt').innerText()), 'the plate rings the bend and the prompt points to the ring');
    T.ok(/^Pin\s*The ringed hairpin bend, not the river’s source or its mouth\. Full marks within 130 km\. Elsewhere on the river earns 60%\.$/.test((await page.locator('.goal').innerText()).replace(/\n/g, ' ')), 'the target line: ' + (await page.locator('.goal').innerText()).replace(/\n/g, ' '));
    await T.shot('p-hairpin-clue');
    await T.dock(0); await page.waitForTimeout(600);
    T.ok(await page.locator('.goal').isVisible() && /ringed hairpin/.test(await page.locator('.goal').innerText()) && await page.locator('.thumb .pl-ring').count() === 1, 'while pinning on the globe, the target line and the ringed clue stay on screen');
    await page.screenshot({ path: path.join(__dirname, 'shots', 'p-hairpin-globe.png') }); fails += await T.done();
    T = await open({ state: base('tsangpo', mouth.map(v => +v.toFixed(3))) }); page = T.page;
    await T.dock(await page.locator('#dock .btn').count() - 1); await page.waitForTimeout(1200);
    const st = (await T.state()).free.sv.r;
    T.ok(st.along === true && st.score === 60 && st.km > 500, `a pin at the river’s mouth, ${Math.round(st.km)} km from the bend, scores ${st.score}`);
    T.ok(/^Right river, wrong spot: the Great Bend of the Yarlung Tsangpo was [\d,]+ km \([\d,]+ mi\) away\.$/.test(await page.locator('.verdict').innerText()), 'verdict: ' + await page.locator('.verdict').innerText());
    T.ok(/Your pin is on the river, which earns 60% of the round\. Full marks needed a pin within 130 km of the Great Bend/.test(await T.text()), 'the reveal explains the score');
    await page.screenshot({ path: path.join(__dirname, 'shots', 'p-hairpin-river.png') }); fails += await T.done();
    T = await open({ state: base('tsangpo', [77.2, 28.6]) }); page = T.page; // Delhi: the wrong place entirely
    await T.dock(await page.locator('#dock .btn').count() - 1); await page.waitForTimeout(900);
    const off = (await T.state()).free.sv.r; T.ok(!off.along && off.score < 30 && /Scoring: full marks within 130 km/.test(await T.text()), `a pin far from the river gets no river credit (${off.score})`); fails += await T.done();
    T = await open({ state: base('tsangpo', [r.answer.lon + 0.3, r.answer.lat]) }); page = T.page;
    await T.dock(await page.locator('#dock .btn').count() - 1); await page.waitForTimeout(900);
    const hit = (await T.state()).free.sv.r; T.ok(!hit.along && hit.score === 100, 'a pin on the bend still scores in full'); fails += await T.done(); }

  // 2. The Diomedes: the islands are on the globe, and the result zooms in far enough to see them
  { const r = R('diomede'), T = await open({ state: base('diomede', [r.answer.lon + 0.12, r.answer.lat + 0.03]) }), { page } = T;
    await T.dock(await page.locator('#dock .btn').count() - 1); await page.waitForTimeout(2200);
    T.ok((await T.state()).free.sv.r.score === 100, 'a pin beside the islands scores in full');
    // count buff-colored (land) pixels in a small box around the center of the result globe: with no islands drawn there would be none
    const land = await page.locator('.globe canvas').evaluate(c => { const x = c.getContext('2d'), w = c.width, h = c.height, s = Math.round(w * 0.075), d = x.getImageData(Math.round(w / 2 - s), Math.round(h / 2 - s), 2 * s, 2 * s).data; let n = 0; for (let i = 0; i < d.length; i += 4) if (d[i] > 200 && d[i + 1] > 190 && d[i + 2] > 130 && d[i + 2] < 215) n++; return n; });
    T.ok(land > 120, `the islands are drawn at the center of the result view (${land} land pixels)`);
    await page.screenshot({ path: path.join(__dirname, 'shots', 'p-diomede.png') }); fails += await T.done(); }
  console.log(fails ? `${fails} FAILED` : 'PIN FAIRNESS: ALL CHECKS PASSED'); process.exit(fails ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
