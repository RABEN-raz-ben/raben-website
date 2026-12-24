// Local Playwright preview. Verify both entry points using real keyboard navigation.
async preview => {
  const assert = require('node:assert/strict');
  const base = new URL(preview.url());
  if (!['localhost', '127.0.0.1'].includes(base.hostname)) throw Error('Local preview required');
  const context = await preview.context().browser().newContext({
    reducedMotion: 'reduce', serviceWorkers: 'block'
  });
  const paths = ['/', '/en/', '/projects/', '/websites/', '/business-apps/', '/website-cost/',
    '/bookeasy/', '/bookeasy/join/', '/privacy/', '/thank-you/'];
  const selector = 'a[href="/accessibility/"]';
  try {
    await context.route('**/*', route => {
      const request = route.request();
      return request.method() === 'GET' && new URL(request.url()).origin === base.origin
        ? route.continue() : route.abort();
    });
    const page = await context.newPage();
    for (const width of [320, 390, 1440]) {
      await page.setViewportSize({width, height: width < 400 ? 740 : 900});
      for (const path of paths) {
        const label = path === '/en/' ? 'Accessibility statement (Hebrew)' : 'הצהרת נגישות';
        for (const index of [0, 1]) {
          await page.goto(new URL(path, base).href);
          await page.evaluate(() => document.fonts.ready);
          const links = page.locator(selector);
          assert.deepEqual(await links.allTextContents(), [label, label], path);
          const link = links.nth(index);
          assert.equal(await link.evaluate(e => !!e.closest('header')), index === 0, path);
          assert(await link.isVisible(), path);
          if (path === '/bookeasy/join/') {
            // Plan switching must only rewrite the brand and back links.
            await page.locator('#plan').selectOption('premium');
            assert.equal(await page.locator('.top .back').getAttribute('href'), '/bookeasy/#premium');
            assert.equal(await links.count(), 2);
            await page.locator('#plan').selectOption('basic');
            assert.equal(await links.count(), 2);
            await page.goto(new URL(path, base).href);
          }
          assert(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), path);
          for (let i = 0; i < 12 && !await link.evaluate(e => e === document.activeElement); i++) {
            await page.keyboard.press(index ? 'Shift+Tab' : 'Tab');
          }
          assert(await link.evaluate(e => {
            const r = e.getBoundingClientRect();
            return e.matches(':focus-visible') && r.height > 0 && r.width > 0 &&
              e.contains(document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2));
          }), path + ' at ' + width + ' link ' + index);
          await page.keyboard.press('Enter');
          await page.waitForURL(new URL('/accessibility/', base).href);
          assert.equal(await page.locator('main h1').innerText(), 'הצהרת נגישות');
        }
      }
    }
    return 'Both links reached the statement on ten pages at three widths using Tab, Shift+Tab and Enter.';
  } finally {
    await context.close();
  }
}
