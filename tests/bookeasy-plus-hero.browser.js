// Check the Plus intro under cold loads. Use the local static preview only.
async preview => {
  const assert = require('node:assert/strict');
  const {origin, hostname} = new URL(preview.url());
  if (!['localhost', '127.0.0.1'].includes(hostname)) throw Error('Local preview required');

  for (const width of [390, 1440]) {
    const touch = width === 390;
    const page = await preview.context().browser().newPage({
      viewport: {width, height: touch ? 844 : 900}, isMobile: touch,
      hasTouch: touch, locale: 'he-IL', reducedMotion: 'no-preference'
    });
    const errors = [];
    page.on('pageerror', error => errors.push(error.message));
    page.setDefaultTimeout(6000);
    let release;
    const pending = new Promise(resolve => { release = resolve; });
    let slow = true;
    try {
      await page.route('**/*', async route => {
        const request = route.request();
        if (request.method() !== 'GET' || !request.url().startsWith(origin + '/')) return route.abort();
        if (slow && (request.url().endsWith('/kav/landing.webp') || request.resourceType() === 'font')) await pending;
        await route.continue();
      });
      await page.addInitScript(() => {
        window.intros = [];
        document.addEventListener('animationstart', event => {
          if (event.animationName.startsWith('plus-')) intros.push(event.animationName);
        });
      });
      const hero = page.locator('[class*="landing_hero__"]');
      const button = hero.locator('button').first();
      const metrics = () => hero.evaluate(node => {
        const actions = node.querySelector('[class*="landing_actions__"]');
        return [node.offsetHeight, actions.offsetTop, node.nextElementSibling.offsetTop];
      });
      const imageOpacity = () => hero.locator('img').evaluate(img => +getComputedStyle(img).opacity);
      const url = origin + '/b/plus/';
      await page.goto(url, {waitUntil:'domcontentloaded'});
      await hero.waitFor();
      const initial = await metrics();
      await page.waitForFunction(() => intros.filter(name => name === 'plus-copy').length === 4);
      await hero.evaluate(node => Promise.all(node.getAnimations({subtree:true}).map(a => a.finished)));
      assert.equal(await imageOpacity(), 0);
      assert.ok(await button.isEnabled());
      assert.equal(await page.evaluate(() => intros.includes('plus-light')), false);

      slow = false;
      release();
      await page.waitForFunction(() => intros.includes('plus-light'));
      await page.evaluate(() => document.fonts.ready);
      await hero.evaluate(node => Promise.all(node.getAnimations({subtree:true}).map(a => a.finished)));
      assert.deepEqual(await metrics(), initial, width + ' intro shifted after late font load');
      assert.equal(await imageOpacity(), 1);
      assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true);

      if (touch) await button.tap();
      else await button.click();
      await page.locator('dialog[open] #booking').waitFor();
      await page.keyboard.press('Escape');
      await page.locator('dialog[open]').waitFor({state:'hidden'});
      assert.equal(await page.evaluate(() => intros.filter(name => name === 'plus-copy').length), 4);

      await page.goto(url, {waitUntil:'domcontentloaded'});
      await button.focus();
      await button.blur();
      assert.equal(await button.evaluate(el => getComputedStyle(el.parentElement).opacity), '1');
      await page.emulateMedia({reducedMotion:'reduce'});
      assert.equal(await imageOpacity(), 1);
      assert.equal(await hero.evaluate(node => node.getAnimations({subtree:true}).length), 0);
      await page.reload();
      await hero.waitFor();
      assert.deepEqual(await page.evaluate(() => intros), []);
      assert.deepEqual(errors, []);
    } finally {
      release();
      await page.close();
    }
  }
  return 'Plus hero: delayed fonts and portrait, stable layout, booking, focus and reduced motion';
}
