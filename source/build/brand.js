// Draws the link-preview picture and the app icons with the game's own typefaces. Run when the look changes:
//   NODE_PATH=$(npm root -g) node build/brand.js      (needs the local test server on port 8767)
const { chromium } = require('playwright'), path = require('path'), OUT = path.join(__dirname, '../src/brand');
const MARK = (ink, mag, w) => `<svg viewBox="0 0 26 26" width="${w}" height="${w}"><path d="M2 20c5 0 5-6 9-6 3 0 3 3 6 3s4-4 7-4" fill="none" stroke="${ink}" stroke-width="2.4" stroke-linecap="round"/><path d="M9.5 13.2c-4-2.6-3.2-9 2.2-9.2 5.4-.2 6.8 5.8 3 8.8" fill="none" stroke="${mag}" stroke-width="2.4" stroke-linecap="round"/></svg>`;
const FONTS = `@font-face{font-family:"Marcellus";src:url(fonts/marcellus.woff2) format("woff2");font-weight:400}@font-face{font-family:"Exo 2";src:url(fonts/exo2.woff2) format("woff2");font-weight:100 900}`;
const ridge = (w, h) => `<svg viewBox="0 0 ${w} ${h}" style="position:absolute;inset:0"><path d="M0 ${h} L0 ${h * 0.93} L${w * 0.14} ${h * 0.86} L${w * 0.28} ${h * 0.95} L${w * 0.44} ${h * 0.84} L${w * 0.57} ${h * 0.94} L${w * 0.71} ${h * 0.87} L${w * 0.86} ${h * 0.96} L${w} ${h * 0.89} L${w} ${h} Z" fill="#12402f"/><path d="M0 ${h * 0.93} L${w * 0.14} ${h * 0.86} L${w * 0.28} ${h * 0.95} L${w * 0.44} ${h * 0.84} L${w * 0.57} ${h * 0.94} L${w * 0.71} ${h * 0.87} L${w * 0.86} ${h * 0.96} L${w} ${h * 0.89}" fill="none" stroke="#4de8ff" stroke-width="3"/><path d="M${w * 0.44} ${h * 0.84} L${w * 0.57} ${h * 0.94} L${w * 0.5} ${h} L${w * 0.435} ${h} Z M${w * 0.14} ${h * 0.86} L${w * 0.28} ${h * 0.95} L${w * 0.2} ${h} L${w * 0.135} ${h} Z M${w * 0.71} ${h * 0.87} L${w * 0.86} ${h * 0.96} L${w * 0.78} ${h} L${w * 0.705} ${h} Z" fill="#0b2d21"/></svg>`;
const og = TOPO => `<body style="margin:0;width:1200px;height:630px;background:#07120e;position:relative;overflow:hidden;font-family:'Exo 2'"><style>${FONTS}</style><svg viewBox="0 0 1200 630" style="position:absolute;inset:0">${TOPO}</svg>${ridge(1200, 630)}
<div style="position:absolute;left:84px;top:92px;display:flex;align-items:center;gap:26px">${MARK('#4de8ff', '#ff4fa3', 132)}<div style="font:400 124px/1 Marcellus;color:#e6c36a;letter-spacing:.04em">Daily Vibe</div></div>
<div style="position:absolute;left:92px;top:262px;width:170px;height:4px;background:linear-gradient(90deg,#e6c36a 68%,#4de8ff 68%)"></div>
<div style="position:absolute;left:90px;top:304px;font:600 40px/1.3 'Exo 2';color:#e8f0ea;max-width:1060px">Five rounds and a wagered final clue.<br>Maps, languages, science and mental math.</div>
<div style="position:absolute;left:90px;top:448px;display:flex;gap:14px;align-items:center">${[2, 1, 2, 2, 0].map(b => `<div style="width:44px;height:44px;box-sizing:border-box;border:4px solid #e6c36a;background:${b === 2 ? '#e6c36a' : b === 1 ? 'linear-gradient(90deg,#e6c36a 50%,transparent 50%)' : 'transparent'}"></div>`).join('')}<div style="width:36px;height:36px;margin-left:12px;transform:rotate(45deg);background:#ff4fa3"></div></div></body>`;
// The app icon: the initials in the display face, gold with a shaded edge, over a phthalo-green ground crossed by faint gold contour lines
// (src/topo.mjs). The neon is a backlight: a cyan-to-magenta glow and a thin lit rim behind the letters. Everything sits inside the middle 80%, so a round or squircle mask never clips it.
const icon = (px, TOPO) => `<body style="margin:0;width:${px}px;height:${px}px;overflow:hidden;background:#07120e"><style>${FONTS}</style><svg viewBox="0 0 512 512" width="${px}" height="${px}" xmlns="http://www.w3.org/2000/svg"><defs>
<radialGradient id="bg" cx="28%" cy="18%" r="105%"><stop offset="0" stop-color="#1f7a5c"/><stop offset=".42" stop-color="#0e3a2b"/><stop offset="1" stop-color="#040d09"/></radialGradient>
<radialGradient id="halo" cx="50%" cy="50%" r="50%"><stop offset="0" stop-color="#e6c36a" stop-opacity=".2"/><stop offset="1" stop-color="#e6c36a" stop-opacity="0"/></radialGradient>
<linearGradient id="gold" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff3c9"/><stop offset=".42" stop-color="#ecca74"/><stop offset="1" stop-color="#a87c28"/></linearGradient>
<linearGradient id="wave" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#4de8ff"/><stop offset="1" stop-color="#ff4fa3"/></linearGradient>
<linearGradient id="sheen" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff" stop-opacity=".13"/><stop offset=".45" stop-color="#fff" stop-opacity="0"/></linearGradient>
<filter id="drop" x="-20%" y="-20%" width="140%" height="160%"><feDropShadow dx="0" dy="9" stdDeviation="8" flood-color="#000" flood-opacity=".6"/></filter>
<filter id="back" x="-30%" y="-30%" width="160%" height="160%"><feGaussianBlur stdDeviation="16"/></filter></defs>
<rect width="512" height="512" fill="url(#bg)"/>${TOPO}<rect width="512" height="512" fill="url(#sheen)"/>
<text x="256" y="350" text-anchor="middle" font-family="Marcellus" font-size="270" letter-spacing="-4" fill="url(#wave)" opacity=".85" filter="url(#back)">DV</text>
<text x="256" y="350" text-anchor="middle" font-family="Marcellus" font-size="270" letter-spacing="-4" fill="none" stroke="url(#wave)" stroke-width="5" stroke-linejoin="round" opacity=".95">DV</text>
<g filter="url(#drop)"><text x="256" y="355" text-anchor="middle" font-family="Marcellus" font-size="270" letter-spacing="-4" fill="#7a5a18">DV</text><text x="256" y="350" text-anchor="middle" font-family="Marcellus" font-size="270" letter-spacing="-4" fill="url(#gold)">DV</text></g></svg></body>`;
(async () => {
  const browser = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox'] });
  const fs = require('fs'), tmp = path.join(__dirname, '../dist/_brand.html');
  const shot = async (html, w, h, file) => { fs.writeFileSync(tmp, '<!DOCTYPE html><meta charset="utf-8">' + html); const page = await browser.newPage({ viewport: { width: w, height: h } }); await page.goto('http://127.0.0.1:8767/dist/_brand.html'); await page.evaluate(() => document.fonts.ready); await page.waitForTimeout(300); await page.screenshot({ path: path.join(OUT, file) }); await page.close(); };
  const T = await import('../src/topo.mjs');
  const draw = (o, style) => { const f = T.land(o), P = T.pathsOf(T.isolines(f, o), o.dp ?? 1); return { f, svg: `<path d="${P.reg}" fill="none" ${style.reg}/><path d="${P.idx}" fill="none" ${style.idx}/>` }; };
  const mark = ([x, y], c, r = 5) => `<path d="M${(x - r).toFixed(1)} ${(y + r * 0.8).toFixed(1)}L${x.toFixed(1)} ${(y - r).toFixed(1)}L${(x + r).toFixed(1)} ${(y + r * 0.8).toFixed(1)}Z" fill="none" stroke="${c}" stroke-width="1.4" stroke-linejoin="round"/>`;
  // the page background: one seamless tile for each theme. Every contour is a faint gold, the index contours a little firmer, and a
  // small neon triangle sits at each of the two summits, the way a map marks a spot height.
  const TILE = { w: 560, h: 560, seed: 7, hills: 9, wrap: true, step: 14, levels: 14, dp: 0 };
  for (const [file, reg, idx, tri] of [['topo-d.svg', 'stroke="#e6c36a" stroke-opacity=".12" stroke-width="1"', 'stroke="#e6c36a" stroke-opacity=".22" stroke-width="1.4"', '#4de8ff'], ['topo-l.svg', 'stroke="#8a6a1e" stroke-opacity=".17" stroke-width="1"', 'stroke="#8a6a1e" stroke-opacity=".3" stroke-width="1.4"', '#0b8a8f']]) {
    const t = draw(TILE, { reg, idx }); fs.writeFileSync(path.join(OUT, file), `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${TILE.w} ${TILE.h}" width="${TILE.w}" height="${TILE.h}">${t.svg}<g opacity=".75">${T.summits(t.f, TILE).map(s => mark(s, tri)).join('')}</g></svg>`);
  }
  // the hero card: one mountain in gold contours, with a neon magenta triangle on the summit
  { const HERO = { w: 360, h: 300, seed: 21, hills: 5, spread: 0.3, step: 9, levels: 13, dp: 0 }, t = draw(HERO, { reg: 'stroke="#e6c36a" stroke-opacity=".3" stroke-width="1.1"', idx: 'stroke="#e6c36a" stroke-opacity=".58" stroke-width="1.4"' });
    fs.writeFileSync(path.join(OUT, 'hero.svg'), `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${HERO.w} ${HERO.h}" width="${HERO.w}" height="${HERO.h}">${t.svg}${T.summits(t.f, { ...HERO, count: 1 }).map(s => mark(s, '#ff4fa3', 6)).join('')}</svg>`); }
  const ogTopo = draw({ w: 1200, h: 630, seed: 11, hills: 8, step: 14, levels: 14 }, { reg: 'stroke="#e6c36a" stroke-opacity=".12" stroke-width="2"', idx: 'stroke="#e6c36a" stroke-opacity=".24" stroke-width="2.6"' }).svg;
  const iconTopo = draw({ w: 512, h: 512, seed: 5, hills: 6, spread: 0.3, step: 10, levels: 12 }, { reg: 'stroke="#e6c36a" stroke-opacity=".15" stroke-width="2.4"', idx: 'stroke="#e6c36a" stroke-opacity=".28" stroke-width="3.2"' }).svg;
  await shot(og(ogTopo), 1200, 630, 'og.png'); for (const [px, f] of [[512, 'icon-512.png'], [192, 'icon-192.png'], [180, 'apple-touch-icon.png'], [64, 'favicon.png']]) await shot(icon(px, iconTopo), px, px, f);
  fs.unlinkSync(tmp); await browser.close(); console.log('brand images written to src/brand');
})();
