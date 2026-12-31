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
        window.overflow = 0;
        window.effects = new Set();
        document.addEventListener('animationstart', e => window.effects.add(e.animationName));
        let lastPosition, steadyFrames = 0;
        function check() {
          const root = document.documentElement;
          if (root) window.overflow = Math.max(window.overflow, root.scrollWidth - root.clientWidth);
          const box = document.querySelector('#booking');
          if (box) {
            const scroller = box.closest('dialog') || document.scrollingElement;
            const position = box.dataset.step + ':' + scroller.scrollTop;
            steadyFrames = position === lastPosition ? steadyFrames + 1 : 0;
            lastPosition = position;
            window.stableStep = steadyFrames >= 4 ? box.dataset.step : null;
          }
          const guide = box?.querySelector('.demo-guide');
          if (guide && getComputedStyle(guide).opacity > 0 && !window.overlaps.length) {
            const a = guide.getBoundingClientRect();
            for (const control of box.querySelectorAll('button, input, textarea, h2, [data-review]')) {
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
          // The automatic scroll depends on the distance to the next section.
          await page.waitForFunction(id => {
            const box = document.querySelector('#booking');
            return window.stableStep === id && box &&
              !(box.closest('dialog') || box).getAnimations({subtree:true}).some(a => a.playState === 'running');
          }, id);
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
        if (path === 'basic' || path === 'plus') {
          await activate(page.locator('#be-access-toggle'));
          const settings = page.locator('#be-access-panel[open]');
          await settings.waitFor();
          assert.equal(await settings.locator('.be-join').count(), 0);
          await activate(settings.locator('#be-close'));
          await settings.waitFor({state:'detached'});
          assert.ok(await booking.isVisible());
        }
        await activate(booking.locator('[data-service] button').first());
        await step('staff', '[data-staff] h2');
        await activate(booking.locator('[data-staff] button').last());
        await step('date', '[data-date] h2');
        const days = booking.locator('[data-week] [data-day]');
        assert.equal(await days.count(), 7);
        await activate(booking.locator('[data-next-week]'));
        const day = days.filter({has:page.locator('[data-more]')}).first();
        const slots = day.locator('[data-slot]:enabled');
        await day.waitFor();
        const visible = await slots.count();
        assert.equal(visible, 3);
        await activate(day.locator('[data-more]'));
        assert.ok(await slots.count() > visible, path + ' missing expanded hours');
        await activate(slots.last());
        await step('review', '[data-review]');
        await step('review', 'button[type=submit]');
        await activate(booking.locator('.be-choices button[type=submit]'));
        await step('complete', 'h2');
        assert.equal(await booking.locator('.demo-guide').count(), 0);
        assert.deepEqual(await page.evaluate(() => window.overlaps), [], path);
        assert.equal(await page.evaluate(() => window.overflow), 0, path + ' overflow during entrance');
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
