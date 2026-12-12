// Local preview only. Intercept the provider, the container and every external request.
async preview => {
  const base = new URL(preview.url()).origin;
  if (!['localhost', '127.0.0.1'].includes(new URL(base).hostname)) throw Error('Local preview required');
  const context = await preview.context().browser().newContext({reducedMotion:'reduce'});
  const assert = require('node:assert/strict');
  let success = false, loads = 0;
  try {
    await context.route('**/*', async route => {
      const url = new URL(route.request().url());
      if (url.origin === base && url.pathname === '/ads.js') {
        const response = await route.fetch();
        const script = (await response.text()).replace('const containerReady = false;', 'const containerReady = true;');
        return route.fulfill({response, body: script});
      }
      if (url.origin === base) return route.continue();
      if (url.hostname === 'formspree.io') return route.fulfill({json:{ok:success}});
      if (url.href === 'https://www.googletagmanager.com/gtm.js?id=GTM-TFR33WTR') {
        loads++;
        return route.fulfill({contentType:'application/javascript',body:'window.mockContainerLoaded = true;'});
      }
      return route.abort();
    });
    const page = await context.newPage();
    const events = () => page.evaluate(() => window.dataLayer.filter(e => e.event === 'raben_quote_confirmed'));
    await page.goto(base + '/?gclid=test-click#contact-room');
    assert.equal(loads, 0);
    await page.getByRole('button',{name:'סירוב',exact:true}).click();
    await page.goto(base + '/privacy/');
    assert.equal(loads, 0);
    await page.getByRole('button',{name:'אישור',exact:true}).click();
    await page.waitForFunction(() => window.mockContainerLoaded);
    assert.equal(loads, 1);
    await page.goto(base + '/?gclid=test-click#contact-room');
    await page.waitForFunction(() => window.mockContainerLoaded);
    assert.equal(await page.evaluate(() => new URLSearchParams(location.search).get('gclid')), 'test-click');
    await page.locator('#contact-name').fill('Local QA');
    await page.locator('#contact-email').fill('private@example.invalid');
    const submit = page.locator('#studio-contact button[type=submit]');
    await submit.click();
    await page.locator('#mail-status[data-state=error]').waitFor();
    assert.deepEqual(await events(), []);
    success = true;
    await submit.click();
    await page.waitForURL(base + '/thank-you/');
    const confirmed = await events();
    assert.equal(confirmed.length, 1);
    assert.deepEqual(Object.keys(confirmed[0]).sort(), ['event','transaction_id']);
    assert.match(confirmed[0].transaction_id,/^[0-9a-f-]{36}$/i);
    await page.reload();
    assert.deepEqual(await events(), []);
    await page.goBack();
    await page.goForward();
    assert.deepEqual(await events(), []);
    await page.goto(base + '/thank-you/#unmatched');
    assert.deepEqual(await events(), []);
    await page.goto(base + '/privacy/');
    await page.getByRole('button',{name:'סירוב',exact:true}).click();
    await page.waitForFunction(() => !window.mockContainerLoaded);
    const previous = loads;
    await page.goto(base + '/thank-you/');
    assert.equal(loads, previous);
    return 'Consent, withdrawal, mock receipt and navigation checks passed';
  } finally { await context.close(); }
}
