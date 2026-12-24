// Playwright CLI, local static preview only. Optional callback for axe and screenshots.
async (preview, audit = async () => {}, width = 390) => {
  const base = new URL(preview.url()).origin;
  if (!['localhost', '127.0.0.1'].includes(new URL(base).hostname)) throw Error('Use local preview');
  const assert = require('node:assert/strict');
  const browser = preview.context().browser();
  const results = [];
  const errors = [];
  const demo = '/assets/projects/bookeasy/demo/';
  async function journey(name, path, run) {
    const context = await browser.newContext({
      reducedMotion: 'reduce', viewport: {width, height: 844}, serviceWorkers: 'block'
    });
    try {
      await context.route('**/*', route => {
        const request = route.request();
        if (request.method() === 'GET' && new URL(request.url()).origin === base) return route.continue();
        return route.abort();
      });
      const page = await context.newPage();
      page.setDefaultTimeout(5000);
      page.on('pageerror', error => errors.push(error.message));
      await page.goto(base + path);
      await page.evaluate(() => document.fonts.ready);
      const key = value => page.keyboard.press(value);
      const focused = selector => page.evaluate(s => document.activeElement.matches(s), selector);
      async function tab(selector, reverse = false) {
        await page.locator(selector).first().waitFor({state: 'attached'});
        for (let i = 0; i < 95; i++) {
          if (await focused(selector)) return;
          await key(reverse ? 'Shift+Tab' : 'Tab');
        }
        throw Error('Unreachable by Tab ' + selector);
      }
      async function enter(selector, reverse = false) {
        await tab(selector, reverse);
        await key('Enter');
        await page.waitForTimeout(90);
      }
      const snapshot = step => audit(page, name + '-' + step);
      await run({page, key, focused, tab, enter, snapshot});
      assert.equal(await page.locator('script[src*="googletagmanager.com"]').count(), 0);
      results.push(name);
    } catch (error) {
      errors.push(name + ' ' + error.message.slice(0, 205));
    } finally {
      await context.close();
    }
  }
  for (const [name, path] of [['he','/'], ['en','/en/']]) {
    await journey('consent-' + name, path + '?gclid=local-test', async ({page, key, focused, snapshot}) => {
      await page.locator('#raben-ads-dialog[open]').waitFor();
      await snapshot('open');
      for (let i = 0; i < 5; i++) {
        await key('Tab');
        // Chromium may briefly move focus to browser chrome at the boundary.
        assert(await focused('#raben-ads-dialog *, body'));
      }
      if (name === 'he') await key('Escape');
      else {
        for (let i = 0; i < 5 && !await focused('.rp-actions button:last-child'); i++) await key('Tab');
        assert(await focused('.rp-actions button:last-child'));
        await key('Enter');
      }
      assert.equal(await page.evaluate(() => localStorage.getItem('raben-ads-consent-v1')), 'denied');
      assert(await focused('main,main h1'));
    });
  }
  await journey('deep-link', '/?gclid=local-test#contact-room', async ({page, key, focused}) => {
    await page.locator('#raben-ads-dialog[open]').waitFor();
    await key('Escape');
    await key('Tab');
    assert(await focused('#contact-name'));
  });
  await journey('privacy', '/privacy/#ads-settings', async ({page, enter, focused, snapshot}) => {
    await enter('.raben-ads-notice__actions button:last-child');
    assert.equal(await page.evaluate(() => localStorage.getItem('raben-ads-consent-v1')), 'denied');
    assert(await focused('#ads-settings [role=status]'));
    await snapshot('denied');
  });
  await journey('portfolio', '/', async ({page, key, enter, focused, snapshot}) => {
    await enter('.skip-link');
    assert(await focused('#home'));
    await enter('.projects-more summary');
    await enter('[data-project="shuon"]');
    await page.locator('#project-view[open]').waitFor();
    await page.locator('#project-case-picker button').first().waitFor();
    await snapshot('case');
    await key('Escape');
    assert(await focused('[data-project="shuon"]'));
    await enter('#project-gallery-open');
    await page.locator('#project-gallery-grid a, #project-gallery-grid button').first().waitFor();
    await snapshot('gallery');
    await key('Escape');
    assert(await focused('#project-gallery-open'));
  });
  for (const join of [false, true]) {
    await journey(join ? 'join' : 'contact', '/', async ({page, key, tab, enter, focused, snapshot}) => {
      let mocked = 0;
      await page.route('https://formspree.io/**', route => {
        mocked++;
        return route.fulfill({json: {ok: mocked > 1}});
      });
      if (join) {
        await enter('a[data-project="bookeasy"]');
        await page.waitForURL(base + '/bookeasy/');
        await enter('a[href="/bookeasy/join/?plan=basic"]');
        await page.waitForURL('**/bookeasy/join/?plan=basic');
        await tab('#plan');
        await key('ArrowDown');
        assert.equal(await page.locator('#plan').inputValue(), 'premium');
        await snapshot('premium');
        await key('ArrowUp');
        assert.match(await page.locator('#plan-hint').innerText(), /49/);
      } else {
        await enter('#home-contact');
        await page.waitForURL('**/#contact-room');
      }
      const submit = '#studio-contact button[type="submit"]';
      await enter(submit);
      assert.equal(mocked, 0);
      assert(await focused(join ? '#business-name' : '#contact-name'));
      assert.equal(await page.locator(':focus').getAttribute('aria-invalid'), 'true');
      await snapshot('invalid');
      if (join) await page.keyboard.type('Test Studio');
      await tab('#contact-name');
      await page.keyboard.type('Test');
      await tab('#contact-email');
      await page.keyboard.type('invalid');
      await key('Enter');
      assert(await focused('#contact-email'));
      assert.equal(mocked, 0);
      await key('Control+a');
      await page.keyboard.type('test@example.invalid');
      await enter(submit);
      await page.locator('#mail-status[data-state="error"]').waitFor();
      await snapshot('error');
      assert(await focused(submit));
      await key('Enter');
      if (join) await page.locator('#mail-status[data-state="success"]').waitFor();
      else await page.waitForURL('**/thank-you/**');
      assert.equal(mocked, 2);
      await snapshot('success');
    });
  }
  await journey('barber', '/bookeasy/', async ({page, key, enter, focused, snapshot}) => {
    await enter('a[href="' + demo + '"]');
    await page.waitForURL(base + demo);
    await enter('[aria-label="השבוע הבא"]');
    await enter('[aria-label="השבוע הקודם"]', true);
    await enter('.week-full button');
    await page.locator('.week-full div button').first().waitFor();
    await snapshot('wait');
    assert(await focused('.week-full button'));
    await key('Enter');
    await page.locator('.week-released').first().waitFor();
    await page.waitForFunction(() => document.activeElement.matches('.week-row button'));
    await key('Enter');
    await enter('#demo button.focus-ring.mt-5:enabled');
    await page.locator('#fixture-confirmation').waitFor();
    assert(await focused('#fixture-confirmation'));
    await snapshot('confirmation');
    await key('Tab');
    await key('Enter');
    await page.locator('#studio-diary[open]').waitFor();
    assert.match(await page.locator('#studio-diary tbody').innerText(), /התור שלך/);
    await enter('[data-step="1"]');
    await enter('[data-step="-1"]', true);
    await enter('[data-filter="booked"]');
    await snapshot('diary');
    await key('Escape');
    assert(await focused('#demo button'));
  });
  await journey('wash', '/bookeasy/', async ({page, key, enter, focused, snapshot}) => {
    await enter('a[href="/bookeasy/wash/"]');
    await page.waitForURL(base + '/bookeasy/wash/');
    await enter('#expand');
    await snapshot('zoom');
    await key('Escape');
    await page.locator('#focus-view').waitFor({state:'hidden'});
    assert(await focused('#expand'));
    await enter('.service-more');
    await snapshot('details');
    await enter('button.service');
    await enter('#request-open');
    assert(await focused('#request-title'));
    await snapshot('calendar');
    await enter('#request-prepare');
    await page.locator('#booking-error:not(:empty)').waitFor();
    assert(await focused('.calendar-time'));
    await snapshot('invalid');
    await enter('#month-view', true);
    await snapshot('month');
    await key('Enter');
    await enter('.calendar-day.day-full');
    await enter('#wash-wait button');
    await snapshot('wait');
    await key('Enter');
    await page.locator('.calendar-time').first().waitFor();
    await enter('.calendar-time');
    await enter('#request-prepare');
    await page.locator('#wash-summary').waitFor();
    assert(await focused('#wash-summary'));
    await snapshot('summary');
  });
  await journey('compare', '/bookeasy/wash/', async ({page, key, enter, tab, snapshot}) => {
    await enter('#compare-mode');
    await tab('#problem');
    await key('ArrowDown');
    await tab('#showroom input[type=range]');
    const initial = await page.locator('#showroom input[type=range]').inputValue();
    await key('ArrowLeft');
    assert.notEqual(await page.locator('#showroom input[type=range]').inputValue(), initial);
    await enter('#detail-after');
    await enter('#inquiry-prepare');
    await page.locator('#inquiry-draft').waitFor();
    await snapshot('draft');
  });
  await journey('gear', '/assets/projects/gearguard/demo/', async ({page, key, enter, focused, snapshot}) => {
    await enter('.radarExpandButton');
    assert(await focused('.radarCloseButton'));
    await snapshot('full');
    await key('Escape');
    assert(await focused('.radarExpandButton'));
    await enter('.radarSignal');
    await page.locator('[aria-modal="true"]').first().waitFor();
    assert(await focused('[role=dialog] *'));
    await snapshot('item');
    await key('Escape');
    assert(await focused('.radarSignal'));
  });
  await journey('shift', '/assets/projects/myshift/demo/', async ({page, key, enter, focused, snapshot}) => {
    await enter('button:has(.shift-time)');
    await page.locator('[role=dialog]').first().waitFor();
    assert(await focused('[role=dialog] *'));
    await snapshot('edit');
    await key('Escape');
    assert(await focused('button:has(.shift-time)'));
    if (width >= 1000) {
      await enter('nav button:nth-of-type(2)', true);
      await snapshot('team');
      await enter('nav button:nth-of-type(3)');
      await snapshot('settings');
    }
  });
  assert.deepEqual(errors, [], 'Passed ' + results.join(', ') + '\n' + errors.join('\n'));
  return results;
}
