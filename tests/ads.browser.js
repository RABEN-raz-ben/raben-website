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
    await page.goto(base + '/?utm_source=instagram');
    assert.equal(await page.getByRole('dialog').count(), 0);
    assert.equal(loads, 0);
    await page.goto(base + '/bookeasy/?gbraid=test-click');
    await page.getByRole('dialog', {name:'ברוכים הבאים לראבן'}).waitFor();
    assert.equal(loads, 0);
    await page.goto(base + '/?gclid=test-click#contact-room');
    assert.equal(loads, 0);
    for (const width of [320, 390, 1440]) {
      await page.setViewportSize({width, height: width < 400 ? 568 : 900});
      const notice = page.getByRole('dialog', {name: 'ברוכים הבאים לראבן'});
      const geometry = await notice.evaluate(box => {
        const rect = box.getBoundingClientRect();
        return { left: rect.left, right: rect.right, top: rect.top, bottom: rect.bottom,
          buttons: [...box.querySelectorAll('button')].map(b => ({
            width: b.getBoundingClientRect().width, height: b.getBoundingClientRect().height
          })) };
      });
      assert(geometry.left >= 0 && geometry.right <= width && geometry.top >= 0);
      assert(geometry.bottom <= (width < 400 ? 568 : 900));
      assert(geometry.bottom - geometry.top <= (width < 400 ? 536 : 868));
      assert.equal(geometry.buttons.length, 2);
      assert.equal(geometry.buttons[0].width, geometry.buttons[1].width);
      assert(geometry.buttons.every(b => b.height >= 44));
      assert(geometry.buttons[0].width >= 44);
      assert.match(await notice.innerText(), /בלי שינוי בשימוש באתר/);
      await page.waitForFunction(() => document.getElementById('raben-ads-dialog')?.contains(document.activeElement), null, {timeout: 2000});
      assert.equal(await notice.getByRole("link",{name:"מה נמדד ואיך משנים את הבחירה?"}).getAttribute("href"), "/privacy/#ads-settings");
    }
    await page.getByRole('button',{name:'להמשיך בלי מדידה',exact:true}).focus();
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
    async function fillBookEasy() {
      await page.locator('#business-name').fill('Synthetic studio');
      await page.locator('#contact-name').fill('Local QA');
      await page.locator('#contact-email').fill('private@example.invalid');
    }
    async function submitBookEasy(state) {
      await page.locator('#studio-contact button[type=submit]').click();
      await page.locator('#mail-status[data-state=' + state + ']').waitFor();
    }
    await page.goto(base + '/bookeasy/join/?plan=premium');
    await fillBookEasy();
    await submitBookEasy('success');
    assert.deepEqual(await events(), [], 'No quote event when consent is denied');
    assert.equal(loads, previous);
    await page.goto(base + '/privacy/');
    await page.getByRole('button', {name:'לאפשר מדידה',exact:true}).click();
    await page.waitForFunction(() => window.mockContainerLoaded);
    await page.goto(base + '/bookeasy/join/?plan=basic');
    await fillBookEasy();
    await submitBookEasy('success');
    assert.deepEqual(await events(), [], 'Basic signup is not a quote');
    await page.goto(base + '/bookeasy/join/?plan=premium');
    await fillBookEasy();
    await page.locator('#studio-contact').evaluate(form => form.setAttribute('data-preview', ''));
    await submitBookEasy('success');
    assert.deepEqual(await events(), [], 'Preview is not a confirmed submission');
    await page.locator('#studio-contact').evaluate(form => form.removeAttribute('data-preview'));
    success = false;
    await submitBookEasy('error');
    assert.deepEqual(await events(), [], 'Failed Premium form is not counted');
    success = true;
    await submitBookEasy('success');
    const premium = await events();
    assert.equal(premium.length, 1);
    assert.deepEqual(Object.keys(premium[0]).sort(), ['event','transaction_id']);
    assert.match(premium[0].transaction_id,/^[0-9a-f-]{36}$/i);
    assert.notEqual(premium[0].transaction_id, confirmed[0].transaction_id);
    assert.equal(new URL(page.url()).pathname, '/bookeasy/join/');
    await page.reload();
    assert.deepEqual(await events(), [], 'Reload must not repeat the event');
    const loadsBeforeEnglish = loads;
    await page.evaluate(() => localStorage.removeItem('raben-ads-consent-v1'));
    await page.goto(base + '/en/?wbraid=test-click');
    const englishNotice = page.getByRole('dialog', {name:'Welcome to RABEN'});
    assert.match(await englishNotice.innerText(), /continue without measurement/i);
    assert.equal(await englishNotice.getByRole('button', {name:'Continue without measurement', exact:true}).count(), 1);
    await page.keyboard.press('Escape');
    assert.equal(await englishNotice.count(), 0);
    assert.equal(await page.evaluate(() => localStorage.getItem('raben-ads-consent-v1')), 'denied');
    assert.equal(loads, loadsBeforeEnglish);
    await page.evaluate(() => localStorage.removeItem('raben-ads-consent-v1'));
    await page.goto(base + '/?gclid=test-grant');
    const beforeModalGrant = loads;
    await page.getByRole('dialog').getByRole('button', {name:'לאפשר מדידה',exact:true}).click();
    await page.waitForFunction(() => window.mockContainerLoaded);
    assert.equal(loads, beforeModalGrant + 1);
    assert.equal(await page.getByRole('dialog').count(), 0);
    return 'Consent, withdrawal, mock receipt and navigation checks passed';
  } finally { await context.close(); }
}
