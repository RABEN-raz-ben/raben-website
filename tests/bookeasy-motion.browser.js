// Playwright CLI, against dist served locally. Keep the demo sandbox offline.
async preview => {
  const assert = require('node:assert/strict');
  const {origin, hostname} = new URL(preview.url());
  if (!['127.0.0.1', 'localhost'].includes(hostname)) throw Error('Local preview required');
  const paths = ['basic', 'plus', 'premium', 'premium/services', 'premium/gallery', 'premium/about'];

  for (const mobile of [true, false]) {
    const context = await preview.context().browser().newContext({
      locale: 'he-IL', reducedMotion: 'no-preference', isMobile: mobile, hasTouch: mobile,
      viewport: mobile ? {width: 390, height: 844} : {width: 1440, height: 900}
    });
    try {
      const errors = [];
      await context.route('**/*', route => {
        const request = route.request(), url = new URL(request.url());
        if (url.origin === origin && !url.pathname.startsWith('/api/') && request.method() === 'GET') return route.continue();
        errors.push(request.url());
        return route.abort();
      });
      const page = await context.newPage();
      page.setDefaultTimeout(5000);
      page.on('pageerror', e => errors.push(e.message));
      const booking = page.locator('#booking');
      const activate = control => mobile ? control.tap() : control.click();

      // Sample between steps too. A click passing through the badge isn't enough
      // if its background temporarily covers the text of a control.
      await page.addInitScript(() => {
        window.overlaps = [];
        window.effects = new Set();
        document.addEventListener('animationstart', e => window.effects.add(e.animationName));
        function check() {
          const guide = document.querySelector('.demo-guide');
          if (guide && getComputedStyle(guide).opacity > 0 && !window.overlaps.length) {
            const a = guide.getBoundingClientRect();
            for (const control of guide.closest('#booking').querySelectorAll('button, input, textarea, h2, [data-review]')) {
              const b = control.getBoundingClientRect();
              if (a.left < b.right && b.left < a.right && a.bottom > b.top && a.top < b.bottom) {
                window.overlaps.push([guide.textContent, control.outerHTML.slice(0, 90), a.top, b.top]);
              }
            }
          }
          requestAnimationFrame(check);
        }
        requestAnimationFrame(check);
      });

      for (const path of paths) {
        await page.goto(origin + '/b/' + path + '/');
        if (path !== 'basic') await activate(page.getByRole('button', {name:'קביעת תור', exact:true}).first());
        await booking.waitFor();
        await page.evaluate(() => document.fonts.ready);
        const step = async (id, selector) => {
          await page.locator('#booking[data-step="' + id + '"]').waitFor();
          // Include the longest allowed animation plus one paint.
          await page.waitForTimeout(730);
          assert(await booking.evaluate((box, selector) => {
            const guide = box.querySelector('.demo-guide');
            const dialog = box.closest('dialog');
            const top = dialog?.firstElementChild.getBoundingClientRect().bottom || 0;
            const bottom = dialog?.getBoundingClientRect().bottom || innerHeight;
            const target = box.querySelector(selector).getBoundingClientRect();
            if (guide) {
              const rect = guide.getBoundingClientRect();
              if (getComputedStyle(guide).opacity !== '1' || rect.top < top || rect.bottom > bottom) return false;
            }
            return target.top >= top && target.bottom <= bottom && document.documentElement.scrollWidth <= innerWidth;
          }, selector), path + ' ' + id + ' destination not visible');
        };
        await step('service', '[data-service] h2');
        await activate(booking.locator('[data-service] button').first());
        await step('date', 'input[type=date]');
        const date = booking.locator('input[type=date]');
        const sunday = new Date(await date.getAttribute('min') + 'T12:00Z');
        sunday.setUTCDate(sunday.getUTCDate() + 14 - sunday.getUTCDay());
        await date.fill(sunday.toISOString().slice(0, 10));
        await step('time', '[data-slot]:enabled');
        await activate(booking.locator('[data-slot]:enabled').first());
        await step('details', 'form input');
        await booking.locator('form input').first().fill('שם לדוגמה');
        const phone = booking.locator('input[type=tel]');
        await phone.fill('000-0000000');
        if (mobile) await phone.blur();
        else await phone.press('Enter');
        await step('review', 'button[type=submit]');
        await activate(booking.locator('button[type=submit]'));
        await step('complete', 'h2');
        assert.equal(await booking.locator('.demo-guide').count(), 0);
        assert.deepEqual(await page.evaluate(() => window.overlaps), [], path);
        assert(await page.evaluate(() => window.effects.has('be-check') && window.effects.has('be-hint')));
        await page.emulateMedia({reducedMotion:'reduce'});
        assert.equal(await page.evaluate(() => getComputedStyle(document.documentElement).scrollBehavior), 'auto');
        assert.equal(await page.evaluate(() => document.getAnimations().length), 0);
        await page.emulateMedia({reducedMotion:'no-preference'});
      }
      assert.deepEqual(errors, []);
    } finally {
      await context.close();
    }
  }
  return 'Six booking paths completed on touch and desktop with no obscured controls';
}
