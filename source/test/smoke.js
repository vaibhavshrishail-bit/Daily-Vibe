const { chromium, devices } = require('playwright');
(async () => {
  const browser = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox'] });
  const ctx = await browser.newContext({ ...devices['iPhone 14'], defaultBrowserType: undefined });
  const page = await ctx.newPage();
  const errs = []; page.on('pageerror', e => errs.push('PAGEERROR ' + e.message)); page.on('console', m => { if (m.type() === 'error') errs.push('CONSOLE ' + m.text()); });
  await page.clock.setFixedTime(new Date(2026, 11, 5, 10, 0, 0));
  await page.goto('http://127.0.0.1:8765/index.html'); await page.waitForTimeout(900);
  await page.screenshot({ path: 'test/s-first.png' });
  console.log('view text:', (await page.locator('#view').innerText()).slice(0, 300).replace(/\n/g, ' | '));
  console.log('errors:', errs.length ? errs.join('\n') : 'none');
  await browser.close();
})();
