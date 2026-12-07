// Draws one link-preview picture for every possible daily score (0 to 1,500), so a shared result is a single tappable card
// that shows the score. Run when the look changes (about three minutes):
//   NODE_PATH=$(npm root -g) node build/scorecards.js      (needs the local test server on port 8767)
const { chromium } = require('playwright'), path = require('path'), fs = require('fs'), sharp = require('sharp');
const OUT = path.join(__dirname, '../share'), MAX = 1500;
const MARK = w => `<svg viewBox="0 0 26 26" width="${w}" height="${w}"><path d="M2 20c5 0 5-6 9-6 3 0 3 3 6 3s4-4 7-4" fill="none" stroke="#4de8ff" stroke-width="2.4" stroke-linecap="round"/><path d="M9.5 13.2c-4-2.6-3.2-9 2.2-9.2 5.4-.2 6.8 5.8 3 8.8" fill="none" stroke="#ff4fa3" stroke-width="2.4" stroke-linecap="round"/></svg>`;
const FONTS = `@font-face{font-family:"Marcellus";src:url(fonts/marcellus.woff2) format("woff2");font-weight:400}@font-face{font-family:"Exo 2";src:url(fonts/exo2.woff2) format("woff2");font-weight:100 900}`;
const waves = (w, h, n) => Array.from({ length: n }, (_, k) => { let d = ''; for (let i = 0; i <= 60; i++) { const x = i * w / 60, y = h * 0.2 + k * h * 0.075 + Math.sin(i / 6 + k * 1.3) * h * 0.022 + Math.sin(i / 2.3 + k) * h * 0.007; d += (i ? 'L' : 'M') + x.toFixed(1) + ' ' + y.toFixed(1); } return `<path d="${d}" fill="none" stroke="#15303a" stroke-width="2.5"/>`; }).join('');
const ridge = (w, h) => `<svg viewBox="0 0 ${w} ${h}" style="position:absolute;inset:0"><path d="M0 ${h} L0 ${h * 0.93} L${w * 0.14} ${h * 0.86} L${w * 0.28} ${h * 0.95} L${w * 0.44} ${h * 0.84} L${w * 0.57} ${h * 0.94} L${w * 0.71} ${h * 0.87} L${w * 0.86} ${h * 0.96} L${w} ${h * 0.89} L${w} ${h} Z" fill="#173a43"/><path d="M0 ${h * 0.93} L${w * 0.14} ${h * 0.86} L${w * 0.28} ${h * 0.95} L${w * 0.44} ${h * 0.84} L${w * 0.57} ${h * 0.94} L${w * 0.71} ${h * 0.87} L${w * 0.86} ${h * 0.96} L${w} ${h * 0.89}" fill="none" stroke="#4de8ff" stroke-width="3"/><path d="M${w * 0.44} ${h * 0.84} L${w * 0.57} ${h * 0.94} L${w * 0.5} ${h} L${w * 0.435} ${h} Z M${w * 0.14} ${h * 0.86} L${w * 0.28} ${h * 0.95} L${w * 0.2} ${h} L${w * 0.135} ${h} Z M${w * 0.71} ${h * 0.87} L${w * 0.86} ${h * 0.96} L${w * 0.78} ${h} L${w * 0.705} ${h} Z" fill="#0f2a31"/><path d="M${w * 0.44} ${h * 0.84} V${h * 0.775}" stroke="#e8f0ea" stroke-width="5"/><path d="M${w * 0.44} ${h * 0.775} l40 12 l-40 12 Z" fill="#ff4fa3"/></svg>`;
const html = `<!DOCTYPE html><meta charset="utf-8"><body style="margin:0;width:1200px;height:630px;background:#0b161b;position:relative;overflow:hidden;font-family:'Exo 2'"><style>${FONTS}</style><svg viewBox="0 0 1200 630" style="position:absolute;inset:0">${waves(1200, 630, 9)}</svg>${ridge(1200, 630)}
<div style="position:absolute;left:84px;top:56px;display:flex;align-items:center;gap:16px">${MARK(64)}<div style="font:400 60px/1 Marcellus;color:#e6c36a;letter-spacing:.04em">Daily Vibe</div></div>
<div id="n" style="position:absolute;left:78px;top:128px;font:400 300px/1 Marcellus;color:#e6c36a;letter-spacing:0">0</div>
<div style="position:absolute;left:88px;top:424px;font:600 44px/1.2 'Exo 2';color:#e8f0ea">points in the daily run. <span style="color:#ff4fa3;font-weight:700">Can you beat it?</span></div></body>`;
(async () => {
  fs.mkdirSync(OUT, { recursive: true });
  const tmp = path.join(__dirname, '../dist/_score.html'); fs.writeFileSync(tmp, html);
  const browser = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox'] });
  const page = await browser.newPage({ viewport: { width: 1200, height: 630 } }); await page.goto('http://127.0.0.1:8767/dist/_score.html'); await page.evaluate(() => document.fonts.ready); await page.waitForTimeout(400);
  let bytes = 0; const from = +(process.argv[2] || 0), to = +(process.argv[3] || MAX);
  for (let n = from; n <= to; n++) {
    await page.evaluate(v => { document.getElementById('n').textContent = v; }, n.toLocaleString('en-US'));
    const png = await sharp(await page.screenshot()).png({ palette: true, colours: 16, effort: 9 }).toBuffer();
    fs.writeFileSync(path.join(OUT, n + '.png'), png); bytes += png.length; if (n % 250 === 0) console.log(n, Math.round(bytes / 1024) + ' KB so far');
  }
  fs.unlinkSync(tmp); await browser.close(); console.log('score cards', from, 'to', to, 'written:', Math.round(bytes / 1048576 * 10) / 10, 'MB');
})();
