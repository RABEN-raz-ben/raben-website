// Check the public catalog in isolated desktop and touch contexts. Never submit a form.
async preview => {
  const assert = require('node:assert/strict');
  const {origin, hostname} = new URL(preview.url());
  if (!['localhost', '127.0.0.1'].includes(hostname)) throw Error('Local preview required');
  const home = origin + '/bookeasy/';
  const prices = {basic: 49, plus: 89, premium: 99};

  async function check(width) {
    const touch = width <= 768;
    const full = width === 390 || width === 1440;
    const page = await preview.context().browser().newPage({
      viewport: {width, height: touch ? 844 : 900},
      isMobile: touch, hasTouch: touch, locale: 'he-IL',
      reducedMotion: full ? 'no-preference' : 'reduce'
    });
    const errors = [];
    page.on('pageerror', error => errors.push(error.message));
    page.setDefaultTimeout(6000);
    const activate = locator => touch ? locator.tap() : locator.click();
    const staff = page.locator('[name=staff_count]');
    const increment = page.locator('[data-delta="1"]');
    const decrement = page.locator('[data-delta="-1"]');
    const menu = page.locator('.menu-toggle');

    async function checkLayout() {
      assert.equal(await page.evaluate(() => Math.max(0,
        document.documentElement.scrollWidth - innerWidth, document.body.scrollWidth - innerWidth
      )), 0, 'horizontal overflow');
      assert.deepEqual(await page.evaluate(() => [
        getComputedStyle(document.documentElement).scrollBehavior,
        document.getAnimations().filter(a => a.playState === 'running').map(a => a.animationName || a.transitionProperty)
      ]), ['auto', []], 'reduced motion');
    }

    async function checkPlans(count) {
      assert.equal(await staff.inputValue(), String(count));
      for (const [id, base] of Object.entries(prices)) {
        const card = page.locator('#' + id);
        assert.equal(await card.locator('[data-monthly]').innerText(), String(base + 20 * (count - 1)), id);
        assert.ok(await card.locator('a[href="/b/' + id + '"]').count(), 'demo link ' + id);
        const expected = id === 'basic' ? 'https://bookeasy-intake.workspace-559234.chatgpt.site/' : home + 'join/?plan=' + id;
        const join = new URL(expected);
        if (count > 1) join.searchParams.set('staff', String(count));
        assert.equal(await card.locator('a.apply').evaluate(a => a.href), join.href, 'join link ' + id);
      }
      const links = await page.locator('a[href*="/bookeasy/join/"]').evaluateAll(nodes =>
        nodes.map(a => [a.href, a.closest('.plan')?.id || null]));
      assert.equal(await page.locator('header a.primary').getAttribute('href'), '#plans');
      for (const [href, id] of links) {
        const url = new URL(href);
        assert.equal(url.origin + url.pathname, home + 'join/');
        assert.equal(url.searchParams.get('plan'), id, href);
        assert.equal(url.searchParams.get('staff'), count > 1 ? String(count) : null, href);
      }
    }

    try {
      await page.route('**/*', r => r.request().url().startsWith(origin + '/') &&
        r.request().method() === 'GET' ? r.continue() : r.abort());
      if (full) {
        await page.goto(home);
        await page.locator('.scene img').evaluate(img => img.decode());
        await checkPlans(1);
        const choices = page.locator('.times button');
        assert.equal(await choices.count(), 4);
        for (const button of await choices.all()) {
          await activate(button);
          assert.equal(await button.getAttribute('aria-pressed'), 'true');
          assert.equal(await choices.and(page.locator('[aria-pressed=true]')).count(), 1);
          assert((await page.locator('#chosen').innerText()).includes(await button.innerText()));
        }
        await activate(increment);
        await checkPlans(2);
        await activate(decrement);
        await checkPlans(1);
        assert(await decrement.isDisabled());
        await staff.fill('5');
        await checkPlans(5);
        await page.emulateMedia({reducedMotion: 'reduce'});
        await checkLayout();
      }

      await page.goto(home + '?staff=3');
      await page.evaluate(() => document.fonts.ready);
      await checkPlans(3);
      await checkLayout();
      assert.equal(await menu.isVisible(), width <= 800);
      if (touch) {
        await activate(menu);
        await page.keyboard.press('Escape');
        assert.equal(await menu.getAttribute('aria-expanded'), 'false');
        assert(await menu.evaluate(el => document.activeElement === el));
      }
      for (const id of ['plans', 'how', 'faq']) {
        if (touch) {
          await activate(menu);
          assert.equal(await menu.getAttribute('aria-expanded'), 'true');
          await checkLayout();
        }
        await activate(page.locator('#page-links a[href="#' + id + '"]'));
        await page.waitForFunction(key => {
          const rect = document.getElementById(key).getBoundingClientRect();
          return location.hash === '#' + key && rect.top < innerHeight && rect.bottom > 0;
        }, id);
        if (touch) assert.equal(await menu.getAttribute('aria-expanded'), 'false');
      }
      const faq = page.locator('#faq details');
      assert(await faq.count() > 0);
      for (const item of await faq.all()) {
        const toggle = item.locator('summary');
        await activate(toggle);
        assert(await item.evaluate(el => el.open && el.innerText.length > el.querySelector('summary').innerText.length));
        await checkLayout();
        await activate(toggle);
        assert(!await item.evaluate(el => el.open));
      }
      assert.deepEqual(errors, []);
    } catch (error) {
      throw new Error(width + 'px ' + error.message, {cause: error});
    } finally {
      await page.close();
    }
  }
  for (const pair of [[390, 1440], [320, 375], [768, 1024]]) await Promise.all(pair.map(check));
  return 'BookEasy home passed at six widths including touch navigation, slots, prices, signup URLs and reduced motion';
}
