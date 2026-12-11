const { chromium, devices } = require('playwright');
const path = require('path'), fs = require('fs');
const BASE = 'http://127.0.0.1:8767/dist/index.html';
const F = '/node_modules/@fontsource';
// The test machine lacks Indic and Urdu fonts that phones ship with; load them for screenshots only.
const FONT_CSS = [['Noto Sans Kannada', 'noto-sans-kannada', 'kannada'], ['Noto Sans Telugu', 'noto-sans-telugu', 'telugu'], ['Noto Sans Tamil', 'noto-sans-tamil', 'tamil'], ['Noto Sans Malayalam', 'noto-sans-malayalam', 'malayalam'], ['Noto Sans Devanagari', 'noto-sans-devanagari', 'devanagari'], ['Noto Nastaliq Urdu', 'noto-nastaliq-urdu', 'arabic']]
  .map(([fam, pkg, sub]) => `@font-face{font-family:"${fam}";src:url(${F}/${pkg}/files/${pkg}-${sub}-400-normal.woff2) format("woff2")}`).join('');
async function open(opts = {}) {
  const browser = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox'] });
  const ctx = await browser.newContext({ ...devices['iPhone 14'], deviceScaleFactor: 2, colorScheme: opts.dark ? 'dark' : 'light', reducedMotion: opts.reduce ? 'reduce' : 'no-preference' });
  const page = await ctx.newPage(); const errs = [];
  page.on('pageerror', e => errs.push('PAGEERROR ' + e.message)); page.on('console', m => { if (m.type() === 'error' && !/favicon/.test(m.location().url || '')) errs.push('CONSOLE ' + m.text() + ' ' + (m.location().url || '')); });
  await page.addInitScript(css => { document.addEventListener('DOMContentLoaded', () => { const s = document.createElement('style'); s.textContent = css; document.head.append(s); }); }, FONT_CSS);
  // most tests are about play, not about joining: they start with a name already chosen unless they ask to be a new visitor
  if (opts.state && opts.state.name === undefined && !opts.anon) opts.state = { ...opts.state, name: 'Tester', dev: '99999999-aaaa-4bbb-8ccc-dddddddddddd' };
  // likewise the endless run's own first screen: seen already, unless a test is about it
  if (opts.state && opts.state.runHow === undefined && !opts.anon) opts.state = { ...opts.state, runHow: 1 };
  if (opts.state) await page.addInitScript(s => { if (!sessionStorage.getItem('seeded')) { localStorage.setItem('dailyvibe.v1', s); sessionStorage.setItem('seeded', '1'); } }, JSON.stringify(opts.state));
  // tests never talk to the real leaderboard: config.js is swapped for a blank one, or for one a test supplies
  await page.route('**/config.js*', route => route.fulfill({ contentType: 'text/javascript', body: 'window.DAILY_VIBE=' + JSON.stringify(opts.config || { site: 'https://example.test/daily-vibe/' }) + ';' }));
  if (opts.setup) await opts.setup(page, ctx);
  await page.clock.setFixedTime(opts.date || new Date(2026, 11, 5, 10, 0, 0));
  await page.goto(BASE, opts.until ? { waitUntil: opts.until } : {}); await page.waitForTimeout(opts.wait ?? 500);
  const T = { browser, page, errs, fails: 0,
    ok(c, m) { if (!c) { T.fails++; console.log('  FAIL', m); } else if (opts.verbose) console.log('  ok', m); },
    async shot(name) { await page.waitForTimeout(250); await page.screenshot({ path: path.join(__dirname, 'shots', name + '.png'), fullPage: opts.full !== false }); },
    async state() { return page.evaluate(() => JSON.parse(localStorage.getItem('dailyvibe.v1'))); },
    async text(sel = '#view') { return page.locator(sel).innerText(); },
    async dock(i = 0) { await page.locator('#dock .btn').nth(i).click(); await page.waitForTimeout(350); },
    async plateTap(fx, fy) { await page.locator('.plate svg').scrollIntoViewIfNeeded(); const b = await page.locator('.plate svg').boundingBox(); await page.touchscreen.tap(b.x + b.width * fx, b.y + b.height * fy); await page.waitForTimeout(120); },
    async reload() { await page.reload(); await page.waitForTimeout(600); },
    async done() { if (errs.length) { T.fails++; console.log('  JS errors:\n   ' + errs.join('\n   ')); } await browser.close(); return T.fails; } };
  fs.mkdirSync(path.join(__dirname, 'shots'), { recursive: true });
  return T;
}
module.exports = { open };
