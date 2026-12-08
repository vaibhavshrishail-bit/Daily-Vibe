// Builds dist/cardkit.bin for the shared-result card: the pre-drawn base picture and the glyph masks that share-fn/card.mjs paints with.
// Run when the look changes:  NODE_PATH=$(npm root -g) node build/cardkit.js      (needs the local test server on port 8767)
const { chromium } = require('playwright'), path = require('path'), fs = require('fs'), zlib = require('zlib'), sharp = require('sharp');
const W = 1200, H = 630, ROOT = path.join(__dirname, '..');
const layout = { tagX: 1116, tagY: 60, bigX: 80, bigY: 112, sqX: 650, sqY: 178, sq: 66, gap: 15, lineX: 650, lineY: 372, lineGap: 50 };
const FONTS = `@font-face{font-family:"Marcellus";src:url(fonts/marcellus.woff2) format("woff2");font-weight:400}@font-face{font-family:"Exo 2";src:url(fonts/exo2.woff2) format("woff2");font-weight:100 900}`;
const MARK = w => `<svg viewBox="0 0 28 28" width="${w}" height="${w}" aria-hidden="true"><defs><linearGradient id="mk-n" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#4de8ff"/><stop offset="1" stop-color="#ff4fa3"/></linearGradient><linearGradient id="mk-g" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#1f7a5c"/><stop offset="1" stop-color="#05120c"/></linearGradient><linearGradient id="mk-au" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff3c9"/><stop offset=".5" stop-color="#ecca74"/><stop offset="1" stop-color="#b98c30"/></linearGradient></defs><rect x="1" y="1" width="26" height="26" rx="7" fill="url(#mk-g)" stroke="url(#mk-n)" stroke-width="1.1"/><text x="14" y="19.3" text-anchor="middle" font-family="Marcellus,Georgia,serif" font-size="14.6" letter-spacing="-.5" fill="url(#mk-au)">DV</text></svg>`;
const R = [[0, .945], [.14, .885], [.28, .955], [.44, .865], [.57, .945], [.71, .89], [.86, .96], [1, .905]].map(([x, y]) => `${(x * W).toFixed(0)} ${(y * H).toFixed(0)}`);
const key = (x, kind, label) => `<div style="position:absolute;left:${x}px;top:${layout.sqY + 132}px;display:flex;align-items:center;gap:8px;font:600 19px 'Exo 2';color:#9db4ad">${kind === 'd' ? '<div style="width:13px;height:13px;transform:rotate(45deg);background:#ff4fa3;margin:0 3px"></div>' : `<div style="width:16px;height:16px;box-sizing:border-box;border:2.5px solid #e6c36a;background:${kind === 2 ? '#e6c36a' : kind === 1 ? 'linear-gradient(90deg,#e6c36a 50%,transparent 50%)' : 'transparent'}"></div>`}${label}</div>`;
const base = TOPO => `<!DOCTYPE html><meta charset="utf-8"><body style="margin:0;width:${W}px;height:${H}px;background:#07120e;position:relative;overflow:hidden;font-family:'Exo 2'"><style>${FONTS}</style>
<svg viewBox="0 0 ${W} ${H}" style="position:absolute;inset:0">${TOPO}<path d="M0 ${H}L${R.join('L')}L${W} ${H}Z" fill="#12402f"/><path d="M${R.join('L')}" fill="none" stroke="#4de8ff" stroke-width="3"/></svg>
<div style="position:absolute;left:84px;top:52px;display:flex;align-items:center;gap:16px">${MARK(60)}<div style="font:400 56px/1 Marcellus;color:#e6c36a;letter-spacing:.04em">Daily Vibe</div></div>
<div style="position:absolute;left:88px;top:398px;font:600 34px/1.35 'Exo 2';color:#e8f0ea">points in the daily run<br><span style="color:#ff4fa3;font-weight:700">Can you beat it?</span></div>
<div style="position:absolute;left:${layout.sqX}px;top:${layout.sqY - 42}px;font:600 21px 'Exo 2';letter-spacing:.06em;color:#e6c36a">Round by round</div>
</body>`; // no key to the squares: the line under each score is that round's speed bonus, in italics
const SETS = { BIG: { font: '400 236px Marcellus', size: 236, chars: '0123456789,?' }, MID: { font: '600 33px "Exo 2"', size: 33, chars: ' !"#$%&\'()*+,-./0123456789:;<=>?@ABCDEFGHIJKLMNOPQRSTUVWXYZ[]_abcdefghijklmnopqrstuvwxyz’№−·' }, SMALL: { font: '700 25px "Exo 2"', size: 25, chars: '0123456789+−-,?' }, ITAL: { font: 'italic 600 23px "Exo 2"', size: 23, chars: '0123456789+−-,?' } };
(async () => {
  // contour lines behind the card (src/topo.mjs): a faint gold, every fifth line a little firmer
  const T = await import('../src/topo.mjs'), O = { w: W, h: H, seed: 11, hills: 8, step: 14, levels: 14 }, P = T.pathsOf(T.isolines(T.land(O), O));
  const TOPO = `<path d="${P.reg}" fill="none" stroke="#e6c36a" stroke-opacity=".1" stroke-width="2.2"/><path d="${P.idx}" fill="none" stroke="#e6c36a" stroke-opacity=".2" stroke-width="3"/>`;
  const tmp = path.join(ROOT, 'dist/_kit.html'); fs.writeFileSync(tmp, base(TOPO));
  const browser = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox'] }), page = await browser.newPage({ viewport: { width: W, height: H } });
  await page.goto('http://127.0.0.1:8767/dist/_kit.html'); await page.evaluate(() => document.fonts.ready); await page.waitForTimeout(400);
  const rgb = await sharp(await page.screenshot()).removeAlpha().raw().toBuffer(); if (rgb.length !== W * H * 3) throw new Error('unexpected base size ' + rgb.length);
  const masks = await page.evaluate(async sets => { const out = {}; for (const [name, S] of Object.entries(sets)) { await document.fonts.load(S.font); const pad = 6, h = Math.ceil(S.size * 1.32), baseY = Math.round(S.size * 1.0), c = document.createElement('canvas'), x = c.getContext('2d', { willReadFrequently: true }), glyphs = {}; let bytes = [];
      for (const ch of [...S.chars]) { x.font = S.font; const adv = x.measureText(ch).width, w = Math.ceil(adv) + pad * 2; c.width = w; c.height = h; x.font = S.font; x.fillStyle = '#000'; x.fillRect(0, 0, w, h); x.fillStyle = '#fff'; x.textBaseline = 'alphabetic'; x.fillText(ch, pad, baseY); const d = x.getImageData(0, 0, w, h).data, a = new Uint8Array(w * h); for (let i = 0; i < w * h; i++) a[i] = d[i * 4]; glyphs[ch] = { adv: +adv.toFixed(2), w, at: bytes.length }; bytes = bytes.concat(Array.from(a)); }
      out[name] = { h, pad, glyphs, b64: btoa(bytes.reduce((s, v) => s + String.fromCharCode(v), '')) }; } return out; }, SETS);
  await browser.close(); fs.unlinkSync(tmp);
  const parts = [rgb], fonts = {}; let off = rgb.length;
  for (const [name, m] of Object.entries(masks)) { const buf = Buffer.from(m.b64, 'base64'); for (const g of Object.values(m.glyphs)) { g.off = off + g.at; delete g.at; } fonts[name] = { h: m.h, pad: m.pad, glyphs: m.glyphs }; parts.push(buf); off += buf.length; }
  const head = Buffer.from(JSON.stringify({ W, H, base: 0, layout, fonts })), len = Buffer.alloc(4); len.writeUInt32LE(head.length);
  const gz = zlib.gzipSync(Buffer.concat([len, head, ...parts]), { level: 9 }); fs.mkdirSync(path.join(ROOT, 'share'), { recursive: true }); fs.writeFileSync(path.join(ROOT, 'share/cardkit.bin'), gz);
  console.log('cardkit.bin', Math.round(gz.length / 1024), 'KB (base', Math.round(rgb.length / 1024), 'KB raw, glyph masks', Math.round((off - rgb.length) / 1024), 'KB raw)');
})().catch(e => { console.error(e); process.exit(1); });
