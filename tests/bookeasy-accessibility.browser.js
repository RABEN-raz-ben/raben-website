// Run against the local preview. No real forms or external services are used.
async preview => {
  const assert = require('node:assert/strict');
  const { origin, hostname } = new URL(preview.url());
  if (!['localhost','127.0.0.1'].includes(hostname)) throw Error('Local preview required');
  const browser = preview.context().browser();
  const errors = [];
  for (const width of [390, 1366]) {
    const page = await browser.newPage({
      locale:'he-IL', viewport:{width,height:width === 390 ? 844 : 860},
      reducedMotion:'no-preference', hasTouch:width === 390, isMobile:width === 390
    });
    page.setDefaultTimeout(10000);
    page.on('pageerror', err => errors.push(err.message));
    await page.route('**/*', route => {
      const request = route.request();
      if (new URL(request.url()).origin === origin && request.method() === 'GET') return route.continue();
      // The hosted site includes the existing analytics beacon. Never load it in tests.
      if (new URL(request.url()).hostname !== 'static.cloudflareinsights.com') errors.push(request.url());
      return route.abort();
    });
    const toggle = page.locator('#be-access-toggle');
    const panel = page.locator('#be-access-panel');
    const keys = key => page.keyboard.press(key);
    const focus = selector => page.evaluate(css => document.activeElement.matches(css),selector);
    const close = async () => {
      await keys('Escape');
      await panel.waitFor({state:'detached'});
      assert.ok(await focus('#be-access-toggle'));
    };
    const checkWidth = async () => {
      const extra = await page.evaluate(()=> document.documentElement.scrollWidth - innerWidth);
      assert.ok(extra < 2, page.url() + ' horizontal overflow: ' + extra);
    };
    try {
      await page.goto(origin+'/bookeasy/');
      await keys('Tab');
      assert.ok(await focus('#be-skip'));
      await keys('Enter');
      assert.ok(await focus('main'));
      await page.goto(origin+'/bookeasy/');
      await keys('Tab');
      await keys('Tab');
      assert.ok(await focus('#be-access-toggle'));
      await keys('Enter');
      await panel.waitFor();
      assert.ok(await focus('#be-close'));
      const fontSize = () => page.locator('.promise > p').first().evaluate(n=>parseFloat(getComputedStyle(n).fontSize));
      const size = await fontSize();
      for (const option of ['motion','keyboard','links','font','spacing']) {
        const button = panel.locator('[data-option="'+option+'"]');
        await button.click();
        assert.equal(await button.getAttribute('aria-pressed'),'true');
      }
      await panel.getByRole('button',{name:'הגדלת טקסט'}).click();
      assert.ok(await fontSize() > size);
      await panel.getByRole('button',{name:'הגדלת תצוגה'}).click();
      assert.equal(await page.locator('main').evaluate(n => Number(getComputedStyle(n).zoom)),1.1);
      for (const color of ['light','strong','gray','dark']) {
        await panel.locator('[value="'+color+'"]').check();
        assert.equal(await page.locator('html').getAttribute('data-be-color'),color);
        await checkWidth();
      }
      await close();
      await checkWidth();
      await page.goto(origin+'/bookeasy/join/');
      assert.equal(await page.locator('html').getAttribute('data-be-color'),'dark');
      assert.ok(await page.evaluate(()=> window.bookEasyMotion.matches && document.getAnimations().length === 0));
      await toggle.click();
      assert.equal(await panel.locator('#be-text').textContent(),'110%');
      await panel.locator('#be-reset').click();
      await close();
      assert.equal(await page.evaluate(()=>localStorage.getItem('bookeasy.access.v1')),null);
      await page.emulateMedia({reducedMotion:'reduce'});
      await page.goto(origin+'/b/plus/');
      await page.locator('main header button[aria-haspopup=dialog]').first().press('Enter');
      await page.locator('dialog[open] #be-access-toggle').press('Enter');
      assert.equal(await panel.locator('[data-option=motion]').getAttribute('aria-disabled'),'true');
      await panel.locator('#be-reset').click();
      assert.ok(await page.evaluate(()=>window.bookEasyMotion.matches));
      await close();
      assert.equal(await page.locator('dialog[open]').count(),1);
      await keys('Escape');
      await page.locator('dialog[open]').waitFor({state:'hidden'});
      assert.ok(await focus('main header button[aria-haspopup=dialog]'));
      await page.goto(origin+'/bookeasy/accessibility/');
      await page.locator('h1').selectText();
      await toggle.click();
      await panel.locator('#be-reader').click();
      assert.equal(await panel.locator('#be-copy').innerText(),'הצהרת נגישות');
      await close();
      await checkWidth();
    } finally { await page.close(); }
  }
  assert.deepEqual(errors,[]);
  return 'Desktop and touch accessibility controls, skip link, scaling, contrast, reading, preferences, motion and nested focus passed.';
}
