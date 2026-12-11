// Draws one link-preview picture for every possible daily score (0 to 1,500), so a shared result is a single tappable card
// that shows the score. Run when the look changes (about three minutes):
//   NODE_PATH=$(npm root -g) node build/scorecards.js      (needs the local test server on port 8767)
const { chromium } = require('playwright'), path = require('path'), fs = require('fs'), sharp = require('sharp');
const OUT = path.join(__dirname, '../share'), MAX = 1500;
// The look is the detailed card's (build/cardkit.js): the DV mark, faint gold contour lines, the phthalo ridge. Only the score differs
// from card to card, so this plain card and the detailed one read as the same thing. Keep the two in step when the look changes.
const W = 1200, H = 630;
const MARK = w => `<svg viewBox="0 0 28 28" width="${w}" height="${w}" aria-hidden="true"><defs><linearGradient id="mk-n" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#4de8ff"/><stop offset="1" stop-color="#ff4fa3"/></linearGradient><linearGradient id="mk-g" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#1f7a5c"/><stop offset="1" stop-color="#05120c"/></linearGradient><linearGradient id="mk-au" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff3c9"/><stop offset=".5" stop-color="#ecca74"/><stop offset="1" stop-color="#b98c30"/></linearGradient></defs><rect x="1" y="1" width="26" height="26" rx="7" fill="url(#mk-g)" stroke="url(#mk-n)" stroke-width="1.1"/><text x="14" y="19.3" text-anchor="middle" font-family="Marcellus,Georgia,serif" font-size="14.6" letter-spacing="-.5" fill="url(#mk-au)">DV</text></svg>`;
const FONTS = `@font-face{font-family:"Marcellus";src:url(fonts/marcellus.woff2) format("woff2");font-weight:400}@font-face{font-family:"Exo 2";src:url(fonts/exo2.woff2) format("woff2");font-weight:100 900}`;
const R = [[0, .945], [.14, .885], [.28, .955], [.44, .865], [.57, .945], [.71, .89], [.86, .96], [1, .905]].map(([x, y]) => `${(x * W).toFixed(0)} ${(y * H).toFixed(0)}`);
const page1 = TOPO => `<!DOCTYPE html><meta charset="utf-8"><body style="margin:0;width:${W}px;height:${H}px;background:#07120e;position:relative;overflow:hidden;font-family:'Exo 2'"><style>${FONTS}</style>
<svg viewBox="0 0 ${W} ${H}" style="position:absolute;inset:0">${TOPO}<path d="M0 ${H}L${R.join('L')}L${W} ${H}Z" fill="#12402f"/><path d="M${R.join('L')}" fill="none" stroke="#4de8ff" stroke-width="3"/></svg>
<div style="position:absolute;left:84px;top:52px;display:flex;align-items:center;gap:16px">${MARK(60)}<div style="font:400 56px/1 Marcellus;color:#e6c36a;letter-spacing:.04em">Daily Vibe</div></div>
<div id="n" style="position:absolute;left:80px;top:124px;font:400 272px/1 Marcellus;color:#e6c36a;letter-spacing:0">0</div>
<div style="position:absolute;left:88px;top:412px;font:600 38px/1.35 'Exo 2';color:#e8f0ea">points in the daily run<br><span style="color:#ff4fa3;font-weight:700">Can you beat it?</span></div></body>`;
(async () => {
  fs.mkdirSync(OUT, { recursive: true });
  const T = await import('../src/topo.mjs'), O = { w: W, h: H, seed: 11, hills: 8, step: 14, levels: 14 }, P = T.pathsOf(T.isolines(T.land(O), O));
  const TOPO = `<path d="${P.reg}" fill="none" stroke="#e6c36a" stroke-opacity=".1" stroke-width="2.2"/><path d="${P.idx}" fill="none" stroke="#e6c36a" stroke-opacity=".2" stroke-width="3"/>`;
  const tmp = path.join(__dirname, '../dist/_score.html'); fs.writeFileSync(tmp, page1(TOPO));
  const browser = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox'] });
  const page = await browser.newPage({ viewport: { width: 1200, height: 630 } }); await page.goto('http://127.0.0.1:8767/dist/_score.html'); await page.evaluate(() => document.fonts.ready); await page.waitForTimeout(400);
  let bytes = 0; const from = +(process.argv[2] || 0), to = +(process.argv[3] || MAX);
  for (let n = from; n <= to; n++) {
    await page.evaluate(v => { document.getElementById('n').textContent = v; }, n.toLocaleString('en-US'));
    const png = await sharp(await page.screenshot()).png({ palette: true, colours: 16, dither: 0, effort: 9 }).toBuffer();
    fs.writeFileSync(path.join(OUT, n + '.png'), png); bytes += png.length; if (n % 250 === 0) console.log(n, Math.round(bytes / 1024) + ' KB so far');
  }
  fs.unlinkSync(tmp); await browser.close(); console.log('score cards', from, 'to', to, 'written:', Math.round(bytes / 1048576 * 10) / 10, 'MB');
})();
