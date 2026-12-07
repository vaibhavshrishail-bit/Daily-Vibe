// Map plates can be zoomed with the buttons or a pinch, and a pin dropped while zoomed lands under the finger.
const { open } = require('./lib');
const state = { v: 1, mute: true, calm: true, seen: { geo: [], lang: [], est: [], exp: [], hist: [], sky: [], life: [], arts: [] }, daily: {}, view: 'free:geo', day: '2026-12-05' };
(async () => {
  let fails = 0;
  { const T = await open({ state: { ...state, free: { mode: 'geo', id: 'nile-fan', sv: {} } }, wait: 700 }), { page } = T;
    const vb = () => page.locator('.plate-svg').evaluate(s => s.getAttribute('viewBox').split(' ').map(Number)), box = () => page.locator('.plate-svg').boundingBox(), free = async () => (await T.state()).free;
    const full = await vb(); T.ok(await page.locator('.z-ctl button').count() === 2 && await page.locator('.z-ctl button').nth(1).isDisabled() && /zoom in/.test(await T.text()), 'a map plate has zoom buttons and says so');
    await page.locator('.z-ctl button').first().click(); await page.locator('.z-ctl button').first().click(); let v = await vb();
    T.ok(Math.abs(v[2] - full[2] / 2.56) < 0.5 && Math.abs(v[3] / v[2] - full[3] / full[2]) < 0.001 && (await box()).width > 300, `two taps on + show a part ${(full[2] / v[2]).toFixed(2)} times closer, and the plate keeps its size`);
    await T.shot('z-in');
    // a tap while zoomed: the pin's tip is drawn where the finger landed
    const b = await box(), tx = b.x + b.width * 0.31, ty = b.y + b.height * 0.62; await page.touchscreen.tap(tx, ty); await page.waitForTimeout(250);
    const pin = await page.locator('.ov .pin').evaluate(g => /translate\(([-\d.]+),([-\d.]+)\)(?: scale\(([\d.]+)\))?/.exec(g.getAttribute('transform')).slice(1).map(Number));
    const sx = b.x + (pin[0] - v[0]) / v[2] * b.width, sy = b.y + (pin[1] - v[1]) / v[3] * b.height;
    T.ok(Math.hypot(sx - tx, sy - ty) < 1.5 && pin[2] > 0.3 && pin[2] < 0.5 && (await free()).sv.g.length === 2, `the pin lands under the finger while zoomed (off by ${Math.hypot(sx - tx, sy - ty).toFixed(2)} px) and is drawn at its usual size`);
    const g1 = (await free()).sv.g; await page.locator('.z-ctl button').nth(1).click(); await page.locator('.z-ctl button').nth(1).click(); v = await vb();
    T.ok(v.every((x, i) => Math.abs(x - full[i]) < 0.01) && JSON.stringify((await free()).sv.g) === JSON.stringify(g1) && await page.locator('.z-ctl button').nth(1).isDisabled(), 'zooming back out shows the whole plate again and leaves the pin where it was');
    // a two-finger pinch zooms and never drops or moves a pin
    const cdp = await page.context().newCDPSession(page), cx = b.x + b.width / 2, cy = b.y + b.height / 2, touch = (type, pts) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: pts.map((p, i) => ({ x: p[0], y: p[1], id: i })) });
    await touch('touchStart', [[cx - 30, cy]]); await touch('touchMove', [[cx - 30, cy], [cx + 30, cy]]); for (const d of [40, 60, 90, 120]) await touch('touchMove', [[cx - d, cy], [cx + d, cy]]); await touch('touchEnd', []); await page.waitForTimeout(250);
    v = await vb(); T.ok(v[2] < full[2] / 2.5 && JSON.stringify((await free()).sv.g) === JSON.stringify(g1), `a pinch zooms in (${(full[2] / v[2]).toFixed(2)} times) and leaves the pin alone`);
    await touch('touchStart', [[cx - 120, cy]]); await touch('touchMove', [[cx - 120, cy], [cx + 120, cy]]); for (const d of [90, 60, 30, 15]) await touch('touchMove', [[cx - d, cy], [cx + d, cy]]); await touch('touchEnd', []); await page.waitForTimeout(250);
    v = await vb(); T.ok(Math.abs(v[2] - full[2]) < 0.5, 'pinching in returns to the whole plate');
    await T.dock(); await page.waitForTimeout(500); T.ok(await page.locator('.stamp').count() === 1 && await page.locator('.z-ctl button').count() === 2, 'the reveal plate can be zoomed too');
    await page.locator('.z-ctl button').first().click(); T.ok((await vb())[2] < full[2] - 1, 'and zooms'); await T.shot('z-reveal'); fails += await T.done(); }
  // a plate with options rather than a pin: one finger slides the zoomed view
  { const T = await open({ state: { ...state, free: { mode: 'geo', id: 'balkhash', sv: {} } }, wait: 700 }), { page } = T;
    const vb = () => page.locator('.plate-svg').evaluate(s => s.getAttribute('viewBox').split(' ').map(Number)), full = await vb();
    T.ok(await page.locator('.z-ctl button').count() === 2 && await page.locator('.opt').count() >= 2, 'a plate with answer options has zoom buttons as well');
    await page.locator('.z-ctl button').first().click(); await page.locator('.z-ctl button').first().click(); const v0 = await vb(), b = await page.locator('.plate-svg').boundingBox();
    const cdp = await page.context().newCDPSession(page), touch = (type, pts) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: pts.map((p, i) => ({ x: p[0], y: p[1], id: i })) });
    await touch('touchStart', [[b.x + 200, b.y + 120]]); for (const d of [20, 40, 60]) await touch('touchMove', [[b.x + 200 - d, b.y + 120 - d / 2]]); await touch('touchEnd', []); await page.waitForTimeout(200);
    const v1 = await vb(); T.ok(v1[0] > v0[0] + 5 && v1[1] > v0[1] + 2 && Math.abs(v1[2] - v0[2]) < 0.01, `one finger slides the zoomed view (${v0[0].toFixed(0)},${v0[1].toFixed(0)} to ${v1[0].toFixed(0)},${v1[1].toFixed(0)})`);
    await page.locator('.opt').first().click(); T.ok(await page.locator('.opt[aria-pressed="true"]').count() === 1, 'the options still work'); fails += await T.done(); }
  console.log(fails ? `${fails} FAILED` : 'MAP ZOOM: ALL CHECKS PASSED'); process.exit(fails ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
