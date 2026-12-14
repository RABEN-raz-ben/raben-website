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
    for (const width of [320, 390, 1440]) {
      await page.setViewportSize({width, height: width < 400 ? 568 : 900});
      const notice = page.getByRole('complementary', {name: 'בחירת הפרטיות שלכם'});
      const geometry = await notice.evaluate(box => {
        const rect = box.getBoundingClientRect();
        return { left: rect.left, right: rect.right, top: rect.top, bottom: rect.bottom,
          buttons: [...box.querySelectorAll('button')].map(b => ({
            width: b.getBoundingClientRect().width, height: b.getBoundingClientRect().height
          })) };
      });
      assert(geometry.left >= 0 && geometry.right <= width && geometry.top >= 0);
      assert(geometry.bottom <= (width < 400 ? 568 : 900));
      assert(geometry.bottom - geometry.top <= 105, "Consent should not cover too much of the page");
      assert.equal(geometry.buttons.length, 1);
      assert(geometry.buttons.every(b => b.height >= 44));
      assert(geometry.buttons[0].width >= 44);
      assert.match(await notice.innerText(), /מדידה ב־Google Ads היא אופציונלית/);
      assert.equal(await notice.getByRole("link",{name:"הגדרות פרטיות"}).getAttribute("href"), "/privacy/#ads-settings");
    }
    await page.getByRole('button',{name:'סגירה בלי לאפשר מדידה',exact:true}).focus();
    await page.keyboard.press('Enter');
    assert.equal(await page.locator('.raben-ads-notice').count(), 0);
    assert.equal(await page.evaluate(() => localStorage.getItem("raben-ads-consent-v1")), "denied");
    assert.deepEqual(await events(), []);
    await page.goto(base + '/privacy/');
    assert.equal(loads, 0);
    await page.getByRole('button',{name:'לאפשר מדידה',exact:true}).click();
    await page.waitForFunction(() => window.mockContainerLoaded);
    assert.equal(loads, 1);
    await page.goto(base + '/?gclid=test-click#contact-room');
    await page.waitForFunction(() => window.mockContainerLoaded);
    assert.equal(await page.evaluate(() => new URLSearchParams(location.search).get('gclid')), 'test-click');
    await page.locator('#contact-name').fill('Local QA');
    await page.locator('#contact-email').fill('private@example.invalid');
    const submit = page.locator('#studio-contact button[type=submit]');
    await page.locator('#studio-contact').evaluate(form => form.requestSubmit());
    await page.locator('#mail-status[data-state=error]').waitFor();
    assert.deepEqual(await events(), []);
    success = true;
    await page.locator('#studio-contact').evaluate(form => form.requestSubmit());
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
    await page.getByRole('button',{name:'לא, תודה',exact:true}).click();
    await page.waitForFunction(() => !window.mockContainerLoaded);
    const previous = loads;
    await page.goto(base + '/thank-you/');
    assert.equal(loads, previous);
    await page.evaluate(() => localStorage.removeItem('raben-ads-consent-v1'));
    await page.goto(base + '/en/');
    const englishNotice = page.getByRole('complementary', {name:'Your privacy choices'});
    assert.match(await englishNotice.innerText(), /Google Ads measurement is optional/);
    assert.equal(await englishNotice.getByRole('button', {name:'Close without allowing ad measurement', exact:true}).count(), 1);
    assert.equal(loads, previous);
    return 'Consent, withdrawal, mock receipt and navigation checks passed';
  } finally { await context.close(); }
}
